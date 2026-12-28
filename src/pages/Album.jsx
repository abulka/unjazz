import { useState, useEffect } from 'react'
import { useParams, useSearchParams, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Music,
  Download,
  CheckCircle2,
  Loader2,
  Trash2,
  X,
  Play,
  Pause,
} from 'lucide-react'
import TrackList from '../components/TrackList'
import { useOffline } from '../context/OfflineContext'
import { usePlayer } from '../context/PlayerContext'
import { formatBytes } from '../lib/albums'
import { isTestAlbum, testAlbumsEnabled, withTestAlbums } from '../lib/testAlbums'

const Album = () => {
  const { albumId } = useParams()
  const [album, setAlbum] = useState(null)
  const [tracks, setTracks] = useState([])
  const [waveforms, setWaveforms] = useState({})
  const [loading, setLoading] = useState(true)
  const [searchParams] = useSearchParams()
  const showTestAlbums = testAlbumsEnabled(searchParams.toString())
  const {
    cached,
    tasks,
    downloadAlbum,
    cancelDownload,
    deleteAlbum,
  } = useOffline()
  const { currentTrack, isPlaying, playTrack, togglePlay } = usePlayer()

  useEffect(() => {
    // Load tracks and filter by album
    Promise.all([
      fetch('/unjazz/metadata/tracks.json').then(res => res.json()),
      fetch('/unjazz/metadata/waveforms.json').then(res => res.json()).catch(() => ({}))
    ])
      .then(([tracksData, waveformsData]) => {
        const albumTracks = tracksData.tracks.filter(
          track => track.album.toLowerCase().replace(/\s+/g, '-') === albumId
        )
        
        // Sort tracks by trackNumber, then by filename
        albumTracks.sort((a, b) => {
          if (a.trackNumber !== b.trackNumber) {
            return a.trackNumber - b.trackNumber
          }
          return a.filename.localeCompare(b.filename)
        })
        
        if (albumTracks.length > 0) {
          setAlbum({
            id: albumId,
            title: albumTracks[0].album,
            artist: albumTracks[0].artist,
            artwork: albumTracks[0].albumArtwork,
            description:
              albumTracks.find((track) => track.albumDescription)?.albumDescription || ''
          })
          setTracks(albumTracks)
          setWaveforms(waveformsData)
        }
        
        setLoading(false)
      })
      .catch(err => {
        console.error('Error loading album:', err)
        setLoading(false)
      })
  }, [albumId])

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center text-gray-400">Loading...</div>
      </div>
    )
  }

  if (!album || (isTestAlbum(album.title) && !showTestAlbums)) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <Link to={withTestAlbums('/', showTestAlbums)} className="inline-flex items-center gap-2 text-soundcloud-orange hover:text-soundcloud-orange-dark mb-8">
          <ArrowLeft size={20} />
          Back to Home
        </Link>
        <div className="text-center py-12 text-gray-400">
          Album not found
        </div>
      </div>
    )
  }

  const isCurrentDownload = (track) =>
    Boolean(cached[track.id]) && !cached[track.id].stale
  const cachedCount = tracks.filter(isCurrentDownload).length
  const allCached = tracks.length > 0 && cachedCount === tracks.length
  const activeTasks = tracks.filter((track) => {
    const task = tasks[track.id]
    return task && (task.state === 'downloading' || task.state === 'queued')
  })
  const isDownloading = activeTasks.length > 0
  const errorTasks = tracks.filter((track) => tasks[track.id]?.state === 'error')
  const remainingSize = tracks.reduce(
    (sum, track) => sum + (isCurrentDownload(track) ? 0 : Number(track.size) || 0),
    0,
  )
  const totalBytes = tracks.reduce(
    (sum, track) =>
      sum + (cached[track.id]?.size || Number(track.size) || 0),
    0,
  )
  const loadedBytes = tracks.reduce((sum, track) => {
    if (isCurrentDownload(track)) return sum + (cached[track.id].size || 0)
    const task = tasks[track.id]
    if (task && (task.state === 'downloading' || task.state === 'queued')) {
      return sum + (task.loaded || 0)
    }
    return sum
  }, 0)
  const progressPercent =
    totalBytes > 0 ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100)) : 0

  const isAlbumTrackCurrent = tracks.some((track) => track.id === currentTrack?.id)
  const isPlayingAlbum = isAlbumTrackCurrent && isPlaying

  const handlePlayAlbum = () => {
    if (tracks.length === 0) return
    if (isAlbumTrackCurrent) {
      togglePlay()
    } else {
      playTrack(tracks[0], tracks)
    }
  }

  const handleRemoveAlbum = () => {
    if (window.confirm(`Delete all offline downloads from “${album.title}”?`)) {
      deleteAlbum(album.title, tracks.map((track) => track.id))
    }
  }

  const handleCancelAlbum = () => {
    activeTasks.forEach((track) => cancelDownload(track.id))
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-4 sm:py-8">
      <Link to={withTestAlbums('/', showTestAlbums)} className="inline-flex items-center gap-2 text-soundcloud-orange hover:text-soundcloud-orange-dark mb-4 sm:mb-8">
        <ArrowLeft size={20} />
        Back to Home
      </Link>

      {/* Album Header */}
      <div className="flex flex-col sm:flex-row gap-6 mb-8 sm:mb-12">
        <div className="flex-shrink-0 flex justify-center sm:block">
          {album.artwork ? (
            <img 
              src={album.artwork} 
              alt={album.title}
              className="w-40 h-40 sm:w-64 sm:h-64 rounded-lg object-cover shadow-2xl"
            />
          ) : (
            <div className="w-40 h-40 sm:w-64 sm:h-64 rounded-lg bg-gradient-to-br from-soundcloud-gray-medium to-soundcloud-gray-dark flex items-center justify-center">
              <Music size={48} className="sm:w-24 sm:h-24 text-gray-600" />
            </div>
          )}
        </div>

        <div className="flex-1 text-center sm:text-left flex flex-col justify-end">
          <div className="text-xs sm:text-sm text-gray-400 mb-1 uppercase tracking-wider">Album</div>
          <h1 className="text-2xl sm:text-4xl font-bold mb-2">{album.title}</h1>
          <p className="text-base sm:text-xl text-gray-400">{album.artist}</p>
          
          {album.description && (
            <p className="text-gray-300 text-sm sm:text-base mt-2 mb-2 max-w-2xl line-clamp-3 sm:line-clamp-none mx-auto sm:mx-0">
              {album.description}
            </p>
          )}

          <div className="text-xs sm:text-sm text-gray-500 mt-1">
            {tracks.length} track{tracks.length !== 1 ? 's' : ''}
          </div>

          <div className="mt-4 flex items-center justify-center sm:justify-start">
            <button
              type="button"
              onClick={handlePlayAlbum}
              aria-label={isPlayingAlbum ? 'Pause album' : 'Play album'}
              className="inline-flex items-center gap-1.5 rounded-full bg-soundcloud-orange px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-soundcloud-orange-dark sm:text-sm"
            >
              {isPlayingAlbum ? (
                <Pause size={15} fill="white" />
              ) : (
                <Play size={15} fill="white" />
              )}
              {isPlayingAlbum ? 'Pause album' : 'Play album'}
            </button>
          </div>
        </div>
      </div>

      {/* Track List */}
      <div className="bg-soundcloud-gray-dark rounded-lg p-3 sm:p-6 mb-8">
        <h2 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6 px-1">Tracks</h2>
        <TrackList tracks={tracks} waveforms={waveforms} />
      </div>

      {/* Album download controls */}
      <div className="mb-8 rounded-lg bg-soundcloud-gray-dark p-4 sm:p-5">
        <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            <h2 className="text-base font-semibold sm:text-lg">Offline listening</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              Download this album to play it without an internet connection.
            </p>
          </div>

          <div className="flex flex-col items-center gap-2 sm:items-end">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
              {allCached ? (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 sm:text-sm">
                    <CheckCircle2 size={15} />
                    Downloaded
                  </span>
                  <button
                    type="button"
                    onClick={handleRemoveAlbum}
                    className="inline-flex items-center gap-1.5 rounded-full border border-soundcloud-gray-medium px-3 py-1.5 text-xs text-gray-300 transition-colors hover:border-red-500/50 hover:text-red-300 sm:text-sm"
                  >
                    <Trash2 size={14} />
                    Remove album downloads
                  </button>
                </>
              ) : isDownloading ? (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-soundcloud-orange/15 px-3 py-1.5 text-xs font-medium text-soundcloud-orange sm:text-sm">
                    <Loader2 size={14} className="animate-spin" />
                    Downloading {cachedCount}/{tracks.length}
                    {totalBytes > 0 ? ` · ${progressPercent}%` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={handleCancelAlbum}
                    className="inline-flex items-center gap-1.5 rounded-full border border-soundcloud-gray-medium px-3 py-1.5 text-xs text-gray-300 transition-colors hover:text-white sm:text-sm"
                  >
                    <X size={14} />
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => downloadAlbum(tracks)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-soundcloud-orange/60 bg-transparent px-4 py-2 text-xs font-semibold text-soundcloud-orange transition-colors hover:border-soundcloud-orange hover:bg-soundcloud-orange/10 sm:text-sm"
                >
                  <Download size={15} />
                  {cachedCount > 0
                    ? `Download remaining (${tracks.length - cachedCount})`
                    : 'Download album'}
                  {remainingSize > 0 && (
                    <span className="font-normal opacity-80">
                      · {formatBytes(remainingSize)}
                    </span>
                  )}
                </button>
              )}
            </div>

            {isDownloading && totalBytes > 0 && (
              <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-soundcloud-gray-medium">
                <div
                  className="h-full rounded-full bg-soundcloud-orange transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            )}

            {!isDownloading && errorTasks.length > 0 && (
              <p className="text-xs text-red-400">
                {errorTasks.length} song{errorTasks.length !== 1 ? 's' : ''} failed to
                download.{' '}
                <Link
                  to="/downloads"
                  className="underline hover:text-red-300"
                >
                  View downloads
                </Link>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default Album
