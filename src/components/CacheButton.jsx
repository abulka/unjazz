import { Download, CheckCircle2, Loader2, AlertCircle, RefreshCw } from 'lucide-react'
import { useOffline } from '../context/OfflineContext'

const CacheButton = ({ track, size = 16, className = '' }) => {
  const { cached, tasks, downloadTrack, cancelDownload, deleteTrack } = useOffline()
  if (!track) return null

  const meta = cached[track.id]
  const task = tasks[track.id]
  const isWorking = task?.state === 'downloading' || task?.state === 'queued'

  const progressPercent =
    task?.state === 'downloading' && task.total > 0
      ? Math.min(100, Math.round(((task.loaded || 0) / task.total) * 100))
      : null

  const handleClick = (event) => {
    event.preventDefault()
    event.stopPropagation()

    if (isWorking) {
      cancelDownload(track.id)
      return
    }

    if (task?.state === 'error') {
      downloadTrack(track)
      return
    }

    if (meta?.stale) {
      downloadTrack(track)
      return
    }

    if (meta) {
      if (window.confirm(`Delete the offline download of “${track.title}”?`)) {
        deleteTrack(track.id)
      }
      return
    }

    downloadTrack(track)
  }

  let title
  let label
  let icon

  if (isWorking) {
    const percentText = progressPercent !== null ? ` ${progressPercent}%` : ''
    title = `Downloading${percentText} — click to cancel`
    label = `Cancel download of ${track.title}`
    icon = (
      <span className="inline-flex items-center gap-1 text-soundcloud-orange">
        <Loader2 size={size} className="animate-spin" />
        {progressPercent !== null && (
          <span className="text-[10px] tabular-nums leading-none">{progressPercent}%</span>
        )}
      </span>
    )
  } else if (task?.state === 'error') {
    title = `${task.error || 'Download failed'} — click to retry`
    label = `Retry download of ${track.title}`
    icon = <AlertCircle size={size} className="text-red-400" />
  } else if (meta?.stale) {
    title = 'Update available for this download — click to update'
    label = `Update download of ${track.title}`
    icon = <RefreshCw size={size} className="text-amber-400" />
  } else if (meta) {
    title = 'Downloaded for offline listening — click to delete this download'
    label = `Delete download of ${track.title}`
    icon = <CheckCircle2 size={size} className="text-emerald-400" />
  } else {
    title = 'Download for offline listening'
    label = `Download ${track.title} for offline listening`
    icon = <Download size={size} />
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title={title}
      aria-label={label}
      className={`inline-flex flex-shrink-0 items-center justify-center rounded-md p-1.5 transition-colors hover:bg-white/10 ${
        meta || isWorking || task?.state === 'error'
          ? ''
          : 'text-gray-400 hover:text-soundcloud-orange'
      } ${className}`}
    >
      {icon}
    </button>
  )
}

export default CacheButton
