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
  const collectionHref = withTestAlbums(`/collection/${collection.id}`, showTestAlbums)

  const handlePlayAlbum = () => {
    if (tracks.length > 0) {
      playTrack(tracks[0], tracks)
    }
  }

  return (
    <div className="group relative">
      <div className="relative overflow-hidden rounded-lg">
        <Link
          to={collectionHref}
          tabIndex={-1}
          aria-hidden="true"
          className="block"
        >
          <VirtualCover
            collection={collection}
            className="aspect-square w-full transition-transform duration-200 group-hover:scale-[1.02]"
          />
        </Link>

        {cachedCount > 0 && (
          <span
            className="pointer-events-none absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-1 text-[10px] font-medium text-emerald-300 backdrop-blur-sm"
            title={`${cachedCount} of ${tracks.length} tracks available offline`}
          >
            <CheckCircle2 size={11} />
            {allCached ? 'Offline' : `${cachedCount}/${tracks.length}`}
          </span>
        )}

        <button
          type="button"
          onClick={handlePlayAlbum}
          aria-label={`Play ${collection.title}`}
          title={`Play ${collection.title}`}
          className="absolute bottom-2 right-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-soundcloud-orange text-white shadow-lg transition-transform hover:scale-105 hover:bg-soundcloud-orange-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-10 sm:w-10"
        >
          <Play size={16} fill="white" />
        </button>
      </div>

      <Link
        to={collectionHref}
        className="mt-3 block rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soundcloud-orange"
      >
        <h3 className="font-semibold truncate transition-colors group-hover:text-soundcloud-orange">
          {collection.title}
          <sup className="ml-1 text-[9px] font-normal uppercase tracking-wider text-gray-500">virtual</sup>
        </h3>
        <p className="mt-1 text-xs text-gray-500">
          {tracks.length} track{tracks.length !== 1 ? 's' : ''}
        </p>
      </Link>
    </div>
  )
}

export default VirtualAlbumCard
