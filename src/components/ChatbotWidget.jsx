
import { useAuth } from '@clerk/react'
import {
    Bot,
    MessageCircle,
    Minus,
    Send,
    Sparkles,
    Trash2,
    User,
    X
} from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'

const ChatbotWidget = () => {
  const { getToken } = useAuth()

  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Hello! I am ConnectMeet AI. How can I help you today?'
    }
  ])

  const handleSend = async (e) => {
    e?.preventDefault()

    const message = input.trim()

    if (!message || isLoading) return

    const userMessage = {
      role: 'user',
      content: message
    }

    const previousHistory = messages.map((item) => ({
      role: item.role,
      content: item.content
    }))

    setMessages((prev) => [...prev, userMessage])
    setInput('')
    setIsLoading(true)

    try {
      const token = await getToken()

      if (!token) {
        throw new Error('Authentication token not available. Please sign in again.')
      }

      const response = await fetch(`${API_URL}/chatbot`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          message,
          history: previousHistory
        })
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Unable to get chatbot response.')
      }

      if (!data.reply) {
        throw new Error('The chatbot returned an empty response.')
      }

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply
        }
      ])
    } catch (error) {
      console.error('Chatbot error:', error)

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: 'Sorry, I could not process your message. Please try again.'
        }
      ])

      toast.error(error.message || 'Chatbot request failed.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleNewChat = () => {
    if (isLoading) return

    setMessages([
      {
        role: 'assistant',
        content: 'Hello! I am ConnectMeet AI. How can I help you today?'
      }
    ])

    setInput('')
  }

  return (
    <>
      {/* Floating chatbot button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-[100] flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl transition hover:scale-105 hover:bg-blue-700"
          aria-label="Open ConnectMeet AI chatbot"
        >
          <MessageCircle size={25} />
          <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-green-500 ring-2 ring-white" />
        </button>
      )}

      {/* Chatbot window */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-[100] flex h-[min(600px,calc(100dvh-48px))] w-[min(380px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">

          {/* Header */}
          <div className="flex items-center justify-between bg-blue-600 px-4 py-4 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
                <Bot size={23} />
              </div>

              <div>
                <h3 className="font-semibold">ConnectMeet AI</h3>
                <p className="flex items-center gap-1 text-xs text-blue-100">
                  <span className="h-2 w-2 rounded-full bg-green-400" />
                  AI Assistant
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleNewChat}
                disabled={isLoading}
                title="New chat"
                className="rounded-lg p-2 transition hover:bg-white/15 disabled:opacity-50"
              >
                <Trash2 size={17} />
              </button>

              <button
                onClick={() => setIsOpen(false)}
                title="Minimize chatbot"
                className="rounded-lg p-2 transition hover:bg-white/15"
              >
                <Minus size={19} />
              </button>

              <button
                onClick={() => setIsOpen(false)}
                title="Close chatbot"
                className="rounded-lg p-2 transition hover:bg-white/15"
              >
                <X size={19} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50 p-4">

            {messages.map((item, index) => (
              <div
                key={index}
                className={`flex gap-2 ${
                  item.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {item.role === 'assistant' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                    <Bot size={17} />
                  </div>
                )}

                <div
                  className={`max-w-[82%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-3 text-sm leading-relaxed ${
                    item.role === 'user'
                      ? 'rounded-br-sm bg-blue-600 text-white'
                      : 'rounded-bl-sm border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {item.content}
                </div>

                {item.role === 'user' && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                    <User size={17} />
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                  <Sparkles size={17} />
                </div>

                <div className="rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
                  Thinking...
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask me anything..."
              maxLength={4000}
              disabled={isLoading}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="Send message"
            >
              <Send size={18} />
            </button>
          </form>

          <div className="bg-white pb-2 text-center text-[10px] text-slate-400">
            Powered by ConnectMeet AI
          </div>
        </div>
      )}
    </>
  )
}

export default ChatbotWidget
