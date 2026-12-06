
  import { Bot, Send, X } from 'lucide-react'
  import { useState } from 'react'

  const MeetingAssistant = ({ meetingId, onClose }) => {
    const [prompt, setPrompt] = useState('')
    const [history, setHistory] = useState([])

    const sendPrompt = () => {
      const value = prompt.trim()
      if (!value) return

      setHistory(previous => [
        ...previous,
        { id: Date.now(), text: value, role: 'user' }
      ])
      setPrompt('')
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
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-lg">
            <X size={20} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="max-w-2xl mx-auto text-center py-8">
            <Bot size={42} className="mx-auto text-blue-400 mb-3" />
            <h3 className="text-xl font-semibold">How can I help with this meeting?</h3>
            <p className="text-sm text-gray-400 mt-2">
              Ask questions, prepare agendas, or organize meeting tasks.
            </p>
          </div>

          {history.map(item => (
            <div key={item.id} className="max-w-3xl mx-auto bg-[#1b202b] rounded-xl p-4">
              <p className="text-xs text-blue-400 mb-2">You</p>
              <p className="text-sm whitespace-pre-wrap">{item.text}</p>
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-white/10">
          <div className="max-w-3xl mx-auto flex gap-2">
            <input
              value={prompt}
              onChange={event => setPrompt(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') sendPrompt()
              }}
              placeholder="Ask your meeting assistant..."
              className="flex-1 bg-[#1b202b] border border-white/10 rounded-xl px-4 py-3 text-sm outline-none focus:border-blue-500"
            />
            <button
              onClick={sendPrompt}
              className="bg-blue-600 hover:bg-blue-700 px-4 rounded-xl"
            >
              <Send size={19} />
            </button>
          </div>
        </div>
      </div>
    )
  }

  export default MeetingAssistant
