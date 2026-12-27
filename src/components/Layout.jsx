import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { ExternalLink, WifiOff } from 'lucide-react'
import AudioPlayer from './AudioPlayer'
import SearchBox from './SearchBox'
import { usePlayer } from '../context/PlayerContext'
import { useOffline } from '../context/OfflineContext'
import { TEST_ALBUMS_PARAM, testAlbumsEnabled } from '../lib/testAlbums'

const LIVE_ORIGIN = 'https://abulka.github.io'

const Layout = ({ children }) => {
  const { currentTrack, togglePlay } = usePlayer()
  const { cachedCount } = useOffline()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [isOnline, setIsOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine
  )
  const showTestAlbums = testAlbumsEnabled(searchParams.toString())

  const liveUrl = `${LIVE_ORIGIN}${import.meta.env.BASE_URL.replace(/\/$/, '')}${location.pathname}${location.search}`

  const toggleTestAlbums = () => {
    const params = new URLSearchParams(searchParams)
    if (showTestAlbums) {
      params.delete(TEST_ALBUMS_PARAM)
    } else {
      params.set(TEST_ALBUMS_PARAM, 'true')
    }
    const search = params.toString()
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '' })
  }

  useEffect(() => {
    const handleKeyPress = (e) => {
      // Only handle spacebar if a track is loaded and not typing in an input
      if (e.code === 'Space' && currentTrack &&
          !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
        e.preventDefault()
        togglePlay()
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [currentTrack, togglePlay])

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return (
    <div className="min-h-screen flex flex-col pb-24">
      {/* Header */}
      <header className="bg-soundcloud-gray-dark border-b border-soundcloud-gray-medium sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-3 sm:py-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <Link to="/" className="order-1 text-xl sm:text-2xl font-bold text-soundcloud-orange">
              Unjazz
            </Link>
            <SearchBox />
            <nav className="order-2 ml-auto flex items-center gap-4 sm:order-3 sm:ml-0 sm:gap-6 text-sm sm:text-base">
              <Link to="/" className="hover:text-soundcloud-orange transition-colors">
                Home
              </Link>
              <Link
                to="/downloads"
                className="inline-flex items-center gap-1.5 hover:text-soundcloud-orange transition-colors"
              >
                Downloads
                {cachedCount > 0 && (
                  <span
                    className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-soundcloud-orange px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white"
                    aria-label={`${cachedCount} downloaded`}
                  >
                    {cachedCount}
                  </span>
                )}
              </Link>
              <Link to="/about" className="hover:text-soundcloud-orange transition-colors">
                About
              </Link>
            </nav>
          </div>

          {/* Dev-only controls (not rendered in production builds) */}
          {import.meta.env.DEV && (
            <div className="mt-2 pt-2 border-t border-soundcloud-gray-medium flex items-center justify-end gap-4 text-xs text-gray-400">
              <button
                onClick={toggleTestAlbums}
                className={`transition-colors ${
                  showTestAlbums
                    ? 'text-soundcloud-orange hover:text-soundcloud-orange-dark'
                    : 'hover:text-soundcloud-orange'
                }`}
              >
                {showTestAlbums ? 'Hide test albums' : 'Show test albums'}
              </button>
              <a
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-soundcloud-orange transition-colors"
              >
                View on live
                <ExternalLink size={12} />
              </a>
            </div>
          )}
        </div>

        {!isOnline && (
          <div className="border-t border-soundcloud-orange/30 bg-soundcloud-orange/10 text-xs text-orange-200 sm:text-sm">
            <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2">
              <WifiOff size={14} />
              You're offline. Only downloaded songs can be played.
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {children}
      </main>

      {/* Audio Player */}
      <AudioPlayer />
    </div>
  )
}

export default Layout
