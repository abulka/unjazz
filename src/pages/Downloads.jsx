import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Database,
  HardDrive,
  Loader2,
  Music,
  Pause,
  Play,
  RefreshCw,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react'
import CacheButton from '../components/CacheButton'
import { useOffline } from '../context/OfflineContext'
import { usePlayer } from '../context/PlayerContext'
import {
  albumIdFromTitle,
  formatBytes,
  formatDuration,
} from '../lib/albums'
import { testAlbumsEnabled, withTestAlbums } from '../lib/testAlbums'

const Downloads = () => {
  const {
    cached,
    tasks,
    autoCache,
    setAutoCache,
    storage,
    storageError,
    storageSupported,
    totalCachedSize,
    cachedCount,
    downloadTrack,
    cancelDownload,
    deleteTrack,
    deleteAlbum,
    clearAll,
    requestPersistence,
  } = useOffline()
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer()
  const [searchParams] = useSearchParams()
  const showTestAlbums = testAlbumsEnabled(searchParams.toString())
  const [requestingPersistence, setRequestingPersistence] = useState(false)
  const [allTracks, setAllTracks] = useState([])

  useEffect(() => {
    let alive = true
    fetch('/unjazz/metadata/tracks.json')
      .then((res) => res.json())
      .then((data) => {
        if (alive) setAllTracks(data.tracks || [])
      })
      .catch((error) => {
        console.warn('Could not load album track lists for downloads:', error)
      })
    return () => {
      alive = false
    }
  }, [])

  const canRequestPersistence =
    typeof navigator !== 'undefined' && Boolean(navigator.storage?.persist)

  const tracksByAlbum = useMemo(() => {
    const map = new Map()
    for (const track of allTracks) {
      const album = track.album || 'Unknown album'
      if (!map.has(album)) map.set(album, [])
      map.get(album).push(track)
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          (a.trackNumber || 0) - (b.trackNumber || 0) ||
          (a.filename || '').localeCompare(b.filename || ''),
      )
    }
    return map
  }, [allTracks])

  const groups = useMemo(() => {
    const albumMap = new Map()
    for (const [id, meta] of Object.entries(cached)) {
      if (meta.missing) continue
      const track = { ...(meta.track || {}), id, metaSize: meta.size }
      const album = track.album || 'Unknown album'
      if (!albumMap.has(album)) {
        albumMap.set(album, {
          album,
          artist: track.artist || '',
          artwork: track.albumArtwork || track.artwork || null,
          tracks: [],
          size: 0,
        })
      }
      const group = albumMap.get(album)
      group.tracks.push(track)
      group.size += Number(meta.size) || 0
    }
    return Array.from(albumMap.values())
      .map((group) => {
        const sortedTracks = [...group.tracks].sort(
          (a, b) =>
            (a.trackNumber || 0) - (b.trackNumber || 0) ||
            (a.title || '').localeCompare(b.title || ''),
        )
        const downloadedIds = new Set(sortedTracks.map((track) => track.id))
        const albumTracks = tracksByAlbum.get(group.album) || []
        const remainingTracks = albumTracks.filter(
          (track) => !downloadedIds.has(track.id),
        )
        return {
          ...group,
          tracks: sortedTracks,
          remainingTracks,
          totalCount:
            albumTracks.length > 0
              ? albumTracks.length
              : sortedTracks.length,
        }
      })
      .sort((a, b) => a.album.localeCompare(b.album))
  }, [cached, tracksByAlbum])

  const missingEntries = useMemo(
    () =>
      Object.entries(cached)
        .filter(([, meta]) => meta.missing)
        .map(([id, meta]) => ({
          ...(meta.track || {}),
          id,
          metaSize: meta.size,
        }))
        .sort((a, b) => (a.title || '').localeCompare(b.title || '')),
    [cached],
  )

  const taskEntries = Object.entries(tasks)
  const downloadingTasks = taskEntries.filter(([, task]) =>
    ['downloading', 'queued'].includes(task.state),
  )
  const failedTasks = taskEntries.filter(([, task]) => task.state === 'error')

  const handlePlay = (track, playlist) => {
    if (currentTrack?.id === track.id) {
      togglePlay()
    } else {
      playTrack(track, playlist)
    }
  }

  const handlePlayAlbum = (tracks) => {
    if (tracks.length === 0) return
    playTrack(tracks[0], tracks)
  }

  const handleDeleteTrack = (track) => {
    if (window.confirm(`Delete the download of “${track.title}”?`)) {
      deleteTrack(track.id)
    }
  }

  const handleDeleteAlbum = (album, trackIds = []) => {
    if (window.confirm(`Delete all downloads from “${album}”?`)) {
      deleteAlbum(album, trackIds)
    }
  }

  const handleClearAll = () => {
    if (
      window.confirm(
        'Delete all downloaded songs from this browser? This cannot be undone.',
      )
    ) {
      clearAll()
    }
  }

  const handleRequestPersistence = async () => {
    setRequestingPersistence(true)
    try {
      await requestPersistence()
    } finally {
      setRequestingPersistence(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="mb-1 text-2xl font-bold sm:text-3xl">Downloads</h1>
          <p className="text-sm text-gray-400 sm:text-base">
            Songs saved in this browser for offline listening.
          </p>
        </div>
        {cachedCount > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="inline-flex items-center gap-1.5 rounded-full border border-soundcloud-gray-medium px-3 py-1.5 text-xs text-gray-300 transition-colors hover:border-red-500/50 hover:text-red-300 sm:text-sm"
          >
            <Trash2 size={14} />
            Clear all
          </button>
        )}
      </div>

      {!storageSupported && (
        <div className="mb-5 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-950/40 p-3 text-sm text-red-200">
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
          This browser does not support offline storage.
        </div>
      )}

      {storageError && (
        <div className="mb-5 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-950/40 p-3 text-sm text-red-200">
          <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
          {storageError}
        </div>
      )}

      {/* Storage summary */}
      <section className="mb-4 rounded-lg bg-soundcloud-gray-dark p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-soundcloud-gray-medium text-soundcloud-orange">
              <HardDrive size={20} />
            </div>
            <div>
              <div className="font-semibold">
                {cachedCount} song{cachedCount !== 1 ? 's' : ''} downloaded
              </div>
              <div className="mt-0.5 text-xs text-gray-400 sm:text-sm">
                {formatBytes(totalCachedSize)} of audio stored in this browser
              </div>
              {storage.usage > 0 && (
                <div className="mt-0.5 text-xs text-gray-500">
                  Browser storage used: {formatBytes(storage.usage)}
                  {storage.quota > 0 ? ` of ~${formatBytes(storage.quota)} available` : ''}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            {storage.persisted ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                <CheckCircle2 size={13} />
                Persistent storage enabled
              </span>
            ) : canRequestPersistence ? (
              <button
                type="button"
                onClick={handleRequestPersistence}
                disabled={requestingPersistence}
                className="inline-flex items-center gap-1.5 rounded-full border border-soundcloud-gray-medium px-3 py-1.5 text-xs text-gray-300 transition-colors hover:border-soundcloud-orange hover:text-soundcloud-orange disabled:opacity-60"
              >
                {requestingPersistence ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Database size={13} />
                )}
                Keep downloads
              </button>
            ) : null}
          </div>
        </div>

        {storage.quota > 0 && storage.usage > 0 && (
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-soundcloud-gray-medium">
            <div
              className="h-full rounded-full bg-soundcloud-orange"
              style={{
                width: `${Math.min(100, Math.max(1, Math.round((storage.usage / storage.quota) * 100)))}%`,
              }}
            />
          </div>
        )}

        <div className="mt-4 flex items-start gap-2 rounded-md bg-soundcloud-gray-medium/40 p-3 text-xs text-gray-400">
          <Smartphone size={14} className="mt-0.5 flex-shrink-0 text-gray-500" />
          <p>
            On iPhone and iPad, open Share → <span className="text-gray-300">Add to Home Screen</span> to
            make downloads more durable. Downloads only finish while Unjazz stays open,
            so keep the tab active until they complete.
          </p>
        </div>
      </section>

      {/* Auto-cache */}
      <section className="mb-8 rounded-lg bg-soundcloud-gray-dark p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold sm:text-base">
              Automatically download songs as you play them
            </div>
            <p className="mt-0.5 text-xs text-gray-400 sm:text-sm">
              Keeps a copy of every song you play. Turn off to save storage or
              mobile data.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoCache}
            aria-label="Automatically download songs as you play them"
            onClick={() => setAutoCache(!autoCache)}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
              autoCache ? 'bg-soundcloud-orange' : 'bg-soundcloud-gray-medium'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                autoCache ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* In-progress and failed downloads */}
      {(downloadingTasks.length > 0 || failedTasks.length > 0) && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-bold sm:text-xl">
            In progress{' '}
            {downloadingTasks.length > 0 && (
              <span className="text-sm font-normal text-gray-500">
                ({downloadingTasks.length})
              </span>
            )}
          </h2>
          <div className="space-y-2">
            {downloadingTasks.map(([id, task]) => {
              const percent =
                task.total > 0
                  ? Math.min(100, Math.round(((task.loaded || 0) / task.total) * 100))
                  : null
              return (
                <div key={id} className="rounded-lg bg-soundcloud-gray-dark p-3">
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">
                        {task.track?.title || id}
                      </div>
                      <div className="truncate text-xs text-gray-500">
                        {task.track?.album}
                      </div>
                    </div>
                    <span className="flex-shrink-0 text-xs tabular-nums text-soundcloud-orange">
                      {task.state === 'queued'
                        ? 'Queued'
                        : percent !== null
                          ? `${percent}%`
                          : 'Downloading'}
                    </span>
                    <button
                      type="button"
                      onClick={() => cancelDownload(id)}
                      aria-label={`Cancel download of ${task.track?.title || id}`}
                      title="Cancel download"
                      className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-soundcloud-gray-medium">
                    <div
                      className={`h-full rounded-full bg-soundcloud-orange ${
                        percent === null ? 'w-1/3 animate-pulse' : 'transition-all'
                      }`}
                      style={percent !== null ? { width: `${percent}%` } : undefined}
                    />
                  </div>
                </div>
              )
            })}

            {failedTasks.map(([id, task]) => (
              <div
                key={id}
                className="rounded-lg border border-red-500/30 bg-red-950/20 p-3"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle size={16} className="mt-0.5 flex-shrink-0 text-red-400" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {task.track?.title || id}
                    </div>
                    <div className="truncate text-xs text-gray-500">
                      {task.track?.album}
                    </div>
                    <div className="mt-1 text-xs text-red-300">
                      {task.error || 'Download failed'}
                    </div>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-1">
                    {task.track && (
                      <button
                        type="button"
                        onClick={() => downloadTrack(task.track)}
                        title="Retry download"
                        aria-label={`Retry download of ${task.track.title}`}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-gray-300 transition-colors hover:bg-white/10 hover:text-white"
                      >
                        <RefreshCw size={13} />
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => cancelDownload(id)}
                      title="Dismiss"
                      aria-label="Dismiss failed download"
                      className="rounded-md p-1.5 text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Cached songs */}
      <section>
        <h2 className="mb-3 text-lg font-bold sm:text-xl">Downloaded songs</h2>

        {groups.length === 0 && missingEntries.length === 0 ? (
          <div className="rounded-lg bg-soundcloud-gray-dark px-4 py-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-soundcloud-gray-medium text-gray-400">
              <Music size={22} />
            </div>
            <p className="text-gray-300">No downloads yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-gray-500">
              Use the download icon next to a song, or download a whole album from
              its page. With auto-download on, songs are saved as soon as you play
              them.
            </p>
            <Link
              to={withTestAlbums('/', showTestAlbums)}
              className="mt-4 inline-flex items-center rounded-full bg-soundcloud-orange px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-soundcloud-orange-dark"
            >
              Browse music
            </Link>
          </div>
        ) : (
          <>
          {groups.length > 0 && (
          <div className="space-y-4">
            {groups.map((group) => (
              <div
                key={group.album}
                className="overflow-hidden rounded-lg bg-soundcloud-gray-dark"
              >
                <div className="flex flex-wrap items-center gap-3 border-b border-soundcloud-gray-medium p-3 sm:p-4">
                  {group.artwork ? (
                    <img
                      src={group.artwork}
                      alt=""
                      className="h-11 w-11 flex-shrink-0 rounded object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded bg-soundcloud-gray-medium text-gray-500">
                      <Music size={18} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                      Album
                    </div>
                    <Link
                      to={withTestAlbums(
                        `/album/${albumIdFromTitle(group.album)}`,
                        showTestAlbums,
                      )}
                      className="block truncate font-semibold transition-colors hover:text-soundcloud-orange"
                    >
                      {group.album}
                    </Link>
                    {group.artist && (
                      <div className="truncate text-xs text-gray-500">
                        {group.artist}
                      </div>
                    )}
                    <div className="text-xs text-gray-500">
                      {group.tracks.length} of {group.totalCount} track
                      {group.totalCount !== 1 ? 's' : ''} downloaded ·{' '}
                      {formatBytes(group.size)}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePlayAlbum(group.tracks)}
                      aria-label={
                        group.remainingTracks.length === 0
                          ? `Play ${group.album}`
                          : `Play downloaded tracks from ${group.album}`
                      }
                      title={
                        group.remainingTracks.length === 0
                          ? 'Play album'
                          : 'Play downloaded tracks'
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-soundcloud-orange px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-soundcloud-orange-dark"
                    >
                      <Play size={13} fill="white" />
                      {group.remainingTracks.length === 0
                        ? 'Play album'
                        : 'Play downloaded'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteAlbum(
                          group.album,
                          group.tracks.map((track) => track.id),
                        )
                      }
                      aria-label={`Delete all downloads from ${group.album}`}
                      title="Delete all downloads from this album"
                      className="inline-flex items-center gap-1.5 rounded-full border border-soundcloud-gray-medium px-3 py-1.5 text-xs text-gray-300 transition-colors hover:border-red-500/50 hover:text-red-300"
                    >
                      <Trash2 size={13} />
                      Remove album downloads
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-soundcloud-gray-medium/40">
                  {group.tracks.map((track) => {
                    const isCurrent = currentTrack?.id === track.id
                    const isStale = Boolean(cached[track.id]?.stale)
                    return (
                      <div
                        key={track.id}
                        className="flex items-center gap-3 px-3 py-2.5 sm:px-4"
                      >
                        <button
                          type="button"
                          onClick={() => handlePlay(track, group.tracks)}
                          aria-label={
                            isCurrent && isPlaying
                              ? `Pause ${track.title}`
                              : `Play ${track.title}`
                          }
                          className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-soundcloud-orange transition-colors hover:bg-soundcloud-orange-dark"
                        >
                          {isCurrent && isPlaying ? (
                            <Pause size={13} fill="white" />
                          ) : (
                            <Play size={13} fill="white" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`truncate text-sm font-medium ${
                              isCurrent ? 'text-soundcloud-orange' : ''
                            }`}
                          >
                            {track.title}
                          </div>
                          <div className="truncate text-xs text-gray-500">
                            {track.artist}
                            {track.duration
                              ? ` · ${formatDuration(track.duration)}`
                              : ''}
                          </div>
                        </div>
                        <span className="hidden flex-shrink-0 text-xs tabular-nums text-gray-500 sm:block">
                          {formatBytes(track.metaSize)}
                        </span>
                        {isStale && (
                          <>
                            <span
                              className="hidden flex-shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300 sm:inline"
                              title="The audio file changed since this was downloaded"
                            >
                              Update available
                            </span>
                            <button
                              type="button"
                              onClick={() => downloadTrack(track)}
                              aria-label={`Update download of ${track.title}`}
                              title="Download the newer version"
                              className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-amber-300 transition-colors hover:bg-white/10"
                            >
                              <RefreshCw size={14} />
                              <span className="hidden sm:inline">Update</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteTrack(track)}
                          aria-label={`Delete download of ${track.title}`}
                          title="Delete this track's download"
                          className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-gray-400 transition-colors hover:bg-white/10 hover:text-red-300"
                        >
                          <Trash2 size={15} />
                          <span className="hidden sm:inline">Delete</span>
                        </button>
                      </div>
                    )
                  })}
                </div>

                {group.remainingTracks.length > 0 && (
                  <div className="border-t border-soundcloud-gray-medium/40 bg-black/10">
                    <div className="px-3 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-gray-500 sm:px-4">
                      Not downloaded ({group.remainingTracks.length})
                    </div>
                    {group.remainingTracks.map((track) => (
                      <div
                        key={track.id}
                        className="flex items-center gap-3 px-3 py-2 sm:px-4"
                      >
                        <div
                          className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-soundcloud-gray-medium text-gray-600"
                          title="Not downloaded"
                        >
                          <Music size={12} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm text-gray-300">
                            {track.title}
                          </div>
                          <div className="truncate text-xs text-gray-500">
                            {track.artist}
                            {track.duration
                              ? ` · ${formatDuration(track.duration)}`
                              : ''}{' '}
                            · Not downloaded
                          </div>
                        </div>
                        <span className="hidden flex-shrink-0 text-xs tabular-nums text-gray-500 sm:block">
                          {track.size ? formatBytes(track.size) : ''}
                        </span>
                        <CacheButton track={track} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          )}

          {missingEntries.length > 0 && (
            <div className={groups.length > 0 ? 'mt-6' : ''}>
              <h3 className="mb-2 flex items-center gap-2 text-base font-semibold text-gray-200">
                <AlertCircle size={16} className="text-amber-400" />
                No longer in library ({missingEntries.length})
              </h3>
              <p className="mb-3 text-xs text-gray-500">
                These downloads are no longer in the music library. You can still
                play them offline or delete them to free up space.
              </p>
              <div className="divide-y divide-soundcloud-gray-medium/40 overflow-hidden rounded-lg bg-soundcloud-gray-dark">
                {missingEntries.map((track) => {
                  const isCurrent = currentTrack?.id === track.id
                  return (
                    <div
                      key={track.id}
                      className="flex items-center gap-3 px-3 py-2.5 sm:px-4"
                    >
                      <button
                        type="button"
                        onClick={() => handlePlay(track, missingEntries)}
                        aria-label={
                          isCurrent && isPlaying
                            ? `Pause ${track.title}`
                            : `Play ${track.title}`
                        }
                        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-soundcloud-orange transition-colors hover:bg-soundcloud-orange-dark"
                      >
                        {isCurrent && isPlaying ? (
                          <Pause size={13} fill="white" />
                        ) : (
                          <Play size={13} fill="white" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`truncate text-sm font-medium ${
                            isCurrent ? 'text-soundcloud-orange' : ''
                          }`}
                        >
                          {track.title}
                        </div>
                        <div className="truncate text-xs text-gray-500">
                          {track.artist}
                          {track.duration
                            ? ` · ${formatDuration(track.duration)}`
                            : ''}{' '}
                          · Removed from library
                        </div>
                      </div>
                      <span className="hidden flex-shrink-0 text-xs tabular-nums text-gray-500 sm:block">
                        {formatBytes(track.metaSize)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteTrack(track)}
                        aria-label={`Delete download of ${track.title}`}
                        title="Delete this track's download"
                        className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-gray-400 transition-colors hover:bg-white/10 hover:text-red-300"
                      >
                        <Trash2 size={15} />
                        <span className="hidden sm:inline">Delete</span>
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          </>
        )}
      </section>
    </div>
  )
}

export default Downloads
