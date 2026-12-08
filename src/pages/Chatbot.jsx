
import { useAuth } from '@clerk/react'
import {
  Bot,
  FileText,
  Lightbulb,
  MessageCircle,
  Plus,
  Send,
  Sparkles,
  Trash2,
  User,
  Video
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'

const suggestions = [
  {
    icon: Video,
    title: 'Meeting assistance',
    description: 'How can I make my meetings more productive?'
  },
  {
    icon: FileText,
    title: 'Meeting summary',
    description: 'How do I create a meeting summary?'
  },
  {
    icon: Lightbulb,
    title: 'Productivity tips',
    description: 'Give me tips for better online meetings.'
  },
  {
    icon: MessageCircle,
    title: 'ConnectMeet help',
    description: 'What features are available in ConnectMeet?'
  }
]

const Chatbot = () => {
  const { getToken } = useAuth()

  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)

  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth'
    })
  }, [messages, isTyping])

  const handleSend = async (e, selectedMessage) => {
    e?.preventDefault()

    const cleanMessage = (selectedMessage ?? input).trim()

    if (!cleanMessage || isTyping) return

    const previousHistory = messages.map((item) => ({
      role: item.role,
      content: item.content
    }))

    const userMessage = {
      id: Date.now(),
      role: 'user',
      content: cleanMessage
    }

    setMessages((prev) => [...prev, userMessage])
    setInput('')
    setIsTyping(true)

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
          message: cleanMessage,
          history: previousHistory
        })
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(
          data.error ||
          data.message ||
          `Chatbot request failed (${response.status}).`
        )
      }

      if (!data.reply || !data.reply.trim()) {
        throw new Error('Gemini returned an empty response.')
      }

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: data.reply
        }
      ])

    } catch (error) {
      console.error('ConnectMeet chatbot error:', error)

      toast.error(error.message || 'Unable to connect to Gemini.')

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: 'Sorry, I could not get a response. Please check your connection and try again.'
        }
      ])
    } finally {
      setIsTyping(false)
    }
  }

  const handleNewChat = () => {
    if (isTyping) return

    setMessages([])
    setInput('')
    inputRef.current?.focus()
  }

  const handleSuggestion = (text) => {
    handleSend(null, text)
  }

  return (
    <div className='flex-1 w-full max-w-7xl mx-auto p-4 md:p-8'>

      <div className='bg-white/80 backdrop-blur-xl border border-slate-200 rounded-3xl shadow-sm min-h-[calc(100vh-150px)] flex flex-col overflow-hidden'>

        {/* Header */}
        <div className='flex items-center justify-between p-5 md:p-6 border-b border-slate-100'>

          <div className='flex items-center gap-3'>

            <div className='w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary'>
              <Bot size={27} />
            </div>

            <div>
              <h1 className='text-lg md:text-xl font-semibold text-slate-900'>
                ConnectMeet AI
              </h1>

              <div className='flex items-center gap-1.5 text-xs text-slate-500 mt-1'>
                <span className='w-2 h-2 bg-green-500 rounded-full' />
                AI Assistant
              </div>
            </div>

          </div>

          <button
            onClick={handleNewChat}
            disabled={isTyping}
            className='flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white hover:bg-primary-hover transition-all text-sm font-medium disabled:opacity-50'
          >
            <Plus size={17} />
            <span className='hidden sm:inline'>New Chat</span>
          </button>

        </div>

        {/* Chat Messages */}
        <div className='flex-1 overflow-y-auto p-4 md:p-8'>

          {messages.length === 0 ? (

            <div className='max-w-3xl mx-auto min-h-[500px] flex flex-col justify-center'>

              <div className='text-center mb-10'>

                <div className='w-20 h-20 mx-auto rounded-3xl bg-primary/10 flex items-center justify-center text-primary mb-6'>
                  <Sparkles size={38} />
                </div>

                <h2 className='text-2xl md:text-3xl font-semibold text-slate-900'>
                  How can I help you today?
                </h2>

                <p className='text-slate-500 mt-3 text-sm md:text-base'>
                  Your intelligent assistant for meetings and collaboration.
                </p>

              </div>

              <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>

                {suggestions.map((item, index) => {
                  const Icon = item.icon

                  return (
                    <button
                      key={index}
                      onClick={() => handleSuggestion(item.description)}
                      disabled={isTyping}
                      className='text-left p-5 rounded-2xl border border-slate-200 hover:border-primary/50 hover:bg-primary/5 transition-all group disabled:opacity-50'
                    >

                      <div className='flex items-center gap-3 mb-3'>
                        <div className='w-10 h-10 rounded-xl bg-slate-100 group-hover:bg-primary/10 flex items-center justify-center text-slate-600 group-hover:text-primary transition-all'>
                          <Icon size={20} />
                        </div>

                        <h3 className='font-semibold text-slate-800 text-sm'>
                          {item.title}
                        </h3>
                      </div>

                      <p className='text-xs text-slate-500 leading-relaxed'>
                        {item.description}
                      </p>

                    </button>
                  )
                })}

              </div>

            </div>

          ) : (

            <div className='max-w-3xl mx-auto space-y-7'>

              {messages.map((message) => (

                <div
                  key={message.id}
                  className={`flex gap-3 ${
                    message.role === 'user'
                      ? 'flex-row-reverse'
                      : 'flex-row'
                  }`}
                >

                  <div className={`w-9 h-9 shrink-0 rounded-xl flex items-center justify-center ${
                    message.role === 'user'
                      ? 'bg-slate-900 text-white'
                      : 'bg-primary/10 text-primary'
                  }`}>
                    {message.role === 'user'
                      ? <User size={19} />
                      : <Bot size={19} />
                    }
                  </div>

                  <div className={`max-w-[85%] px-4 py-3.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                    message.role === 'user'
                      ? 'bg-primary text-white rounded-tr-sm'
                      : 'bg-slate-100 text-slate-800 rounded-tl-sm'
                  }`}>
                    {message.content}
                  </div>

                </div>

              ))}

              {isTyping && (
                <div className='flex items-center gap-3'>

                  <div className='w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center'>
                    <Bot size={19} />
                  </div>

                  <div className='bg-slate-100 rounded-2xl px-5 py-4 flex gap-1.5'>
                    <span className='w-2 h-2 rounded-full bg-slate-400 animate-bounce' />
                    <span className='w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:150ms]' />
                    <span className='w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:300ms]' />
                  </div>

                </div>
              )}

              <div ref={messagesEndRef} />

            </div>

          )}

        </div>

        {/* Input Area */}
        <div className='p-4 md:p-6 border-t border-slate-100 bg-white/70'>

          <form
            onSubmit={handleSend}
            className='max-w-3xl mx-auto'
          >

            <div className='flex items-center gap-3 p-2 border border-slate-200 rounded-2xl bg-white shadow-sm focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/10 transition-all'>

              <input
                ref={inputRef}
                type='text'
                placeholder='Ask anything about ConnectMeet...'
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isTyping}
                maxLength={4000}
                className='flex-1 min-w-0 px-3 py-3 text-sm text-slate-800 outline-none bg-transparent placeholder:text-slate-400'
              />

              <button
                type='submit'
                disabled={!input.trim() || isTyping}
                className='w-11 h-11 shrink-0 rounded-xl bg-primary text-white flex items-center justify-center hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed transition-all'
                aria-label='Send message'
              >
                <Send size={19} />
              </button>

            </div>

            <div className='flex items-center justify-between mt-3 px-1'>

              <p className='text-[11px] text-slate-400'>
                ConnectMeet AI Assistant
              </p>

              {messages.length > 0 && (
                <button
                  type='button'
                  onClick={handleNewChat}
                  disabled={isTyping}
                  className='flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-500 transition-colors disabled:opacity-50'
                >
                  <Trash2 size={13} />
                  Clear chat
                </button>
              )}

            </div>

          </form>

        </div>

      </div>

    </div>
  )
}

export default Chatbot
