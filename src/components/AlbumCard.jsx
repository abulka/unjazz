import { Link } from 'react-router-dom'
import { Play, Music, CheckCircle2 } from 'lucide-react'
import { usePlayer } from '../context/PlayerContext'
import { useOffline } from '../context/OfflineContext'
import { withTestAlbums } from '../lib/testAlbums'

const AlbumCard = ({ album, tracks, showTestAlbums = false }) => {
  const { playTrack } = usePlayer()
  const { cached } = useOffline()
  const cachedCount = tracks.filter((track) => cached[track.id]).length
  const allCached = tracks.length > 0 && cachedCount === tracks.length
  const albumHref = withTestAlbums(`/album/${album.id}`, showTestAlbums)

  const handlePlayAlbum = () => {
    if (tracks.length > 0) {
      playTrack(tracks[0], tracks)
    }
  }

  return (
    <div className="group relative">
      <div className="relative overflow-hidden rounded-lg bg-soundcloud-gray-medium transition-all hover:bg-soundcloud-gray-light">
        <Link
          to={albumHref}
          tabIndex={-1}
          aria-hidden="true"
          className="block"
        >
          {album.artwork ? (
            <img
              src={album.artwork}
              alt=""
              className="aspect-square w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex aspect-square w-full items-center justify-center bg-gradient-to-br from-soundcloud-gray-medium to-soundcloud-gray-dark">
              <Music size={64} className="text-gray-600" />
            </div>
          )}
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
          aria-label={`Play ${album.title}`}
          title={`Play ${album.title}`}
          className="absolute bottom-2 right-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-soundcloud-orange text-white shadow-lg transition-transform hover:scale-105 hover:bg-soundcloud-orange-dark focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-10 sm:w-10"
        >
          <Play size={16} fill="white" />
        </button>
      </div>

      <Link
        to={albumHref}
        className="mt-3 block rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soundcloud-orange"
      >
        <h3 className="font-semibold truncate transition-colors group-hover:text-soundcloud-orange">
          {album.title}
        </h3>
        <p className="text-sm text-gray-400 truncate">{album.artist}</p>
        <p className="text-xs text-gray-500 mt-1">{tracks.length} tracks</p>
      </Link>
    </div>
  )
}

export default AlbumCard
