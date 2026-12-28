import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  clearOfflineStore,
  fetchTrackBlob,
  getOfflineMetaMap,
  isOfflineStorageSupported,
  loadTrackObjectUrl,
  removeTrackBlob,
  removeTrackBlobs,
  removeTrackObjectUrl,
  saveTrackBlob,
  putOfflineMetas,
} from '../lib/offlineStore'

const OfflineContext = createContext(null)

export const useOffline = () => {
  const context = useContext(OfflineContext)
  if (!context) {
    throw new Error('useOffline must be used within OfflineProvider')
  }
  return context
}

const AUTO_CACHE_KEY = 'unjazz-auto-cache'
const MAX_CONCURRENT_DOWNLOADS = 2

const readAutoCache = () => {
  try {
    const stored = localStorage.getItem(AUTO_CACHE_KEY)
    return stored === null ? true : stored === 'true'
  } catch {
    return true
  }
}

const friendlyDownloadError = (error) => {
  if (!error) return 'Download failed'
  if (
    error.name === 'QuotaExceededError' ||
    error.code === 22 ||
    /quota/i.test(error.message || '')
  ) {
    return 'Not enough browser storage space. Delete some downloads and try again.'
  }
  if (error.name === 'NotAllowedError') {
    return 'Browser storage is blocked. Check your browser settings and try again.'
  }
  if (
    error.name === 'TypeError' ||
    /failed to fetch|networkerror|load failed|network request failed/i.test(
      error.message || '',
    )
  ) {
    return 'Could not reach the server. Check your connection and try again.'
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'You appear to be offline. Reconnect and try again.'
  }
  return error.message || 'Download failed'
}

export const OfflineProvider = ({ children }) => {
  const [cached, setCached] = useState({})
  const [tasks, setTasks] = useState({})
  const [autoCache, setAutoCacheState] = useState(readAutoCache)
  const [storage, setStorage] = useState({ usage: 0, quota: 0, persisted: false })
  const [storageError, setStorageError] = useState(null)

  const cachedRef = useRef({})
  const tasksRef = useRef({})
  const autoCacheRef = useRef(autoCache)
  const activeCountRef = useRef(0)
  const queueRef = useRef([])
  const pendingRef = useRef(new Set())
  const controllersRef = useRef(new Map())
  const drainRef = useRef(() => {})
  const generationRef = useRef(0)
  const channelRef = useRef(null)
  const mountedRef = useRef(true)

  const applyCached = useCallback((next) => {
    cachedRef.current = next
    if (mountedRef.current) setCached(next)
  }, [])

  const applyTasks = useCallback((updater) => {
    const next = typeof updater === 'function' ? updater(tasksRef.current) : updater
    tasksRef.current = next
    if (mountedRef.current) setTasks(next)
  }, [])

  const refreshMeta = useCallback(async () => {
    try {
      const map = await getOfflineMetaMap()
      applyCached(map)
      if (mountedRef.current) setStorageError(null)
      return map
    } catch (error) {
      console.warn('Could not read offline downloads:', error)
      if (mountedRef.current) {
        setStorageError('Browser storage is unavailable, so offline downloads cannot be used here.')
      }
      return null
    }
  }, [applyCached])

  const preloadObjectUrls = useCallback(async (ids = []) => {
    for (const id of ids) {
      if (!cachedRef.current[id]) continue
      try {
        await loadTrackObjectUrl(id)
      } catch (error) {
        console.warn('Could not prepare offline audio:', error)
      }
      // The track may have been deleted while its blob was loading
      if (!cachedRef.current[id]) removeTrackObjectUrl(id)
    }
  }, [])

  const reconcileMetadata = useCallback(async () => {
    if (Object.keys(cachedRef.current).length === 0) return
    try {
      const response = await fetch('/unjazz/metadata/tracks.json')
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data = await response.json()
      const catalog = new Map((data.tracks || []).map((track) => [track.id, track]))
      const current = cachedRef.current
      const updates = new Map()
      const metasToWrite = []

      for (const [id, meta] of Object.entries(current)) {
        const currentTrack = catalog.get(id)
        const oldTrack = meta.track || {}

        if (!currentTrack) {
          if (!meta.missing || meta.stale) {
            const nextMeta = { ...meta, missing: true, stale: false }
            updates.set(id, { nextMeta, original: meta })
            metasToWrite.push(nextMeta)
          }
          continue
        }

        const mergedTrack = { ...oldTrack, ...currentTrack }
        const stale = Boolean(
          oldTrack.version &&
            currentTrack.version &&
            oldTrack.version !== currentTrack.version,
        )
        const trackChanged =
          JSON.stringify(oldTrack) !== JSON.stringify(mergedTrack)

        if (trackChanged || Boolean(meta.stale) !== stale || meta.missing) {
          const nextMeta = {
            ...meta,
            track: mergedTrack,
            missing: false,
            stale,
          }
          updates.set(id, { nextMeta, original: meta })
          metasToWrite.push(nextMeta)
        }
      }

      if (metasToWrite.length > 0) {
        try {
          await putOfflineMetas(metasToWrite)
        } catch (error) {
          console.warn('Could not update download metadata:', error)
        }
      }

      if (updates.size > 0 && mountedRef.current) {
        const latest = cachedRef.current
        const applied = { ...latest }
        let changed = false
        for (const [id, { nextMeta, original }] of updates) {
          // Only apply if the entry was not deleted or re-downloaded meanwhile
          if (applied[id] === original) {
            applied[id] = nextMeta
            changed = true
          }
        }
        if (changed) applyCached(applied)
      }
    } catch (error) {
      console.warn('Could not reconcile downloads with the library:', error)
    }
  }, [applyCached])

  const refreshStorageEstimate = useCallback(async () => {
    try {
      const estimate =
        typeof navigator !== 'undefined' && navigator.storage?.estimate
          ? await navigator.storage.estimate()
          : null
      const persisted =
        typeof navigator !== 'undefined' && navigator.storage?.persisted
          ? await navigator.storage.persisted()
          : undefined
      if (!mountedRef.current) return
      setStorage((prev) => ({
        usage: Number(estimate?.usage) || 0,
        quota: Number(estimate?.quota) || 0,
        persisted: persisted === undefined ? prev.persisted : persisted,
      }))
    } catch {
      // Storage estimates are best-effort only.
    }
  }, [])

  const requestPersistence = useCallback(async () => {
    try {
      if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false
      const alreadyPersisted = navigator.storage.persisted
        ? await navigator.storage.persisted()
        : false
      if (alreadyPersisted) {
        if (mountedRef.current) {
          setStorage((prev) => (prev.persisted ? prev : { ...prev, persisted: true }))
        }
        return true
      }
      const granted = await navigator.storage.persist()
      if (mountedRef.current) {
        setStorage((prev) => ({ ...prev, persisted: Boolean(granted) }))
      }
      return Boolean(granted)
    } catch {
      return false
    }
  }, [])

  const broadcast = useCallback(() => {
    try {
      channelRef.current?.postMessage({ type: 'offline-updated' })
    } catch {
      // Cross-tab sync is optional
    }
  }, [])

  const runJob = useCallback(
    async (job) => {
      const { track, auto, generation } = job
      const id = track.id
      const controller = new AbortController()
      controllersRef.current.set(id, controller)

      applyTasks((prev) => ({
        ...prev,
        [id]: {
          state: 'downloading',
          loaded: 0,
          total: Number(track.size) || 0,
          auto,
          track,
        },
      }))

      try {
        const blob = await fetchTrackBlob(track, {
          signal: controller.signal,
          onProgress: ({ loaded, total }) => {
            if (controller.signal.aborted) return
            applyTasks((prev) => {
              if (!prev[id]) return prev
              return {
                ...prev,
                [id]: {
                  ...prev[id],
                  state: 'downloading',
                  loaded,
                  total: total || prev[id].total,
                },
              }
            })
          },
        })

        if (controller.signal.aborted || generation !== generationRef.current) {
          const abortError = new Error('Download cancelled')
          abortError.name = 'AbortError'
          throw abortError
        }

        const meta = await saveTrackBlob(track, blob)

        if (generation !== generationRef.current) {
          await removeTrackBlob(id).catch(() => {})
          const abortError = new Error('Download cancelled')
          abortError.name = 'AbortError'
          throw abortError
        }

        pendingRef.current.delete(id)
        applyCached({ ...cachedRef.current, [id]: meta })
        applyTasks((prev) => {
          if (!prev[id]) return prev
          const next = { ...prev }
          delete next[id]
          return next
        })
        broadcast()
        refreshStorageEstimate()
        requestPersistence()
      } catch (error) {
        pendingRef.current.delete(id)
        if (error?.name === 'AbortError' || controller.signal.aborted) {
          applyTasks((prev) => {
            if (!prev[id]) return prev
            const next = { ...prev }
            delete next[id]
            return next
          })
        } else {
          console.error(`Download failed for ${track.title}:`, error)
          applyTasks((prev) => ({
            ...prev,
            [id]: {
              state: 'error',
              loaded: 0,
              total: Number(track.size) || 0,
              error: friendlyDownloadError(error),
              auto,
              track,
            },
          }))
        }
      } finally {
        controllersRef.current.delete(id)
        activeCountRef.current = Math.max(0, activeCountRef.current - 1)
        drainRef.current?.()
      }
    },
    [
      applyCached,
      applyTasks,
      broadcast,
      refreshStorageEstimate,
      requestPersistence,
    ],
  )

  const drainQueue = useCallback(() => {
    while (
      activeCountRef.current < MAX_CONCURRENT_DOWNLOADS &&
      queueRef.current.length > 0
    ) {
      const job = queueRef.current.shift()
      const existing = cachedRef.current[job.track.id]
      if (existing && !existing.stale) {
        pendingRef.current.delete(job.track.id)
        continue
      }
      activeCountRef.current += 1
      runJob(job)
    }
  }, [runJob])

  useEffect(() => {
    drainRef.current = drainQueue
  }, [drainQueue])

  const downloadTrack = useCallback(
    (track, options = {}) => {
      const { auto = false } = options
      if (!track?.id || !track?.url) return
      const existing = cachedRef.current[track.id]
      if ((existing && !existing.stale) || pendingRef.current.has(track.id)) return
      if (auto && !autoCacheRef.current) return
      if (auto && typeof navigator !== 'undefined' && navigator.onLine === false) return

      if (tasksRef.current[track.id]?.state === 'error') {
        applyTasks((prev) => {
          if (!prev[track.id]) return prev
          const next = { ...prev }
          delete next[track.id]
          return next
        })
      }

      pendingRef.current.add(track.id)
      queueRef.current.push({
        track,
        auto,
        generation: generationRef.current,
      })
      applyTasks((prev) => ({
        ...prev,
        [track.id]: {
          state: 'queued',
          loaded: 0,
          total: Number(track.size) || 0,
          auto,
          track,
        },
      }))
      drainQueue()
    },
    [applyTasks, drainQueue],
  )

  const ensureCached = useCallback(
    (track) => {
      downloadTrack(track, { auto: true })
    },
    [downloadTrack],
  )

  const downloadAlbum = useCallback(
    (tracks = []) => {
      for (const track of tracks) {
        downloadTrack(track)
      }
    },
    [downloadTrack],
  )

  const cancelDownload = useCallback(
    (id) => {
      pendingRef.current.delete(id)
      queueRef.current = queueRef.current.filter((job) => job.track.id !== id)
      const controller = controllersRef.current.get(id)
      if (controller) {
        controller.abort()
      } else {
        applyTasks((prev) => {
          if (!prev[id]) return prev
          const next = { ...prev }
          delete next[id]
          return next
        })
      }
    },
    [applyTasks],
  )

  const deleteTrack = useCallback(
    async (id) => {
      if (!id) return
      pendingRef.current.delete(id)
      queueRef.current = queueRef.current.filter((job) => job.track.id !== id)
      const controller = controllersRef.current.get(id)
      if (controller) controller.abort()

      try {
        await removeTrackBlob(id)
      } catch (error) {
        console.error('Could not delete download:', error)
      }

      const next = { ...cachedRef.current }
      delete next[id]
      applyCached(next)
      applyTasks((prev) => {
        if (!prev[id]) return prev
        const nextTasks = { ...prev }
        delete nextTasks[id]
        return nextTasks
      })
      broadcast()
      refreshStorageEstimate()
    },
    [applyCached, applyTasks, broadcast, refreshStorageEstimate],
  )

  const deleteAlbum = useCallback(
    async (albumTitle, trackIds = []) => {
      const idSet = new Set(trackIds)
      const ids = Object.entries(cachedRef.current)
        .filter(
          ([id, meta]) =>
            meta.track?.album === albumTitle || idSet.has(id),
        )
        .map(([id]) => id)
      if (ids.length === 0) return

      try {
        await removeTrackBlobs(ids)
      } catch (error) {
        console.error('Could not delete album downloads:', error)
      }

      const next = { ...cachedRef.current }
      for (const id of ids) delete next[id]
      applyCached(next)
      broadcast()
      refreshStorageEstimate()
    },
    [applyCached, broadcast, refreshStorageEstimate],
  )

  const clearAll = useCallback(async () => {
    generationRef.current += 1
    for (const job of queueRef.current) pendingRef.current.delete(job.track.id)
    queueRef.current = []
    for (const controller of controllersRef.current.values()) controller.abort()
    pendingRef.current.clear()

    applyTasks({})

    try {
      await clearOfflineStore()
    } catch (error) {
      console.error('Could not clear downloads:', error)
    }

    applyCached({})
    broadcast()
    refreshStorageEstimate()
  }, [applyCached, applyTasks, broadcast, refreshStorageEstimate])

  const setAutoCache = useCallback((value) => {
    const enabled = Boolean(value)
    autoCacheRef.current = enabled
    setAutoCacheState(enabled)
    try {
      localStorage.setItem(AUTO_CACHE_KEY, String(enabled))
    } catch {
      // Setting will just reset next visit if localStorage is unavailable
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    autoCacheRef.current = autoCache

    refreshMeta().then((map) => {
      if (map) {
        if (Object.keys(map).length > 0) {
          requestPersistence()
          preloadObjectUrls(Object.keys(map))
        }
        reconcileMetadata()
      }
    })
    refreshStorageEstimate()

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('unjazz-offline')
      channel.onmessage = (event) => {
        if (event.data?.type === 'offline-updated') {
          refreshMeta().then((map) => {
            if (map) preloadObjectUrls(Object.keys(map))
          })
          refreshStorageEstimate()
        }
      }
      channelRef.current = channel
    }

    const handleOnline = () => refreshStorageEstimate()
    window.addEventListener('online', handleOnline)

    return () => {
      mountedRef.current = false
      window.removeEventListener('online', handleOnline)
      if (channelRef.current) {
        channelRef.current.close()
        channelRef.current = null
      }
      // Abort in-flight work only when the provider truly unmounts.
      for (const controller of controllersRef.current.values()) controller.abort()
      controllersRef.current.clear()
      queueRef.current = []
      pendingRef.current.clear()
      activeCountRef.current = 0
    }
    // Initial load only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const totalCachedSize = useMemo(
    () =>
      Object.values(cached).reduce((total, meta) => total + (Number(meta.size) || 0), 0),
    [cached],
  )

  const value = useMemo(
    () => ({
      cached,
      tasks,
      autoCache,
      setAutoCache,
      storage,
      storageError,
      storageSupported: isOfflineStorageSupported(),
      totalCachedSize,
      cachedCount: Object.keys(cached).length,
      downloadTrack,
      downloadAlbum,
      ensureCached,
      cancelDownload,
      deleteTrack,
      deleteAlbum,
      clearAll,
      requestPersistence,
      refreshStorageEstimate,
    }),
    [
      cached,
      tasks,
      autoCache,
      setAutoCache,
      storage,
      storageError,
      totalCachedSize,
      downloadTrack,
      downloadAlbum,
      ensureCached,
      cancelDownload,
      deleteTrack,
      deleteAlbum,
      clearAll,
      requestPersistence,
      refreshStorageEstimate,
    ],
  )

  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>
}
