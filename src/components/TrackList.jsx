import { Link, useSearchParams } from 'react-router-dom'
import { Play, Pause, Music, ExternalLink } from 'lucide-react'
import { usePlayer } from '../context/PlayerContext'
import { albumIdFromTitle } from '../lib/albums'
import { testAlbumsEnabled, withTestAlbums } from '../lib/testAlbums'
import Waveform from './Waveform'
import CacheButton from './CacheButton'

const formatTime = (seconds) => {
  if (!seconds || isNaN(seconds)) return '0:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

const TrackItem = ({ track, playlist, waveformData, showAlbum = false, showTestAlbums = false }) => {
  const { currentTrack, isPlaying, playTrack, togglePlay, progress, duration, seek } = usePlayer()
  const isCurrentTrack = currentTrack?.id === track.id

  const handlePlay = () => {
    if (isCurrentTrack) {
      togglePlay()
    } else {
      playTrack(track, playlist)
    }
  }

  const handleWaveformSeek = (time) => {
    if (isCurrentTrack) {
      seek(time)
    } else {
      // Start playing this track at the clicked position
      playTrack(track, playlist, time)
    }
  }

  return (
    <div className={`group p-2 sm:p-3 rounded-lg transition-colors ${
      isCurrentTrack ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
    } ${isCurrentTrack ? 'hover:bg-white/[0.12]' : ''}`}>
      <div className="flex items-center gap-3 sm:gap-4">
        {/* Play Button */}
        <button
          onClick={handlePlay}
          className="flex-shrink-0 w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center bg-soundcloud-orange hover:bg-soundcloud-orange-dark rounded-full transition-colors"
          aria-label={isCurrentTrack && isPlaying ? 'Pause' : 'Play'}
        >
          {isCurrentTrack && isPlaying ? (
            <Pause size={14} className="sm:w-5 sm:h-5" fill="white" />
          ) : (
            <Play size={14} className="sm:w-5 sm:h-5" fill="white" />
          )}
        </button>

        {/* Track Info & Waveform */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <h4 className={`font-semibold text-xs sm:text-sm truncate transition-colors ${
                  isCurrentTrack ? 'text-soundcloud-orange' : 'text-white group-hover:text-soundcloud-orange'
                }`}>
                  {track.title}
                </h4>
              </div>
              <p className="text-[10px] sm:text-xs text-gray-400 truncate">
                {track.artist}
                {showAlbum && track.album ? (
                  <>
                    {' · '}
                    <Link
                      to={withTestAlbums(`/album/${albumIdFromTitle(track.album)}`, showTestAlbums)}
                      onClick={(e) => e.stopPropagation()}
                      className="hover:text-soundcloud-orange transition-colors"
                    >
                      {track.album}
                    </Link>
                  </>
                ) : null}
              </p>
            </div>
            <div className="ml-2 flex flex-shrink-0 items-center gap-1 sm:gap-2">
              {track.soundcloudUrl && (
                <a
                  href={track.soundcloudUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  title="Also available on SoundCloud (opens in a new tab)"
                  aria-label={`Also available on SoundCloud: ${track.title} (opens in a new tab)`}
                  className="inline-flex h-4 items-center gap-0.5 rounded border border-soundcloud-orange/60 bg-soundcloud-orange/10 px-1 text-[9px] font-semibold uppercase leading-none tracking-wide text-soundcloud-orange transition-colors hover:border-soundcloud-orange hover:bg-soundcloud-orange/25 sm:h-5 sm:px-1.5 sm:text-[10px]"
                >
                  SC
                  <ExternalLink size={10} aria-hidden="true" />
                </a>
              )}
              <span className="w-8 text-right text-[10px] tabular-nums text-gray-400 sm:w-9 sm:text-xs">
                {formatTime(track.duration)}
              </span>
              <CacheButton track={track} />
            </div>
          </div>

          {/* Waveform */}
          {waveformData && (
            <div className="h-8 sm:h-12">
              <Waveform 
                waveformData={waveformData}
                progress={isCurrentTrack ? progress : 0}
                duration={track.duration}
                onSeek={handleWaveformSeek}
              />
            </div>
          )}
        </div>

        {/* Artwork */}
        <div className="flex-shrink-0 self-end w-10 h-10 sm:w-14 sm:h-14 rounded overflow-hidden">
          {track.artwork ? (
            <img
              src={track.artwork}
              alt=""
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-soundcloud-gray-medium to-soundcloud-gray-dark flex items-center justify-center">
              <Music size={16} className="text-gray-600 sm:w-6 sm:h-6" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const TrackList = ({ tracks, waveforms = {}, showAlbum = false }) => {
  const [searchParams] = useSearchParams()
  const showTestAlbums = testAlbumsEnabled(searchParams.toString())

  if (!tracks || tracks.length === 0) {
    return (
      <div className="text-center py-12 text-gray-400">
        No tracks available
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {tracks.map((track) => (
        <TrackItem 
          key={track.id} 
          track={track} 
          playlist={tracks}
          waveformData={waveforms[track.id]}
          showAlbum={showAlbum}
          showTestAlbums={showTestAlbums}
        />
      ))}
    </div>
  )
}

export default TrackList
