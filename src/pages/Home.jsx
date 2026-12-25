import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import AlbumCard from '../components/AlbumCard'
import VirtualAlbumCard from '../components/VirtualAlbumCard'
import { isTestAlbum, testAlbumsEnabled } from '../lib/testAlbums'
import { VIRTUAL_COLLECTIONS, tracksForCollection } from '../lib/virtualCollections'

const Home = () => {
  const [albums, setAlbums] = useState([])
  const [tracks, setTracks] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchParams] = useSearchParams()
  const showTestAlbums = testAlbumsEnabled(searchParams.toString())

  useEffect(() => {
    // Load tracks metadata
    fetch('/unjazz/metadata/tracks.json')
      .then(res => res.json())
      .then(data => {
        setTracks(data.tracks || [])
        
        // Group tracks by album
        const albumMap = {}
        data.tracks.forEach(track => {
          const albumId = track.album.toLowerCase().replace(/\s+/g, '-')
          if (!albumMap[albumId]) {
            albumMap[albumId] = {
              id: albumId,
              title: track.album,
              artist: track.artist,
              artwork: track.albumArtwork,
              tracks: []
            }
          }
          albumMap[albumId].tracks.push(track)
        })
        
        setAlbums(Object.values(albumMap))
        setLoading(false)
      })
      .catch(err => {
        console.error('Error loading tracks:', err)
        setLoading(false)
      })
  }, [])

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center text-gray-400">Loading...</div>
      </div>
    )
  }

  const visibleAlbums = showTestAlbums
    ? albums
    : albums.filter(album => !isTestAlbum(album.title))

  const virtualCollections = VIRTUAL_COLLECTIONS
    .map(collection => ({
      ...collection,
      tracks: tracksForCollection(tracks, collection, { includeTestAlbums: showTestAlbums }),
    }))
    .filter(collection => collection.tracks.length > 0)

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:py-8">
      {/* Hero Section */}
      <section className="mb-8 sm:mb-12">
        <h1 className="text-3xl sm:text-4xl font-bold mb-2 sm:mb-4">Discover Music</h1>
        <p className="text-gray-400 text-base sm:text-lg">
          Stream your favorite tracks and albums
        </p>
      </section>

      {/* Albums Grid */}
      {visibleAlbums.length > 0 ? (
        <section>
          <h2 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Albums</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6">
            {visibleAlbums.map(album => (
              <AlbumCard 
                key={album.id} 
                album={album} 
                tracks={album.tracks}
                showTestAlbums={showTestAlbums}
              />
            ))}
          </div>
        </section>
      ) : (
        <div className="text-center py-12">
          <p className="text-gray-400 mb-4">No albums found</p>
          <p className="text-sm text-gray-500">
            Add MP3 files to your albums folder and run <code className="bg-soundcloud-gray-medium px-2 py-1 rounded">npm run generate</code>
          </p>
        </div>
      )}

      {/* Virtual collections derived from track metadata */}
      {virtualCollections.length > 0 && (
        <section className="mt-10 sm:mt-14">
          <div className="mb-4 flex items-baseline gap-3 sm:mb-6">
            <h2 className="text-xl sm:text-2xl font-bold">Virtual Collections</h2>
            <span className="text-xs uppercase tracking-wider text-gray-500">derived views</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-6">
            {virtualCollections.map(collection => (
              <VirtualAlbumCard
                key={collection.id}
                collection={collection}
                tracks={collection.tracks}
                showTestAlbums={showTestAlbums}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export default Home
