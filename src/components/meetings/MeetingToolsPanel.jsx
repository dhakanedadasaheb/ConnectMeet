import {
  Bot,
  Captions,
  ChevronRight,
  CircleDot,
  Code2,
  FileText,
  MessageSquare,
  PenTool,
  Settings,
  StickyNote,
  X
} from 'lucide-react'

const tools = [
  {
    id: 'whiteboard',
    name: 'Whiteboard',
    description: 'Draw and collaborate together',
    icon: PenTool,
    color: 'text-purple-400',
    bg: 'bg-purple-500/15'
  },
  {
    id: 'assistant',
    name: 'Meeting Assistant',
    description: 'AI meeting assistance',
    icon: Bot,
    color: 'text-[#8ab4f8]',
    bg: 'bg-[#8ab4f8]/15'
  },
  {
    id: 'summary',
    name: 'Meeting Summary',
    description: 'View meeting highlights',
    icon: FileText,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/15'
  },
  {
    id: 'transcription',
    name: 'Live Transcription',
    description: 'Convert speech into text',
    icon: Captions,
    color: 'text-amber-400',
    bg: 'bg-amber-500/15'
  },
  {
    id: 'developer',
    name: 'Developer Collaboration',
    description: 'Collaborate on code',
    icon: Code2,
    color: 'text-cyan-400',
    bg: 'bg-cyan-500/15'
  },
  {
    id: 'interactions',
    name: 'Meeting Interactions',
    description: 'Polls and reactions',
    icon: MessageSquare,
    color: 'text-pink-400',
    bg: 'bg-pink-500/15'
  },
  {
    id: 'notes',
    name: 'Meeting Notes',
    description: 'Write shared notes',
    icon: StickyNote,
    color: 'text-orange-400',
    bg: 'bg-orange-500/15'
  },
  {
    id: 'settings',
    name: 'Meeting Settings',
    description: 'Manage meeting preferences',
    icon: Settings,
    color: 'text-[#bdc1c6]',
    bg: 'bg-white/10'
  },
  {
    id: 'recording',
    name: 'Meeting Recording',
    description: 'Manage meeting recording',
    icon: CircleDot,
    color: 'text-rose-400',
    bg: 'bg-rose-500/15'
  }
]

const MeetingToolsPanel = ({
  onClose,
  onSelectTool,
  activeTool,
  isHost = false
}) => {
  const handleSelectTool = toolId => {
    if (typeof onSelectTool !== 'function') return
    onSelectTool(activeTool === toolId ? null : toolId)
    onClose?.()
  }

  return (
    <div className="flex max-h-[68vh] w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1e1f22] text-[#e8eaed] shadow-2xl">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-medium tracking-tight text-[#e8eaed]">
            Meeting Tools
          </h2>
          <p className="truncate text-[11px] text-[#9aa0a6]">
            Collaborate with participants
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-1.5 text-[#9aa0a6] transition-colors hover:bg-white/10 hover:text-white"
          aria-label="Close meeting tools"
        >
          <X size={17} />
        </button>
      </header>

      <div className="mx-3 mt-3 shrink-0 rounded-xl border border-[#8ab4f8]/20 bg-[#8ab4f8]/10 px-3 py-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-[#8ab4f8]">
          <CircleDot size={14} />
          <span>Meeting collaboration</span>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-[#bdc1c6]">
          Select a tool to open it in the meeting workspace.
        </p>
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2.5 py-2.5">
        {tools.map(tool => {
          const Icon = tool.icon
          const selected = activeTool === tool.id

          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => handleSelectTool(tool.id)}
              disabled={!onSelectTool}
              aria-pressed={selected}
              className={`group flex w-full items-center gap-3 rounded-xl border px-2.5 py-2 text-left transition-all disabled:opacity-50 ${
                selected
                  ? 'border-[#8ab4f8]/50 bg-[#8ab4f8]/15 text-white'
                  : 'border-transparent bg-white/[0.02] text-[#e8eaed] hover:border-white/10 hover:bg-white/[0.07]'
              }`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${tool.bg}`}
              >
                <Icon size={18} className={tool.color} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-[#e8eaed] sm:text-[13px]">
                  {tool.name}
                </p>
                <p className="truncate text-[11px] text-[#9aa0a6]">
                  {tool.description}
                </p>
              </div>

              <ChevronRight
                size={16}
                className={`shrink-0 transition-transform ${
                  selected
                    ? 'translate-x-0.5 text-[#8ab4f8]'
                    : 'text-[#9aa0a6] group-hover:translate-x-0.5 group-hover:text-white'
                }`}
              />
            </button>
          )
        })}
      </div>

      <footer className="shrink-0 border-t border-white/10 bg-[#17181b] px-4 py-2.5">
        <p className="text-center text-[11px] text-[#9aa0a6]">
          {isHost ? 'Host controls enabled' : 'Meeting participant'}
        </p>
      </footer>
    </div>
  )
}

export default MeetingToolsPanel