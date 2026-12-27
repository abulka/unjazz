import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search as SearchIcon } from 'lucide-react'
import TrackList from '../components/TrackList'
import { searchTracks } from '../lib/search'
import { isTestAlbum, testAlbumsEnabled } from '../lib/testAlbums'

const Search = () => {
  const [searchParams] = useSearchParams()
  const query = searchParams.get('q') || ''
  const showTestAlbums = testAlbumsEnabled(searchParams.toString())
  const [tracks, setTracks] = useState([])
  const [waveforms, setWaveforms] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    Promise.all([
      fetch('/unjazz/metadata/tracks.json').then((res) => res.json()),
      fetch('/unjazz/metadata/waveforms.json').then((res) => res.json()).catch(() => ({})),
    ])
      .then(([tracksData, waveformsData]) => {
        if (!alive) return
        setTracks(tracksData.tracks || [])
        setWaveforms(waveformsData || {})
        setLoading(false)
      })
      .catch((error) => {
        console.error('Error loading tracks for search:', error)
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  const visibleTracks = useMemo(
    () =>
      showTestAlbums
        ? tracks
        : tracks.filter((track) => !isTestAlbum(track.album)),
    [tracks, showTestAlbums],
  )

  const trimmedQuery = query.trim()
  const results = useMemo(
    () => searchTracks(visibleTracks, trimmedQuery),
    [visibleTracks, trimmedQuery],
  )

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center text-gray-400">Loading...</div>
      </div>
    )
  }

  if (!trimmedQuery) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 sm:py-16">
        <div className="mx-auto flex max-w-xl flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-soundcloud-gray-dark text-soundcloud-orange">
            <SearchIcon size={26} />
          </div>
          <h1 className="mb-2 text-2xl font-bold sm:text-3xl">Search songs</h1>
          <p className="text-sm text-gray-400 sm:text-base">
            Start typing a song name in the search box above. Matching is loose — any
            part of the title works, and word order doesn't matter.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:py-8">
      <div className="mb-5 sm:mb-7">
        <div className="mb-1 text-xs uppercase tracking-wider text-gray-500">Search</div>
        <h1 className="text-2xl font-bold sm:text-3xl">
          Results for “{trimmedQuery}”
        </h1>
        <p className="mt-1 text-sm text-gray-400">
          {results.length} song{results.length !== 1 ? 's' : ''} found
        </p>
      </div>

      {results.length > 0 ? (
        <div className="rounded-lg bg-soundcloud-gray-dark p-3 sm:p-6">
          <TrackList tracks={results} waveforms={waveforms} showAlbum />
        </div>
      ) : (
        <div className="rounded-lg bg-soundcloud-gray-dark px-4 py-12 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-soundcloud-gray-medium text-gray-400">
            <SearchIcon size={22} />
          </div>
          <p className="text-gray-300">No songs match “{trimmedQuery}”</p>
          <p className="mt-1 text-sm text-gray-500">
            Try a shorter part of the song title or fewer words.
          </p>
        </div>
      )}
    </div>
  )
}

export default Search
