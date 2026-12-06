
import { FileText, Save, Wifi, X } from 'lucide-react'
import { useEffect, useState } from 'react'

const MeetingNotes = ({
  meetingId,
  onClose,
  onDismissLocal,
  sharedNotes = '',
  onUpdateNotes,
  onUpdateSharedNotes,
  isHost = false
}) => {
  const [notes, setNotes] = useState(
    typeof sharedNotes === 'string' ? sharedNotes : ''
  )
  const [lastSaved, setLastSaved] = useState(null)

  const updateNotes = onUpdateSharedNotes || onUpdateNotes

  useEffect(() => {
    if (typeof sharedNotes === 'string') {
      setNotes(sharedNotes)
    }
  }, [sharedNotes])

  const handleChange = value => {
    setNotes(value)
    updateNotes?.(value)
    setLastSaved(new Date())
  }

  const handleCloseAction = () => {
    if (isHost) {
      onClose?.()
    } else {
      onDismissLocal?.()
    }
  }

  const downloadNotes = () => {
    const blob = new Blob([notes], {
      type: 'text/plain;charset=utf-8'
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = `meeting-notes-${meetingId || 'meeting'}.txt`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1e1f22] text-[#e8eaed] shadow-2xl">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 bg-[#17181b] px-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8ab4f8]/15 text-[#8ab4f8]">
            <FileText size={18} />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-medium tracking-tight text-[#e8eaed] sm:text-base">
              Shared Meeting Notes
            </h2>
            <p className="truncate text-[11px] text-[#9aa0a6]">
              Meeting: {meetingId || 'Active session'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCloseAction}
          className="flex items-center gap-1.5 rounded-xl bg-[#282a2c] px-3 py-1.5 text-xs font-medium text-[#e8eaed] transition-colors hover:bg-[#36393c]"
          title={isHost ? 'Close notes for everyone' : 'Hide notes on your screen'}
          aria-label="Close notes"
        >
          <X size={15} />
          <span>{isHost ? 'Close' : 'Hide'}</span>
        </button>
      </header>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#1e1f22] px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <Wifi size={14} />
          <span>Live shared notes</span>
        </div>

        <button
          type="button"
          onClick={downloadNotes}
          className="flex items-center gap-2 rounded-full bg-[#8ab4f8] px-3.5 py-1.5 text-xs font-medium text-[#131314] transition-colors hover:bg-[#aecbfa]"
        >
          <Save size={14} />
          <span>Download</span>
        </button>
      </div>

      <div className="min-h-0 flex-1 bg-[#131314] p-3 sm:p-4">
        <textarea
          value={notes}
          onChange={event => handleChange(event.target.value)}
          placeholder="Write meeting notes here. Other participants can see your changes..."
          className="h-full w-full resize-none rounded-xl border border-white/10 bg-[#1e1f22] p-4 text-sm leading-relaxed text-[#e8eaed] placeholder-[#9aa0a6] outline-none transition-colors focus:border-[#8ab4f8]"
        />
      </div>

      <footer className="flex shrink-0 items-center justify-between border-t border-white/10 bg-[#17181b] px-4 py-2.5 text-xs text-[#9aa0a6] sm:px-5">
        <span>
          {lastSaved
            ? `Last edited: ${lastSaved.toLocaleTimeString()}`
            : 'Changes are shared in real time'}
        </span>
        <span className="hidden sm:inline">{notes.length} chars</span>
      </footer>
    </div>
  )
}

export default MeetingNotes
