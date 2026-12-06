
import {
  Copy, Download,
  Mic, MicOff,
  Radio,
  Trash2,
  X
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'

const LiveTranscription = ({ onClose }) => {
  const [isListening, setIsListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interimText, setInterimText] = useState('')
  const [supported, setSupported] = useState(true)
  const [language, setLanguage] = useState('en-IN')

  const recognitionRef = useRef(null)
  const shouldListenRef = useRef(false)

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition

    if (!SpeechRecognition) {
      setSupported(false)
      return
    }

    const recognition = new SpeechRecognition()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = language

    recognition.onresult = (event) => {
      let finalText = ''
      let temporaryText = ''

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const text = event.results[i][0].transcript

        if (event.results[i].isFinal) {
          finalText += text + ' '
        } else {
          temporaryText += text
        }
      }

      if (finalText) {
        setTranscript(prev => prev + finalText)
      }

      setInterimText(temporaryText)
    }

    recognition.onerror = (event) => {
      shouldListenRef.current = false
      setIsListening(false)

      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        toast.error('Allow microphone permission in your browser settings')
      } else if (event.error === 'no-speech') {
        toast.error('No speech detected. Please speak again.')
      } else if (event.error !== 'aborted') {
        toast.error(`Speech recognition error: ${event.error}`)
      }
    }

    recognition.onend = () => {
      if (shouldListenRef.current) {
        try {
          recognition.start()
        } catch {
          shouldListenRef.current = false
          setIsListening(false)
        }
      } else {
        setIsListening(false)
        setInterimText('')
      }
    }

    recognitionRef.current = recognition

    return () => {
      shouldListenRef.current = false
      recognition.onend = null
      recognition.stop()
      recognitionRef.current = null
    }
  }, [language])

  const startListening = () => {
    if (!recognitionRef.current || isListening) return

    try {
      shouldListenRef.current = true
      recognitionRef.current.start()
      setIsListening(true)
    } catch {
      shouldListenRef.current = false
      toast.error('Unable to start microphone. Try again.')
    }
  }

  const stopListening = () => {
    shouldListenRef.current = false
    recognitionRef.current?.stop()
    setIsListening(false)
    setInterimText('')
  }

  const clearTranscript = () => {
    setTranscript('')
    setInterimText('')
    toast.success('Transcript cleared')
  }

  const copyTranscript = async () => {
    const text = `${transcript}${interimText}`.trim()

    if (!text) {
      toast.error('No transcript available')
      return
    }

    try {
      await navigator.clipboard.writeText(text)
      toast.success('Transcript copied')
    } catch {
      toast.error('Unable to copy transcript')
    }
  }

  const downloadTranscript = () => {
    const text = `${transcript}${interimText}`.trim()

    if (!text) {
      toast.error('No transcript available')
      return
    }

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'ConnectMeet-Transcript.txt'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)

    toast.success('Transcript downloaded')
  }

  const closeTranscription = () => {
    shouldListenRef.current = false
    recognitionRef.current?.stop()
    setIsListening(false)
    onClose?.()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-2xl h-[80vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-red-500/20 p-3 rounded-xl">
              <Radio size={23} className="text-red-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Live Transcription</h2>
              <p className="text-xs text-slate-300">Convert speech into text</p>
            </div>
          </div>
          <button onClick={closeTranscription} className="p-2 hover:bg-slate-700 rounded-lg">
            <X size={22} />
          </button>
        </div>

        <div className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className={`size-2 rounded-full ${isListening ? 'bg-red-500 animate-pulse' : 'bg-slate-400'}`} />
            <span className="text-sm font-medium text-slate-700">
              {isListening ? 'Listening...' : 'Microphone stopped'}
            </span>
          </div>

          <select
            value={language}
            onChange={event => setLanguage(event.target.value)}
            disabled={isListening}
            className="text-sm border rounded-lg px-3 py-2 text-slate-700 outline-none"
          >
            <option value="en-IN">English (India)</option>
            <option value="mr-IN">Marathi</option>
            <option value="hi-IN">Hindi</option>
            <option value="en-US">English (US)</option>
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {!supported ? (
            <div className="text-center mt-16">
              <MicOff size={40} className="mx-auto text-red-500 mb-3" />
              <h3 className="font-semibold text-slate-800">Browser not supported</h3>
              <p className="text-sm text-slate-500 mt-2">
                Try Google Chrome or Microsoft Edge.
              </p>
            </div>
          ) : (
            <>
              <h3 className="text-sm font-semibold text-slate-700 mb-4">
                Meeting Transcript
              </h3>
              <p className="text-slate-700 leading-8 whitespace-pre-wrap break-words">
                {transcript}
                <span className="text-indigo-500">{interimText}</span>
              </p>

              {!transcript && !interimText && (
                <div className="text-center mt-16">
                  <Mic size={40} className="mx-auto text-slate-300 mb-3" />
                  <p className="text-slate-400 text-sm">
                    Click Start Recording to begin transcription.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        <div className="border-t p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <button onClick={clearTranscript} className="p-2 border rounded-lg text-slate-600 hover:bg-slate-100" title="Clear transcript">
              <Trash2 size={19} />
            </button>
            <button onClick={copyTranscript} className="p-2 border rounded-lg text-slate-600 hover:bg-slate-100" title="Copy transcript">
              <Copy size={19} />
            </button>
            <button onClick={downloadTranscript} className="p-2 border rounded-lg text-slate-600 hover:bg-slate-100" title="Download transcript">
              <Download size={19} />
            </button>
          </div>

          {supported && (
            <button
              onClick={isListening ? stopListening : startListening}
              className={`flex items-center gap-2 px-5 py-3 rounded-xl text-white font-medium ${
                isListening ? 'bg-red-600 hover:bg-red-700' : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {isListening ? <MicOff size={18} /> : <Mic size={18} />}
              {isListening ? 'Stop Recording' : 'Start Recording'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default LiveTranscription
