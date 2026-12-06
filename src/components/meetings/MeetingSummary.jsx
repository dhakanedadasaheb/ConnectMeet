
import {
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Lightbulb,
  ListChecks,
  RefreshCw,
  Sparkles,
  X
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'

const MeetingSummary = ({ meetingId, onClose, transcript = '', messages = [] }) => {
  const [isGenerated, setIsGenerated] = useState(false)
  const [loading, setLoading] = useState(false)
  const timerRef = useRef(null)

  const summary = useMemo(() => ({
    overview: 'This meeting focused on project progress, development tasks, current challenges and the next steps for the team.',
    points: [
      'Discussed the current project development progress.',
      'Reviewed completed features and pending tasks.',
      'Discussed technical problems and possible solutions.',
      'Planned the next development activities.'
    ],
    decisions: [
      'Continue development according to the project plan.',
      'Complete pending tasks before the next meeting.',
      'Review progress in the next team meeting.'
    ],
    actions: [
      { task: 'Complete pending development tasks', owner: 'Team' },
      { task: 'Review and test completed features', owner: 'Developers' },
      { task: 'Prepare progress update', owner: 'Team Lead' }
    ]
  }), [])

  const meetingContent = useMemo(() => {
    const messageText = messages.map(message => {
      const sender = message.senderName || message.name || 'Participant'
      const content = message.text || message.message || ''
      return content ? `${sender}: ${content}` : ''
    }).filter(Boolean).join('\n')

    return [transcript, messageText].filter(Boolean).join('\n')
  }, [transcript, messages])

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }
    }
  }, [])

  const generateSummary = () => {
    if (loading) return

    setLoading(true)

    if (timerRef.current) {
      clearTimeout(timerRef.current)
    }

    timerRef.current = setTimeout(() => {
      setIsGenerated(true)
      setLoading(false)
      timerRef.current = null
      toast.success('Meeting summary preview generated')
    }, 800)
  }

  const getSummaryText = () => {
    return `
CONNECTMEET - MEETING SUMMARY

Meeting ID: ${meetingId || 'Unknown'}

${meetingContent ? 'MEETING CONTENT WAS PROVIDED' : 'SAMPLE PREVIEW - NO MEETING TRANSCRIPT PROVIDED'}

OVERVIEW
${summary.overview}

KEY DISCUSSION POINTS
${summary.points.map((point, index) => `${index + 1}. ${point}`).join('\n')}

DECISIONS
${summary.decisions.map((decision, index) => `${index + 1}. ${decision}`).join('\n')}

ACTION ITEMS
${summary.actions.map((item, index) => `${index + 1}. ${item.task} - ${item.owner}`).join('\n')}
`
  }

  const copySummary = async () => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard not supported')
      }

      await navigator.clipboard.writeText(getSummaryText())
      toast.success('Summary copied!')
    } catch (error) {
      console.error('Copy summary error:', error)
      toast.error('Unable to copy summary')
    }
  }

  const downloadSummary = () => {
    try {
      const blob = new Blob([getSummaryText()], {
        type: 'text/plain;charset=utf-8'
      })

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = `ConnectMeet-Summary-${meetingId || 'meeting'}.txt`

      document.body.appendChild(link)
      link.click()
      link.remove()

      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success('Summary downloaded!')
    } catch (error) {
      console.error('Download summary error:', error)
      toast.error('Unable to download summary')
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-3xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden">

        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-xl">
              <Sparkles size={24} />
            </div>

            <div>
              <h2 className="text-xl font-semibold">AI Meeting Summary</h2>
              <p className="text-sm text-indigo-100">
                Meeting ID: {meetingId || 'Unknown'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg"
            aria-label="Close meeting summary"
          >
            <X size={22} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {!isGenerated ? (
            <div className="min-h-[350px] flex flex-col items-center justify-center text-center">
              <div className="bg-indigo-50 p-6 rounded-full mb-5">
                <FileText size={45} className="text-indigo-600" />
              </div>

              <h3 className="text-xl font-semibold text-slate-800">
                Generate Meeting Summary
              </h3>

              <p className="text-slate-500 mt-2 max-w-md">
                Generate a summary preview containing key points,
                decisions and action items from your meeting.
              </p>

              <button
                onClick={generateSummary}
                disabled={loading}
                className="mt-6 flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white px-6 py-3 rounded-xl font-medium"
              >
                {loading ? (
                  <>
                    <RefreshCw size={18} className="animate-spin" />
                    Preparing...
                  </>
                ) : (
                  <>
                    <Sparkles size={18} />
                    Generate Summary
                  </>
                )}
              </button>

              <p className="text-xs text-slate-400 mt-4">
                {meetingContent
                  ? 'Meeting transcript or messages detected. AI processing is not connected yet.'
                  : 'Frontend preview using sample meeting data'}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <FileText className="text-indigo-600" size={21} />
                  <h3 className="font-semibold text-slate-800">
                    Meeting Overview
                  </h3>
                </div>

                <p className="bg-indigo-50 text-slate-700 p-4 rounded-xl leading-7">
                  {summary.overview}
                </p>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-3">
                  <ListChecks className="text-blue-600" size={21} />
                  <h3 className="font-semibold text-slate-800">
                    Key Discussion Points
                  </h3>
                </div>

                <div className="space-y-3">
                  {summary.points.map((point, index) => (
                    <div key={index} className="flex gap-3 text-slate-600">
                      <span className="bg-blue-100 text-blue-700 size-7 flex items-center justify-center rounded-full text-sm shrink-0">
                        {index + 1}
                      </span>
                      <p className="pt-1">{point}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-3">
                  <Lightbulb className="text-amber-500" size={21} />
                  <h3 className="font-semibold text-slate-800">
                    Important Decisions
                  </h3>
                </div>

                <div className="bg-amber-50 p-4 rounded-xl space-y-3">
                  {summary.decisions.map((decision, index) => (
                    <div key={index} className="flex gap-2 text-slate-700">
                      <CheckCircle2
                        size={18}
                        className="text-amber-600 shrink-0 mt-1"
                      />
                      <p>{decision}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-3">
                  <CheckCircle2 className="text-green-600" size={21} />
                  <h3 className="font-semibold text-slate-800">
                    Action Items
                  </h3>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  {summary.actions.map((item, index) => (
                    <div
                      key={index}
                      className="p-4 flex items-center justify-between gap-3 border-b last:border-b-0 border-slate-200"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-slate-400">
                          {index + 1}.
                        </span>
                        <p className="text-slate-700">{item.task}</p>
                      </div>

                      <span className="text-xs bg-green-50 text-green-700 px-3 py-1 rounded-full whitespace-nowrap">
                        {item.owner}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </div>

        {isGenerated && (
          <div className="border-t border-slate-200 p-4 flex flex-wrap justify-between gap-3">
            <button
              onClick={generateSummary}
              disabled={loading}
              className="flex items-center gap-2 text-slate-600 hover:text-indigo-600 px-3 py-2 disabled:opacity-50"
            >
              <RefreshCw size={17} className={loading ? 'animate-spin' : ''} />
              Regenerate
            </button>

            <div className="flex gap-2">
              <button
                onClick={copySummary}
                className="flex items-center gap-2 border border-slate-300 px-4 py-2 rounded-lg hover:bg-slate-50"
              >
                <Copy size={17} />
                Copy
              </button>

              <button
                onClick={downloadSummary}
                className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
              >
                <Download size={17} />
                Download
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default MeetingSummary
