
import { MessageSquareIcon } from 'lucide-react'

const SessionChatTab = ({ messages = [] }) => {
  if (messages.length === 0) {
    return (
      <div className='h-full flex flex-col items-center justify-center text-slate-400 text-sm py-12'>
        <MessageSquareIcon className='w-8 h-8 text-slate-300' />
        <p>No chat messages were recorded in this meeting session.</p>
      </div>
    )
  }

  return (
    <div className='space-y-3'>
      {messages.map((msg, idx) => {
        const senderName = msg.senderName || msg.sender_name
        const messageTime = msg.timestamp

        return (
          <div
            key={msg.id || idx}
            className='bg-slate-50 p-3.5 rounded-2xl border border-slate-100'
          >
            <div className='flex items-center justify-between mb-1'>
              <span className='text-xs font-semibold text-slate-800'>
                {senderName || 'Unknown'}
              </span>

              <span className='text-[10px] text-slate-400'>
                {messageTime
                  ? new Date(messageTime).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit'
                    })
                  : ''}
              </span>
            </div>

            <p className='text-sm text-slate-700 font-normal leading-relaxed'>
              {msg.text}
            </p>
          </div>
        )
      })}
    </div>
  )
}

export default SessionChatTab
