import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import TrackList from '../components/TrackList'
import VirtualCover from '../components/VirtualCover'
import { testAlbumsEnabled, withTestAlbums } from '../lib/testAlbums'
import { getVirtualCollection, tracksForCollection } from '../lib/virtualCollections'

const VirtualCollection = () => {
  const { collectionId } = useParams()
  const [searchParams] = useSearchParams()
  const showTestAlbums = testAlbumsEnabled(searchParams.toString())
  const collection = getVirtualCollection(collectionId)
  const [tracks, setTracks] = useState([])
  const [waveforms, setWaveforms] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    if (!collection) {
      setTracks([])
      setLoading(false)
      return
    }
    Promise.all([
      fetch('/unjazz/metadata/tracks.json').then((res) => res.json()),
      fetch('/unjazz/metadata/waveforms.json').then((res) => res.json()).catch(() => ({})),
    ])
      .then(([tracksData, waveformsData]) => {
        if (!alive) return
        const list = tracksForCollection(tracksData.tracks || [], collection, {
          includeTestAlbums: showTestAlbums,
        }).sort(
          (a, b) =>
            a.album.localeCompare(b.album) ||
            (a.trackNumber || 0) - (b.trackNumber || 0) ||
            a.filename.localeCompare(b.filename),
        )
        setTracks(list)
        setWaveforms(waveformsData)
        setLoading(false)
      })
      .catch((err) => {
        console.error('Error loading collection:', err)
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [collectionId, showTestAlbums])

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="text-center text-gray-400">Loading...</div>
      </div>
    )
  }

  if (!collection || tracks.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <Link
          to={withTestAlbums('/', showTestAlbums)}
          className="mb-8 inline-flex items-center gap-2 text-soundcloud-orange hover:text-soundcloud-orange-dark"
        >
          <ArrowLeft size={20} />
          Back to Home
        </Link>
        <div className="py-12 text-center text-gray-400">Collection not found</div>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-4 sm:py-8">
      <Link
        to={withTestAlbums('/', showTestAlbums)}
        className="mb-4 inline-flex items-center gap-2 text-soundcloud-orange hover:text-soundcloud-orange-dark sm:mb-8"
      >
        <ArrowLeft size={20} />
        Back to Home
      </Link>

      <div className="mb-8 flex flex-col gap-6 sm:mb-12 sm:flex-row">
        <div className="flex h-40 w-40 flex-shrink-0 justify-center sm:block sm:h-64 sm:w-64">
          <VirtualCover collection={collection} large className="h-full w-full" />
        </div>

        <div className="flex flex-1 flex-col justify-end text-center sm:text-left">
          <div className="mb-1 text-xs uppercase tracking-wider text-gray-400 sm:text-sm">
            Virtual collection
            <sup className="ml-1 text-[9px] font-semibold text-gray-500">virtual</sup>
          </div>
          <h1 className="mb-2 text-2xl font-bold sm:text-4xl">{collection.title}</h1>
          <p className="text-base text-gray-400 sm:text-xl">Unjazz</p>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-gray-300 sm:mx-0 sm:text-base">
            {collection.description}
          </p>
          <div className="mt-2 text-xs text-gray-500 sm:text-sm">
            {tracks.length} track{tracks.length !== 1 ? 's' : ''}
          </div>
        </div>
      </div>

      <div className="mb-8 rounded-lg bg-soundcloud-gray-dark p-3 sm:p-6">
        <h2 className="mb-4 px-1 text-xl font-bold sm:mb-6 sm:text-2xl">Tracks</h2>
        <TrackList tracks={tracks} waveforms={waveforms} showAlbum />
      </div>
    </div>
  )
}

export default VirtualCollection
