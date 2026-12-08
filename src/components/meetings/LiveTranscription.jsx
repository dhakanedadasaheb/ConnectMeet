
import { useAuth, useUser } from '@clerk/react'
import {
  Copy,
  Download,
  Languages,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  X
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useParams } from 'react-router-dom'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'

const speechLanguages = [
  { label: 'English (India)', value: 'en-IN' },
  { label: 'English (US)', value: 'en-US' },
  { label: 'Hindi', value: 'hi-IN' },
  { label: 'Marathi', value: 'mr-IN' }
]

const targetLanguages = [
  'English', 'Hindi', 'Marathi', 'Gujarati', 'Tamil',
  'Telugu', 'Kannada', 'Bengali', 'Punjabi', 'Urdu',
  'French', 'German', 'Spanish', 'Japanese', 'Chinese', 'Arabic'
]

const LiveTranscription = ({ onClose }) => {
  const { meetingId } = useParams()
  const { getToken } = useAuth()
  const { user } = useUser()

  const recognitionRef = useRef(null)
  const listeningRef = useRef(false)

  const [supported, setSupported] = useState(true)
  const [isListening, setIsListening] = useState(false)
  const [transcript, setTranscript] = useState([])
  const [interimText, setInterimText] = useState('')
  const [speechLanguage, setSpeechLanguage] = useState('en-IN')
  const [typedText, setTypedText] = useState('')
  const [targetLanguage, setTargetLanguage] = useState('Hindi')
  const [translatedText, setTranslatedText] = useState('')
  const [translating, setTranslating] = useState(false)
  const [loading, setLoading] = useState(true)

  const userName =
    user?.fullName || user?.username || user?.firstName || 'Participant'

  const getHeaders = useCallback(async () => {
    const token = await getToken()

    if (!token) {
      throw new Error('Authentication token not available')
    }

    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  }, [getToken])

  const loadTranscript = useCallback(async () => {
    if (!meetingId) return

    try {
      const headers = await getHeaders()
      const response = await fetch(
        `${API_URL}/meetings/${encodeURIComponent(meetingId)}/transcription`,
        { headers }
      )

      if (!response.ok) {
        throw new Error('Unable to load meeting transcript')
      }

      const data = await response.json()
      setTranscript(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Load transcript error:', error)
    } finally {
      setLoading(false)
    }
  }, [meetingId, getHeaders])

  const saveTranscript = useCallback(async (text, language) => {
    if (!text?.trim()) return

    try {
      const headers = await getHeaders()
      const response = await fetch(
        `${API_URL}/meetings/${encodeURIComponent(meetingId)}/transcription`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            speakerName: userName,
            transcriptText: text.trim(),
            languageCode: language
          })
        }
      )

      if (!response.ok) {
        throw new Error('Unable to save transcript')
      }

      const savedEntry = await response.json()

      setTranscript(previous => {
        if (previous.some(item => item.id === savedEntry.id)) {
          return previous
        }
        return [...previous, savedEntry]
      })
    } catch (error) {
      console.error('Save transcript error:', error)
      toast.error(error.message || 'Unable to save transcript')
    }
  }, [meetingId, getHeaders, userName])

  useEffect(() => {
    loadTranscript()
  }, [loadTranscript])

  useEffect(() => {
    if (!meetingId) return

    const interval = setInterval(loadTranscript, 3000)
    return () => clearInterval(interval)
  }, [meetingId, loadTranscript])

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
    recognition.maxAlternatives = 1
    recognition.lang = speechLanguage

    recognition.onresult = event => {
      let temporaryText = ''

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const recognizedText = result[0]?.transcript?.trim()

        if (!recognizedText) continue

        if (result.isFinal) {
          saveTranscript(recognizedText, speechLanguage)
        } else {
          temporaryText += recognizedText + ' '
        }
      }

      setInterimText(temporaryText.trim())
    }

    recognition.onerror = event => {
      console.error('Speech recognition error:', event.error)

      if (
        event.error === 'not-allowed' ||
        event.error === 'service-not-allowed'
      ) {
        listeningRef.current = false
        setIsListening(false)
        toast.error('Please allow microphone permission')
      } else if (event.error === 'network') {
        toast.error('Speech recognition network error')
      }
    }

    recognition.onend = () => {
      if (listeningRef.current) {
        try {
          recognition.start()
        } catch (error) {
          console.error('Recognition restart error:', error)
        }
      } else {
        setIsListening(false)
        setInterimText('')
      }
    }

    recognitionRef.current = recognition

    return () => {
      listeningRef.current = false
      recognition.onend = null
      recognition.stop()
      recognitionRef.current = null
    }
  }, [speechLanguage, saveTranscript])

  const startListening = () => {
    if (!supported || !recognitionRef.current) {
      toast.error('Speech recognition is not supported. Try Google Chrome.')
      return
    }

    try {
      listeningRef.current = true
      recognitionRef.current.start()
      setIsListening(true)
      toast.success('Transcription started')
    } catch (error) {
      listeningRef.current = false
      setIsListening(false)
      console.error('Start transcription error:', error)
      toast.error('Unable to start microphone transcription')
    }
  }

  const stopListening = () => {
    listeningRef.current = false
    recognitionRef.current?.stop()
    setIsListening(false)
    setInterimText('')
  }

  const translateText = async () => {
    if (!typedText.trim()) {
      toast.error('Please enter text to translate')
      return
    }

    setTranslating(true)
    setTranslatedText('')

    try {
      const headers = await getHeaders()
      const response = await fetch(
        `${API_URL}/meetings/${encodeURIComponent(meetingId)}/transcription/translate`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            text: typedText.trim(),
            targetLanguage
          })
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.message || 'Translation failed')
      }

      setTranslatedText(data.translatedText || '')
    } catch (error) {
      console.error('Translation error:', error)
      toast.error(error.message || 'Unable to translate text')
    } finally {
      setTranslating(false)
    }
  }

  const getTranscriptText = () => {
    return transcript.map(item => {
      const time = item.createdAt
        ? new Date(item.createdAt).toLocaleTimeString()
        : ''

      return `[${time}] ${item.speakerName}: ${item.transcriptText}`
    }).join('\n')
  }

  const copyTranscript = async () => {
    try {
      await navigator.clipboard.writeText(getTranscriptText())
      toast.success('Transcript copied')
    } catch {
      toast.error('Unable to copy transcript')
    }
  }

  const downloadTranscript = () => {
    const content = getTranscriptText()

    if (!content.trim()) {
      toast.error('No transcript available')
      return
    }

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = `ConnectMeet-Transcript-${meetingId}.txt`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)

    toast.success('Transcript downloaded')
  }

  const refreshTranscript = () => {
    setLoading(true)
    loadTranscript()
  }

  const closeTranscription = () => {
    stopListening()
    onClose?.()
  }

  const inputClass =
    'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 caret-indigo-600 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

  const selectClass =
    'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100'

  const buttonClass =
    'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50'

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 p-2 backdrop-blur-sm sm:p-5">

      <div className="flex max-h-[96vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-2xl sm:max-h-[92vh]">

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between bg-gradient-to-r from-indigo-700 via-indigo-600 to-purple-700 px-4 py-4 text-white sm:px-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white/15 p-2.5">
              <Radio size={23} />
            </div>

            <div>
              <h2 className="text-lg font-bold sm:text-xl">
                Live Transcription
              </h2>
              <p className="mt-0.5 text-xs text-indigo-100">
                Real-time shared meeting transcript
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeTranscription}
            aria-label="Close transcription"
            className="rounded-xl p-2 transition hover:bg-white/20"
          >
            <X size={23} />
          </button>
        </div>

        {/* Main Content */}
        <div className="flex-1 space-y-5 overflow-y-auto bg-slate-50 p-3 sm:p-5">

          {/* Speech to Text */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 sm:text-lg">
                  Speech to Text
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Convert your microphone speech into text
                </p>
              </div>

              <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
                isListening
                  ? 'bg-red-50 text-red-700'
                  : 'bg-slate-100 text-slate-600'
              }`}>
                <span className={`h-2 w-2 rounded-full ${
                  isListening ? 'animate-pulse bg-red-500' : 'bg-slate-400'
                }`} />
                {isListening ? 'Listening' : 'Stopped'}
              </span>
            </div>

            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Select speech language
            </label>

            <select
              value={speechLanguage}
              onChange={event => {
                stopListening()
                setSpeechLanguage(event.target.value)
              }}
              disabled={isListening}
              className={`${selectClass} mb-4`}
            >
              {speechLanguages.map(language => (
                <option key={language.value} value={language.value}>
                  {language.label}
                </option>
              ))}
            </select>

            {!supported && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                Speech recognition is not supported in this browser. Please use Google Chrome.
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {!isListening ? (
                <button
                  type="button"
                  onClick={startListening}
                  disabled={!supported}
                  className={`${buttonClass} bg-indigo-600 text-white shadow-sm hover:bg-indigo-700`}
                >
                  <Mic size={17} />
                  Start Transcription
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopListening}
                  className={`${buttonClass} bg-red-600 text-white shadow-sm hover:bg-red-700`}
                >
                  <MicOff size={17} />
                  Stop Transcription
                </button>
              )}
            </div>

            {interimText && (
              <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-indigo-600">
                  Recognizing speech
                </p>
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-indigo-950">
                  {interimText}
                </p>
              </div>
            )}
          </section>

          {/* Meeting Transcript */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-bold text-slate-900 sm:text-lg">
                  Meeting Transcript
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Saved speech from meeting participants
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={copyTranscript}
                  disabled={transcript.length === 0}
                  className={`${buttonClass} border border-slate-300 bg-white text-slate-700 hover:bg-slate-100`}
                >
                  <Copy size={15} />
                  Copy
                </button>

                <button
                  type="button"
                  onClick={downloadTranscript}
                  disabled={transcript.length === 0}
                  className={`${buttonClass} border border-slate-300 bg-white text-slate-700 hover:bg-slate-100`}
                >
                  <Download size={15} />
                  Download
                </button>

                <button
                  type="button"
                  onClick={refreshTranscript}
                  className={`${buttonClass} border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100`}
                >
                  <RefreshCw size={15} />
                  Refresh
                </button>
              </div>
            </div>

            <div className="max-h-72 min-h-40 space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
              {loading ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Loading transcript...
                </p>
              ) : transcript.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="mb-3 rounded-full bg-indigo-100 p-4 text-indigo-600">
                    <Mic size={25} />
                  </div>
                  <p className="text-sm font-semibold text-slate-700">
                    No transcript available
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Start transcription to add speech to this meeting.
                  </p>
                </div>
              ) : (
                transcript.map(item => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-indigo-700">
                        {item.speakerName}
                      </span>

                      <span className="text-xs font-medium text-slate-400">
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleTimeString()
                          : ''}
                      </span>
                    </div>

                    <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-800">
                      {item.transcriptText}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Text Translation */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-start gap-3">
              <div className="rounded-xl bg-purple-100 p-2.5 text-purple-700">
                <Languages size={22} />
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-900 sm:text-lg">
                  Text Translation
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Type in one language and translate into another
                </p>
              </div>
            </div>

            <label className="mb-2 block text-sm font-semibold text-slate-700">
              Enter your text
            </label>

            <textarea
              value={typedText}
              onChange={event => setTypedText(event.target.value)}
              rows={5}
              placeholder="Type your text here..."
              spellCheck="true"
              className={`${inputClass} min-h-32 resize-y leading-6`}
            />

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Translate into
                </label>

                <select
                  value={targetLanguage}
                  onChange={event => setTargetLanguage(event.target.value)}
                  className={selectClass}
                >
                  {targetLanguages.map(language => (
                    <option key={language} value={language}>
                      {language}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={translateText}
                  disabled={translating || !typedText.trim()}
                  className={`${buttonClass} w-full bg-indigo-600 py-3 text-white shadow-sm hover:bg-indigo-700 sm:w-auto`}
                >
                  <Languages size={17} />
                  {translating ? 'Translating...' : 'Translate Text'}
                </button>
              </div>
            </div>

            {translatedText && (
              <div className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-green-700">
                      Translation Result
                    </p>
                    <p className="mt-1 text-xs text-green-700">
                      Translated into {targetLanguage}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(translatedText)
                        toast.success('Translation copied')
                      } catch {
                        toast.error('Unable to copy translation')
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border border-green-300 bg-white px-3 py-2 text-xs font-semibold text-green-800 hover:bg-green-100"
                  >
                    <Copy size={14} />
                    Copy Translation
                  </button>
                </div>

                <p className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-900">
                  {translatedText}
                </p>
              </div>
            )}
          </section>

          <div className="rounded-xl border border-blue-200 bg-blue-50 p-3">
            <p className="text-xs leading-6 text-blue-900">
              <strong>Note:</strong> Each participant must start transcription
              on their own device and allow microphone access. Recognized final
              speech is saved to the shared meeting transcript.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 justify-end border-t border-slate-200 bg-white p-3 sm:px-5">
          <button
            type="button"
            onClick={closeTranscription}
            className={`${buttonClass} border border-slate-300 bg-white text-slate-700 hover:bg-slate-100`}
          >
            <X size={16} />
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

export default LiveTranscription
