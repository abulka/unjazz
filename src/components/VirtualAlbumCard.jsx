import { Link } from 'react-router-dom'
import { Play, CheckCircle2 } from 'lucide-react'
import { usePlayer } from '../context/PlayerContext'
import { useOffline } from '../context/OfflineContext'
import { withTestAlbums } from '../lib/testAlbums'
import VirtualCover from './VirtualCover'

const VirtualAlbumCard = ({ collection, tracks, showTestAlbums = false }) => {
  const { playTrack } = usePlayer()
  const { cached } = useOffline()
  const cachedCount = tracks.filter((track) => cached[track.id]).length
  const allCached = tracks.length > 0 && cachedCount === tracks.length

  const handlePlayAlbum = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (tracks.length > 0) {
      playTrack(tracks[0], tracks)
    }
  }

  return (
    <Link to={withTestAlbums(`/collection/${collection.id}`, showTestAlbums)} className="group">
      <div className="relative overflow-hidden rounded-lg">
        <VirtualCover
          collection={collection}
          className="aspect-square w-full transition-transform duration-200 group-hover:scale-[1.02]"
        />
        {cachedCount > 0 && (
          <span
            className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-1 text-[10px] font-medium text-emerald-300 backdrop-blur-sm"
            title={`${cachedCount} of ${tracks.length} tracks available offline`}
          >
            <CheckCircle2 size={11} />
            {allCached ? 'Offline' : `${cachedCount}/${tracks.length}`}
          </span>
        )}
        <div className="absolute inset-0 flex items-center justify-center bg-transparent transition-all group-hover:bg-black/30">
          <button
            onClick={handlePlayAlbum}
            className="transform scale-75 rounded-full bg-soundcloud-orange p-4 opacity-0 transition-all hover:bg-soundcloud-orange-dark group-hover:scale-100 group-hover:opacity-100"
            aria-label={`Play ${collection.title}`}
          >
            <Play size={24} fill="white" />
          </button>
        </div>
      </div>
      <div className="mt-3">
        <h3 className="font-semibold truncate transition-colors group-hover:text-soundcloud-orange">
          {collection.title}
          <sup className="ml-1 text-[9px] font-normal uppercase tracking-wider text-gray-500">virtual</sup>
        </h3>
        <p className="mt-1 text-xs text-gray-500">
          {tracks.length} track{tracks.length !== 1 ? 's' : ''}
        </p>
      </div>
    </Link>
  )
}

export default VirtualAlbumCard
