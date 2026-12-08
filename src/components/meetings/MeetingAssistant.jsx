
import { useAuth } from '@clerk/react'
import { Bot, Loader2, Send, User, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'

const MeetingAssistant = ({ meetingId, onClose, messages = [], transcript = '' }) => {
  const { getToken } = useAuth()

  const [prompt, setPrompt] = useState('')
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)

  const messagesEndRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [history, loading])

  const sendPrompt = async () => {
    const value = prompt.trim()

    if (!value || loading) return

    const userMessage = {
      id: Date.now(),
      text: value,
      role: 'user'
    }

    setHistory(previous => [...previous, userMessage])
    setPrompt('')
    setLoading(true)

    try {
      const token = await getToken()

      const meetingMessages = Array.isArray(messages)
        ? messages.map(item => ({
            sender: item.senderName || item.sender_name || 'Participant',
            text: item.text || item.message || item.content || ''
          })).filter(item => item.text.trim())
        : []

      const response = await fetch(
        `${API_BASE_URL}/meetings/${meetingId}/assistant`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            prompt: value,
            meetingContent: [
              transcript ? `TRANSCRIPT:\n${transcript}` : '',
              meetingMessages.length
                ? `CHAT MESSAGES:\n${meetingMessages.map(item => `${item.sender}: ${item.text}`).join('\n')}`
                : ''
            ].filter(Boolean).join('\n\n'),
            conversationHistory: history.map(item => ({
              role: item.role,
              text: item.text
            }))
          })
        }
      )

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(errorText || 'Assistant request failed')
      }

      const data = await response.json()

      const answer = data.answer || data.response || data.message

      if (!answer) {
        throw new Error('Assistant returned an empty response')
      }

      setHistory(previous => [
        ...previous,
        {
          id: Date.now() + 1,
          text: answer,
          role: 'assistant'
        }
      ])
    } catch (error) {
      console.error('Meeting Assistant error:', error)

      setHistory(previous => [
        ...previous,
        {
          id: Date.now() + 1,
          text: error.message || 'Unable to get a response. Please try again.',
          role: 'error'
        }
      ])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="h-full w-full bg-[#101318] text-white flex flex-col">
      <header className="h-16 shrink-0 px-5 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-3">
          <Bot className="text-blue-400" size={24} />
          <div>
            <h2 className="font-semibold">Meeting Assistant</h2>
            <p className="text-xs text-gray-400">Meeting {meetingId}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-2 hover:bg-white/10 rounded-lg"
          aria-label="Close assistant"
        >
          <X size={20} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {history.length === 0 && (
          <div className="max-w-2xl mx-auto text-center py-8">
            <Bot size={42} className="mx-auto text-blue-400 mb-3" />
            <h3 className="text-xl font-semibold">
              How can I help with this meeting?
            </h3>
            <p className="text-sm text-gray-400 mt-2">
              Ask questions, prepare agendas, or organize meeting tasks.
            </p>
          </div>
        )}

        {history.map(item => (
          <div
            key={item.id}
            className={`max-w-3xl mx-auto rounded-xl p-4 ${
              item.role === 'user'
                ? 'bg-blue-600/20 border border-blue-500/20'
                : item.role === 'error'
                  ? 'bg-red-500/10 border border-red-500/20'
                  : 'bg-[#1b202b]'
            }`}
          >
            <div className="flex items-center gap-2 mb-2">
              {item.role === 'user' ? (
                <User size={15} className="text-blue-400" />
              ) : (
                <Bot size={16} className="text-blue-400" />
              )}

              <p className={`text-xs ${
                item.role === 'error' ? 'text-red-400' : 'text-blue-400'
              }`}>
                {item.role === 'user'
                  ? 'You'
                  : item.role === 'error'
                    ? 'Error'
                    : 'Meeting Assistant'}
              </p>
            </div>

            <p className="text-sm whitespace-pre-wrap leading-6">
              {item.text}
            </p>
          </div>
        ))}

        {loading && (
          <div className="max-w-3xl mx-auto bg-[#1b202b] rounded-xl p-4 flex items-center gap-3">
            <Loader2 size={18} className="animate-spin text-blue-400" />
            <p className="text-sm text-gray-400">
              Assistant is thinking...
            </p>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 border-t border-white/10">
        <div className="max-w-3xl mx-auto flex gap-2">
          <input
            value={prompt}
            onChange={event => setPrompt(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                sendPrompt()
              }
            }}
            disabled={loading}
            placeholder="Ask your meeting assistant..."
            className="flex-1 bg-[#1b202b] border border-white/10 rounded-xl px-4 py-3 text-sm outline-none focus:border-blue-500 disabled:opacity-50"
          />

          <button
            type="button"
            onClick={sendPrompt}
            disabled={!prompt.trim() || loading}
            className="bg-blue-600 hover:bg-blue-700 px-4 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Send message"
          >
            {loading ? (
              <Loader2 size={19} className="animate-spin" />
            ) : (
              <Send size={19} />
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default MeetingAssistant
