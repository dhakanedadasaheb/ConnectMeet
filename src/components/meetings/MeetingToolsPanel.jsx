
import {
  Bot,
  Captions,
  CircleDot,
  Code2,
  FileText,
  MessageSquare,
  PenTool,
  Presentation,
  Settings,
  StickyNote
} from 'lucide-react'

const TOOLS = [
  {
    id: 'whiteboard',
    label: 'Whiteboard',
    icon: PenTool,
    localOnly: false,
    hostOnly: true
  },
  {
    id: 'presentation',
    label: 'Presentation',
    icon: Presentation,
    localOnly: false,
    hostOnly: true
  },
  {
    id: 'assistant',
    label: 'Assistant',
    icon: Bot,
    localOnly: true,
    hostOnly: false
  },
  {
    id: 'summary',
    label: 'Summary',
    icon: FileText,
    localOnly: true,
    hostOnly: false
  },
  {
    id: 'transcription',
    label: 'Transcription',
    icon: Captions,
    localOnly: true,
    hostOnly: false
  },
  {
    id: 'developer',
    label: 'Developer',
    icon: Code2,
    localOnly: false,
    hostOnly: true
  },
  {
    id: 'interactions',
    label: 'Interactions',
    icon: MessageSquare,
    localOnly: true,
    hostOnly: false
  },
  {
    id: 'notes',
    label: 'Notes',
    icon: StickyNote,
    localOnly: false,
    hostOnly: false
  },
  {
    id: 'recording',
    label: 'Recording',
    icon: CircleDot,
    localOnly: true,
    hostOnly: false
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    localOnly: true,
    hostOnly: false
  }
]

const MeetingToolsPanel = ({
  onSelectTool,
  activeTool,
  isHost = false,
  canUseSharedTools = false
}) => {
  const handleSelect = tool => {
    if (tool.hostOnly && !isHost && !canUseSharedTools) {
      return
    }

    const nextTool = activeTool === tool.id ? null : tool.id

    onSelectTool?.(nextTool, {
      localOnly: tool.localOnly,
      broadcast: !tool.localOnly,
      hostOnly: tool.hostOnly
    })
  }

  return (
    <div className="grid w-full grid-cols-5 gap-1.5 rounded-2xl border border-white/10 bg-[#1e1f22]/95 p-2 shadow-2xl backdrop-blur-xl sm:grid-cols-10 sm:gap-2 sm:p-3">
      {TOOLS.map(tool => {
        const Icon = tool.icon
        const isActive = activeTool === tool.id
        const isDisabled =
          tool.hostOnly && !isHost && !canUseSharedTools

        return (
          <button
            key={tool.id}
            type="button"
            onClick={() => handleSelect(tool)}
            disabled={isDisabled}
            title={
              isDisabled
                ? 'Ask the host to allow shared meeting tools'
                : tool.label
            }
            aria-label={tool.label}
            aria-pressed={isActive}
            className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 transition-colors sm:py-2.5 ${
              isDisabled
                ? 'cursor-not-allowed text-gray-600 opacity-50'
                : isActive
                  ? 'bg-[#8ab4f8] text-[#131314]'
                  : 'text-[#bdc1c6] hover:bg-white/10 hover:text-white'
            }`}
          >
            <Icon size={19} className="shrink-0" />

            <span className="w-full truncate text-center text-[9px] font-medium sm:text-[11px]">
              {tool.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export default MeetingToolsPanel
