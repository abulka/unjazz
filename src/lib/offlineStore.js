// IndexedDB-backed offline audio store.
// Blobs live in their own object store so listing cached metadata never has to
// load audio data into memory. Both Safari (iOS) and Chrome (Android) support
// IndexedDB blob storage.

const DB_NAME = 'unjazz-offline'
const DB_VERSION = 1
const META_STORE = 'meta'
const BLOB_STORE = 'blobs'

let dbPromise = null
let activeObjectUrl = null
const objectUrlCache = new Map()

const MIME_BY_FORMAT = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  wav: 'audio/wav',
}

export const mimeForTrack = (track) => {
  const format = String(track?.format || '').toLowerCase()
  return MIME_BY_FORMAT[format] || 'audio/mpeg'
}

export const isOfflineStorageSupported = () => typeof indexedDB !== 'undefined'

const openDb = () => {
  if (!isOfflineStorageSupported()) {
    return Promise.reject(new Error('Browser storage is not available'))
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE, { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains(BLOB_STORE)) {
          db.createObjectStore(BLOB_STORE, { keyPath: 'id' })
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error || new Error('Could not open browser storage'))
      request.onblocked = () => reject(new Error('Browser storage is blocked'))
    }).catch((error) => {
      dbPromise = null
      throw error
    })
  }
  return dbPromise
}

const transactionDone = (tx) =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error || new Error('Storage transaction failed'))
    tx.onabort = () => reject(tx.error || new Error('Storage transaction aborted'))
  })

/**
 * Return a map of { [trackId]: meta } for every offline track.
 */
export const getOfflineMetaMap = async () => {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE, 'readonly')
    const request = tx.objectStore(META_STORE).getAll()
    request.onsuccess = () => {
      const map = {}
      for (const meta of request.result || []) {
        if (meta?.id) map[meta.id] = meta
      }
      resolve(map)
    }
    request.onerror = () => reject(request.error || new Error('Could not read downloads'))
  })
}

export const putOfflineMetas = async (metas = []) => {
  if (metas.length === 0) return
  const db = await openDb()
  const tx = db.transaction(META_STORE, 'readwrite')
  const store = tx.objectStore(META_STORE)
  for (const meta of metas) {
    if (meta?.id) store.put(meta)
  }
  await transactionDone(tx)
}

export const getTrackBlob = async (id) => {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, 'readonly')
    const request = tx.objectStore(BLOB_STORE).get(id)
    request.onsuccess = () => resolve(request.result?.blob || null)
    request.onerror = () => reject(request.error || new Error('Could not read offline audio'))
  })
}

export const saveTrackBlob = async (track, blob) => {
  const db = await openDb()
  const mime = mimeForTrack(track)
  const typedBlob = blob.type === mime ? blob : new Blob([blob], { type: mime })
  const meta = {
    id: track.id,
    size: typedBlob.size,
    mime,
    savedAt: Date.now(),
    track: { ...track },
  }
  const tx = db.transaction([BLOB_STORE, META_STORE], 'readwrite')
  tx.objectStore(BLOB_STORE).put({ id: track.id, blob: typedBlob, mime })
  tx.objectStore(META_STORE).put(meta)
  await transactionDone(tx)
  primeTrackObjectUrl(track.id, typedBlob, { replace: true })
  return meta
}

export const removeTrackBlob = async (id) => {
  const db = await openDb()
  const tx = db.transaction([BLOB_STORE, META_STORE], 'readwrite')
  tx.objectStore(BLOB_STORE).delete(id)
  tx.objectStore(META_STORE).delete(id)
  await transactionDone(tx)
  removeTrackObjectUrl(id)
}

export const removeTrackBlobs = async (ids = []) => {
  if (ids.length === 0) return
  const db = await openDb()
  const tx = db.transaction([BLOB_STORE, META_STORE], 'readwrite')
  const blobStore = tx.objectStore(BLOB_STORE)
  const metaStore = tx.objectStore(META_STORE)
  for (const id of ids) {
    blobStore.delete(id)
    metaStore.delete(id)
  }
  await transactionDone(tx)
  for (const id of ids) removeTrackObjectUrl(id)
}

export const clearOfflineStore = async () => {
  const db = await openDb()
  const tx = db.transaction([BLOB_STORE, META_STORE], 'readwrite')
  tx.objectStore(BLOB_STORE).clear()
  tx.objectStore(META_STORE).clear()
  await transactionDone(tx)
  for (const url of objectUrlCache.values()) {
    if (url !== activeObjectUrl) URL.revokeObjectURL(url)
  }
  objectUrlCache.clear()
}

// Keep local object URLs in memory so playback can start synchronously inside
// the user's click/tap handler (important for iOS Safari audio permissions).
export const getTrackObjectUrl = (id) => objectUrlCache.get(id) || null

export const primeTrackObjectUrl = (id, blob, { replace = false } = {}) => {
  if (!id || !blob) return null
  const existing = objectUrlCache.get(id)
  if (existing && !replace) return existing
  const url = URL.createObjectURL(blob)
  objectUrlCache.set(id, url)
  if (existing && existing !== activeObjectUrl) {
    URL.revokeObjectURL(existing)
  }
  return url
}

export const loadTrackObjectUrl = async (id) => {
  const existing = objectUrlCache.get(id)
  if (existing) return existing
  const blob = await getTrackBlob(id)
  if (!blob) return null
  return primeTrackObjectUrl(id, blob)
}

export const removeTrackObjectUrl = (id) => {
  const url = objectUrlCache.get(id)
  if (!url) return
  objectUrlCache.delete(id)
  // If this URL is currently powering playback, let the player release it
  // when the track changes.
  if (url !== activeObjectUrl) URL.revokeObjectURL(url)
}

export const setPlayingObjectUrl = (url) => {
  const previous = activeObjectUrl
  activeObjectUrl = url || null
  if (previous && previous !== activeObjectUrl) {
    const stillCached = Array.from(objectUrlCache.values()).includes(previous)
    if (!stillCached) URL.revokeObjectURL(previous)
  }
}

/**
 * Download a track's audio into memory as a Blob, reporting byte progress.
 * The caller is responsible for persisting the returned blob.
 */
export const fetchTrackBlob = async (track, { signal, onProgress } = {}) => {
  if (!track?.url) throw new Error('This song has no audio URL')

  const response = await fetch(track.url, { signal })
  if (!response.ok) {
    throw new Error(`Server returned ${response.status} while downloading`)
  }

  const headerLength = Number(response.headers.get('content-length')) || 0
  const expectedSize = headerLength || Number(track.size) || 0

  let blob

  if (response.body?.getReader) {
    const reader = response.body.getReader()
    const chunks = []
    let loaded = 0
    let lastReport = 0
    onProgress?.({ loaded, total: expectedSize })

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (value) {
        chunks.push(value)
        loaded += value.byteLength
        const now = Date.now()
        if (now - lastReport > 80) {
          lastReport = now
          onProgress?.({ loaded, total: expectedSize || loaded })
        }
      }
    }

    blob = new Blob(chunks, { type: response.headers.get('content-type') || '' })
    onProgress?.({ loaded: blob.size, total: expectedSize || blob.size })
  } else {
    blob = await response.blob()
    onProgress?.({ loaded: blob.size, total: expectedSize || blob.size })
  }

  if (!blob || blob.size === 0) {
    throw new Error('The downloaded file was empty')
  }

  return blob
}
