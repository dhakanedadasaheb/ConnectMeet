
import {
  Bot,
  Captions,
  ChevronRight,
  CircleDot,
  Code2,
  FileText,
  MessageSquare,
  PenTool,
  Presentation,
  Settings,
  StickyNote,
  X
} from 'lucide-react'

const LOCAL_ONLY_TOOLS = new Set([
  'assistant',
  'summary',
  'transcription',
  'interactions',
  'recording',
  'settings'
])

const MeetingToolsPanel = ({
  onClose,
  onSelectTool,
  activeTool,
  isHost = false
}) => {
  const tools = [
    { id: 'whiteboard', label: 'Whiteboard', description: 'Draw and collaborate together', icon: PenTool },
    { id: 'presentation', label: 'Live Presentation', description: 'Open PDF and PowerPoint slides', icon: Presentation },
    { id: 'assistant', label: 'Meeting Assistant', description: 'Ask questions and get AI help', icon: Bot },
    { id: 'summary', label: 'Meeting Summary', description: 'Generate meeting summaries', icon: FileText },
    { id: 'transcription', label: 'Live Transcription', description: 'Convert speech to text and translate', icon: Captions },
    { id: 'developer', label: 'Developer Collaboration', description: 'Share and edit code together', icon: Code2 },
    { id: 'interactions', label: 'Interactions', description: 'Share reactions and participate', icon: MessageSquare },
    { id: 'notes', label: 'Meeting Notes', description: 'Write and save meeting notes', icon: StickyNote },
    { id: 'recording', label: 'Recording', description: 'Record your meeting', icon: CircleDot },
    { id: 'settings', label: 'Meeting Settings', description: 'Manage meeting preferences', icon: Settings }
  ]

  const handleSelect = (toolId) => {
    onSelectTool?.(activeTool === toolId ? null : toolId, {
      localOnly: LOCAL_ONLY_TOOLS.has(toolId)
    })
    onClose?.()
  }

  return (
    <div className="relative flex w-full max-h-[75vh] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-gray-700 dark:bg-gray-900">
      <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700">
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
            Collaboration Tools
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Choose a meeting tool
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white"
          aria-label="Close tools"
        >
          <X size={18} />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
        {tools.map((tool) => {
          const Icon = tool.icon
          const isActive = activeTool === tool.id

          return (
            <button
              type="button"
              key={tool.id}
              onClick={() => handleSelect(tool.id)}
              className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
                isActive
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                  : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800'
              }`}
            >
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isActive
                  ? 'bg-blue-100 dark:bg-blue-900'
                  : 'bg-gray-100 dark:bg-gray-800'
              }`}>
                <Icon size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{tool.label}</p>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  {tool.description}
                </p>
              </div>
              <ChevronRight size={17} className="shrink-0 text-gray-400" />
            </button>
          )
        })}
      </div>

      <div className="shrink-0 border-t border-gray-200 px-4 py-3 dark:border-gray-700">
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {isHost
            ? 'As host, you can manage shared meeting tools.'
            : 'Some meeting tools may be controlled by the host.'}
        </p>
      </div>
    </div>
  )
}

export default MeetingToolsPanel
