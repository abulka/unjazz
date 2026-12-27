import { createContext, useContext, useState, useRef, useEffect } from 'react'
import { Howl } from 'howler'
import { useOffline } from './OfflineContext'
import {
  getTrackObjectUrl,
  loadTrackObjectUrl,
  setPlayingObjectUrl,
} from '../lib/offlineStore'

const PlayerContext = createContext()

export const usePlayer = () => {
  const context = useContext(PlayerContext)
  if (!context) {
    throw new Error('usePlayer must be used within PlayerProvider')
  }
  return context
}

export const PlayerProvider = ({ children }) => {
  const { cached, ensureCached } = useOffline()
  const [currentTrack, setCurrentTrack] = useState(null)
  const [playlist, setPlaylist] = useState([])
  const [isPlaying, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1.0)
  const [playbackError, setPlaybackError] = useState(null)

  const soundRef = useRef(null)
  const progressInterval = useRef(null)
  const playlistRef = useRef([])
  const currentTrackRef = useRef(null)
  const isSeeking = useRef(false)
  const loadIdRef = useRef(0)
  const volumeRef = useRef(volume)
  const durationRef = useRef(duration)
  const cachedRef = useRef(cached)

  useEffect(() => {
    cachedRef.current = cached
  }, [cached])

  // Keep refs in sync with state
  useEffect(() => {
    playlistRef.current = playlist
  }, [playlist])

  useEffect(() => {
    currentTrackRef.current = currentTrack
  }, [currentTrack])

  useEffect(() => {
    durationRef.current = duration
  }, [duration])

  // Auto-cache tracks as they are played (when enabled)
  useEffect(() => {
    if (currentTrack) {
      ensureCached(currentTrack)
    }
  }, [currentTrack, ensureCached])

  // Release any blob URL still in use when the provider unmounts
  useEffect(() => {
    return () => {
      if (soundRef.current) soundRef.current.unload()
      setPlayingObjectUrl(null)
    }
  }, [])

  // Update Media Session API
  useEffect(() => {
    if (currentTrack && 'mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album,
        artwork: currentTrack.artwork ? [
          { src: currentTrack.artwork, sizes: '512x512', type: 'image/jpeg' }
        ] : []
      })

      navigator.mediaSession.setActionHandler('play', () => play())
      navigator.mediaSession.setActionHandler('pause', () => pause())
      navigator.mediaSession.setActionHandler('previoustrack', () => previous())
      navigator.mediaSession.setActionHandler('nexttrack', () => next())
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details.seekTime) {
          seek(details.seekTime)
        }
      })
    }
  }, [currentTrack])

  // Track progress
  useEffect(() => {
    if (isPlaying && soundRef.current) {
      progressInterval.current = setInterval(() => {
        // Don't update progress while seeking
        if (isSeeking.current) return

        const currentPos = soundRef.current?.seek()
        // Howler returns the sound ID if not loaded yet
        if (typeof currentPos === 'number') {
          setProgress(currentPos)

          // Update Media Session position
          if ('mediaSession' in navigator && durationRef.current > 0) {
            navigator.mediaSession.setPositionState({
              duration: durationRef.current,
              playbackRate: 1.0,
              position: currentPos
            })
          }
        }
      }, 100)
    } else {
      if (progressInterval.current) {
        clearInterval(progressInterval.current)
      }
    }
    return () => {
      if (progressInterval.current) {
        clearInterval(progressInterval.current)
      }
    }
  }, [isPlaying, duration])

  const clearProgressTimer = () => {
    if (progressInterval.current) {
      clearInterval(progressInterval.current)
      progressInterval.current = null
    }
  }

  const unloadCurrentSound = () => {
    clearProgressTimer()
    if (soundRef.current) {
      soundRef.current.unload()
      soundRef.current = null
    }
    setPlayingObjectUrl(null)
    setIsPlaying(false)
  }

  const startSound = (track, src, objectUrl, startTime, requestId) => {
    if (requestId !== loadIdRef.current) return

    const sound = new Howl({
      src: [src],
      html5: true,
      // Audio URLs go through the CORS proxy, so the extension is hidden and
      // Howler cannot infer the format. Track format comes from the manifest.
      format: [track.format || 'mp3'],
      volume: volumeRef.current,
      onload: function() {
        if (requestId !== loadIdRef.current) return
        const trackDuration = sound.duration()
        setDuration(trackDuration)
        durationRef.current = trackDuration
        // Seek to start time if specified (clamped to valid range)
        if (startTime > 0 && trackDuration > 0) {
          const clampedStart = Math.min(startTime, Math.max(trackDuration - 0.1, 0))
          sound.seek(clampedStart)
          setProgress(clampedStart)
        }
      },
      onplay: function() {
        if (requestId !== loadIdRef.current) return
        setIsPlaying(true)
      },
      onpause: function() {
        if (requestId !== loadIdRef.current) return
        setIsPlaying(false)
      },
      onend: function() {
        if (requestId !== loadIdRef.current) return
        next()
      },
      onloaderror: function(id, error) {
        handleSoundError(track, objectUrl, error)
      },
      onplayerror: function(id, error) {
        handleSoundError(track, objectUrl, error)
      }
    })

    soundRef.current = sound
    setPlayingObjectUrl(objectUrl)
    sound.play()
  }

  const handleSoundError = (track, objectUrl, error) => {
    console.error('Error loading track:', track?.title, error)
    setIsPlaying(false)
    if (objectUrl) {
      setPlaybackError(
        "Couldn't play the downloaded copy. Try removing and downloading it again."
      )
    } else if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setPlaybackError(
        "This song isn't downloaded, so it can't play offline. Download it to listen without a connection."
      )
    } else {
      setPlaybackError("Couldn't play this song. Check your connection and try again.")
    }
  }

  const playTrack = (track, newPlaylist = null, startTime = 0) => {
    if (!track) return
    if (newPlaylist) {
      setPlaylist(newPlaylist)
      playlistRef.current = newPlaylist
    }

    const requestId = ++loadIdRef.current

    unloadCurrentSound()

    setCurrentTrack(track)
    currentTrackRef.current = track
    setProgress(startTime)
    setDuration(0)
    durationRef.current = 0
    setPlaybackError(null)

    const cachedUrl = getTrackObjectUrl(track.id)
    if (cachedUrl) {
      startSound(track, cachedUrl, cachedUrl, startTime, requestId)
      return
    }

    if (cachedRef.current[track.id]) {
      // Cached in a previous session but its object URL has not been prepared yet
      loadTrackObjectUrl(track.id)
        .then((url) => {
          if (requestId !== loadIdRef.current) return
          if (url) {
            startSound(track, url, url, startTime, requestId)
          } else {
            startSound(track, track.url, null, startTime, requestId)
          }
        })
        .catch((error) => {
          console.warn('Could not load offline audio, falling back to streaming:', error)
          if (requestId !== loadIdRef.current) return
          startSound(track, track.url, null, startTime, requestId)
        })
      return
    }

    // Stream directly (synchronously inside the user gesture)
    startSound(track, track.url, null, startTime, requestId)
  }

  const play = () => {
    if (soundRef.current) {
      soundRef.current.play()
    }
  }

  const pause = () => {
    if (soundRef.current) {
      soundRef.current.pause()
    }
  }

  const togglePlay = () => {
    if (isPlaying) {
      pause()
    } else {
      play()
    }
  }

  const seek = (time) => {
    if (soundRef.current) {
      // Clamp time to valid range
      const clampedTime = Math.max(0, Math.min(time, durationRef.current))

      // Set seeking flag to prevent progress updates during seek
      isSeeking.current = true
      soundRef.current.seek(clampedTime)
      setProgress(clampedTime)

      // Clear seeking flag after a short delay
      setTimeout(() => {
        isSeeking.current = false
      }, 150)
    }
  }

  const changeVolume = (newVolume) => {
    volumeRef.current = newVolume
    setVolume(newVolume)
    if (soundRef.current) {
      soundRef.current.volume(newVolume)
    }
  }

  const next = () => {
    if (playlistRef.current.length === 0) return
    const currentIndex = playlistRef.current.findIndex(t => t.id === currentTrackRef.current?.id)
    const nextIndex = (currentIndex + 1) % playlistRef.current.length
    playTrack(playlistRef.current[nextIndex])
  }

  const previous = () => {
    if (playlistRef.current.length === 0) return
    const currentIndex = playlistRef.current.findIndex(t => t.id === currentTrackRef.current?.id)
    const prevIndex = currentIndex === 0 ? playlistRef.current.length - 1 : currentIndex - 1
    playTrack(playlistRef.current[prevIndex])
  }

  const value = {
    currentTrack,
    playlist,
    isPlaying,
    progress,
    duration,
    volume,
    playbackError,
    playTrack,
    togglePlay,
    play,
    pause,
    seek,
    changeVolume,
    next,
    previous
  }

  return (
    <PlayerContext.Provider value={value}>
      {children}
    </PlayerContext.Provider>
  )
}
