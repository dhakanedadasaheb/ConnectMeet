
import {
  Circle,
  Download,
  Pause,
  Play,
  Square,
  Video,
  X
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'

const MeetingRecording = ({ stream, onClose }) => {
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const blobUrlRef = useRef(null)
  const durationRef = useRef(0)

  const [status, setStatus] = useState('idle')
  const [duration, setDuration] = useState(0)
  const [recordedBlob, setRecordedBlob] = useState(null)

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const startTimer = () => {
    clearTimer()
    timerRef.current = setInterval(() => {
      durationRef.current += 1
      setDuration(durationRef.current)
    }, 1000)
  }

  const getSupportedMimeType = () => {
    const types = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4'
    ]

    return types.find(type => MediaRecorder.isTypeSupported(type))
  }

  const startRecording = () => {
    if (!stream || stream.getTracks().every(track => track.readyState !== 'live')) {
      toast.error('No active meeting stream available')
      return
    }

    if (!window.MediaRecorder) {
      toast.error('Recording is not supported in this browser')
      return
    }

    try {
      clearTimer()

      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = null
      }

      chunksRef.current = []
      durationRef.current = 0
      setDuration(0)
      setRecordedBlob(null)

      const activeTracks = stream.getTracks().filter(
        track => track.readyState === 'live'
      )

      const recordingStream = new MediaStream(activeTracks)
      const mimeType = getSupportedMimeType()

      const recorder = new MediaRecorder(
        recordingStream,
        mimeType ? { mimeType } : undefined
      )

      recorderRef.current = recorder

      recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      recorder.onerror = () => {
        clearTimer()
        setStatus('stopped')
        toast.error('Recording failed')
      }

      recorder.onstop = () => {
        clearTimer()

        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'video/webm'
        })

        if (blob.size > 0) {
          setRecordedBlob(blob)
          setStatus('stopped')
          toast.success('Recording is ready to download')
        } else {
          setStatus('idle')
          toast.error('No recording data was captured')
        }
      }

      recorder.start(1000)
      setStatus('recording')
      startTimer()
      toast.success('Recording started')
    } catch (error) {
      console.error('Recording error:', error)
      clearTimer()
      setStatus('idle')
      toast.error(error.message || 'Unable to start recording')
    }
  }

  const pauseRecording = () => {
    const recorder = recorderRef.current

    if (recorder?.state === 'recording') {
      recorder.pause()
      clearTimer()
      setStatus('paused')
    }
  }

  const resumeRecording = () => {
    const recorder = recorderRef.current

    if (recorder?.state === 'paused') {
      recorder.resume()
      startTimer()
      setStatus('recording')
    }
  }

  const stopRecording = () => {
    const recorder = recorderRef.current

    if (recorder && recorder.state !== 'inactive') {
      clearTimer()
      recorder.stop()
      setStatus('stopped')
    }
  }

  const downloadRecording = () => {
    if (!recordedBlob || recordedBlob.size === 0) {
      toast.error('No recording available')
      return
    }

    const extension = recordedBlob.type.includes('mp4') ? 'mp4' : 'webm'
    const url = URL.createObjectURL(recordedBlob)
    blobUrlRef.current = url

    const link = document.createElement('a')
    link.href = url
    link.download = `ConnectMeet-${new Date().toISOString().replace(/[:.]/g, '-')}.${extension}`

    document.body.appendChild(link)
    link.click()
    link.remove()

    toast.success('Recording downloaded')

    setTimeout(() => {
      if (blobUrlRef.current === url) {
        URL.revokeObjectURL(url)
        blobUrlRef.current = null
      }
    }, 1000)
  }

  const closeRecording = () => {
    clearTimer()

    const recorder = recorderRef.current

    if (recorder && recorder.state !== 'inactive') {
      recorder.stop()
    }

    onClose?.()
  }

  useEffect(() => {
    return () => {
      clearTimer()

      const recorder = recorderRef.current

      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null
        recorder.stop()
      }

      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = null
      }
    }
  }, [])

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-red-100 p-3 text-red-600">
              <Video size={22} />
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Meeting Recording
              </h2>
              <p className="text-sm text-slate-500">
                Record your meeting
              </p>
            </div>
          </div>

          <button
            onClick={closeRecording}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Close recording"
          >
            <X size={20} />
          </button>
        </div>

        <div className="my-7 rounded-xl bg-slate-50 p-6 text-center">
          <div className="flex items-center justify-center gap-2">
            <span className={`size-3 rounded-full ${
              status === 'recording'
                ? 'animate-pulse bg-red-500'
                : status === 'paused'
                  ? 'bg-amber-500'
                  : 'bg-slate-300'
            }`} />

            <span className="text-sm font-medium capitalize text-slate-600">
              {status === 'idle' ? 'Ready to record' : status}
            </span>
          </div>

          <h1 className="mt-4 text-4xl font-bold tabular-nums text-slate-900">
            {formatTime(duration)}
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Recording duration
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-3">
          {status === 'idle' && (
            <button
              onClick={startRecording}
              className="flex items-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-white hover:bg-red-700"
            >
              <Circle size={17} />
              Start Recording
            </button>
          )}

          {status === 'recording' && (
            <>
              <button
                onClick={pauseRecording}
                className="flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-white hover:bg-amber-600"
              >
                <Pause size={17} />
                Pause
              </button>

              <button
                onClick={stopRecording}
                className="flex items-center gap-2 rounded-lg bg-slate-800 px-5 py-3 text-white hover:bg-slate-900"
              >
                <Square size={16} />
                Stop
              </button>
            </>
          )}

          {status === 'paused' && (
            <>
              <button
                onClick={resumeRecording}
                className="flex items-center gap-2 rounded-lg bg-green-600 px-5 py-3 text-white hover:bg-green-700"
              >
                <Play size={17} />
                Resume
              </button>

              <button
                onClick={stopRecording}
                className="flex items-center gap-2 rounded-lg bg-slate-800 px-5 py-3 text-white hover:bg-slate-900"
              >
                <Square size={16} />
                Stop
              </button>
            </>
          )}

          {status === 'stopped' && recordedBlob && (
            <>
              <button
                onClick={downloadRecording}
                className="flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-white hover:bg-indigo-700"
              >
                <Download size={17} />
                Download Recording
              </button>

              <button
                onClick={startRecording}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-5 py-3 text-white hover:bg-red-700"
              >
                <Circle size={17} />
                Record Again
              </button>
            </>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          Recording is stored locally in your browser until downloaded.
        </p>
      </div>
    </div>
  )
}

export default MeetingRecording
