
import { Mic, MicOff, Monitor, UserIcon, VideoOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const VideoTile = ({
  stream,
  streamVersion = 0,
  name,
  muted = false,
  audioEnabled = true,
  videoEnabled = true,
  isScreenSharing = false,
  isLocal = false,
  featured = false
}) => {
  const videoRef = useRef(null)
  const [hasVideoTrack, setHasVideoTrack] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    let cancelled = false

    const updateVideoState = () => {
      if (cancelled) return

      const tracks = stream?.getVideoTracks() || []
      const activeTrack = tracks.some(
        track => track.readyState === 'live'
      )

      setHasVideoTrack(activeTrack)
    }

    const playVideo = async () => {
      if (cancelled || !video.srcObject) return

      try {
        await video.play()
      } catch (error) {
        if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') {
          console.warn('Video playback error:', error.message)
        }
      }
    }

    video.srcObject = stream || null
    video.muted = Boolean(muted)

    updateVideoState()

    stream?.addEventListener('addtrack', updateVideoState)
    stream?.addEventListener('removetrack', updateVideoState)

    const tracks = stream?.getTracks() || []

    tracks.forEach(track => {
      track.addEventListener('ended', updateVideoState)
      track.addEventListener('unmute', updateVideoState)
      track.addEventListener('mute', updateVideoState)
    })

    video.addEventListener('loadedmetadata', playVideo)
    video.addEventListener('canplay', playVideo)

    playVideo()

    return () => {
      cancelled = true

      stream?.removeEventListener('addtrack', updateVideoState)
      stream?.removeEventListener('removetrack', updateVideoState)

      tracks.forEach(track => {
        track.removeEventListener('ended', updateVideoState)
        track.removeEventListener('unmute', updateVideoState)
        track.removeEventListener('mute', updateVideoState)
      })

      video.removeEventListener('loadedmetadata', playVideo)
      video.removeEventListener('canplay', playVideo)

      video.pause()
      video.srcObject = null
    }
  }, [stream, streamVersion, muted])

  const showVideo =
    Boolean(stream) &&
    hasVideoTrack &&
    (Boolean(videoEnabled) || Boolean(isScreenSharing))

  const fitClass = isScreenSharing
    ? 'object-contain bg-black'
    : 'object-cover'

  const mirrorClass = isLocal && !isScreenSharing
    ? '-scale-x-100'
    : ''

  const ringClass = isScreenSharing
    ? 'ring-2 ring-emerald-400/80 border-emerald-400/40'
    : 'border-white/10'

  return (
    <div
      className={`group relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border bg-[#292a2d] shadow-lg transition-all duration-200 ${ringClass} ${
        featured ? 'min-h-[320px]' : 'min-h-[140px]'
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={Boolean(muted)}
        className={`h-full w-full transition-opacity duration-200 ${fitClass} ${mirrorClass} ${
          showVideo ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {!showVideo && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#292a2d] text-[#e8eaed]">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#8ab4f8]/15 text-xl font-semibold text-[#8ab4f8] ring-1 ring-[#8ab4f8]/30 sm:h-20 sm:w-20 sm:text-2xl">
            {name ? (
              name.charAt(0).toUpperCase()
            ) : (
              <UserIcon className="h-7 w-7" />
            )}
          </div>

          <span className="flex items-center gap-1.5 rounded-full bg-[#202124]/90 px-3 py-1 text-xs font-medium text-[#bdc1c6] ring-1 ring-white/10">
            <VideoOff className="h-3.5 w-3.5 text-rose-400" />
            Camera off
          </span>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-2">
        <div className="flex max-w-[75%] items-center gap-1.5 rounded-full bg-[#202124]/85 px-3 py-1 text-xs font-medium text-[#e8eaed] backdrop-blur-md ring-1 ring-white/10">
          {isScreenSharing && (
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
          )}

          <span className="truncate">
            {name || 'Participant'}
            {isLocal ? ' (You)' : ''}
            {isScreenSharing ? ' · Presenting' : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5 rounded-full bg-[#202124]/85 px-2.5 py-1 text-[#e8eaed] backdrop-blur-md ring-1 ring-white/10">
          {isScreenSharing && (
            <Monitor className="h-3.5 w-3.5 text-emerald-400" />
          )}

          {audioEnabled ? (
            <Mic className="h-3.5 w-3.5 text-[#e8eaed]" />
          ) : (
            <MicOff className="h-3.5 w-3.5 text-rose-400" />
          )}
        </div>
      </div>
    </div>
  )
}

export default VideoTile
