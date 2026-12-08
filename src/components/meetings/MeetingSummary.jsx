
import { useAuth } from '@clerk/react'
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
import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'

const MeetingSummary = ({
  meetingId,
  onClose,
  transcript = '',
  messages = []
}) => {
  const { getToken } = useAuth()

  const [summary, setSummary] = useState('')
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [copied, setCopied] = useState(false)

  const meetingContent = useMemo(() => {
    const content = []

    if (typeof transcript === 'string' && transcript.trim()) {
      content.push('MEETING TRANSCRIPT:\n' + transcript.trim())
    }

    const messageList = Array.isArray(messages)
      ? messages
      : Array.isArray(messages?.messages)
        ? messages.messages
        : []

    const chatContent = messageList
      .map((item) => {
        if (typeof item === 'string') {
          return item.trim()
        }

        const sender =
          item?.senderName ||
          item?.sender_name ||
          item?.name ||
          item?.userName ||
          item?.sender?.name ||
          'Participant'

        const message =
          item?.text ||
          item?.message ||
          item?.content ||
          item?.messageContent ||
          item?.message_content ||
          ''

        if (typeof message !== 'string' || !message.trim()) {
          return ''
        }

        return `${sender}: ${message.trim()}`
      })
      .filter(Boolean)

    if (chatContent.length > 0) {
      content.push('MEETING CHAT MESSAGES:\n' + chatContent.join('\n'))
    }

    return content.join('\n\n')
  }, [transcript, messages])

  useEffect(() => {
    const fetchSummary = async () => {
      if (!meetingId) return

      try {
        setLoading(true)

        const token = await getToken()

        const response = await fetch(
          `${API_BASE_URL}/meetings/${meetingId}/summary`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          }
        )

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(errorText || 'Failed to load meeting summary')
        }

        const data = await response.json()

        setSummary(data.summaryContent || '')
      } catch (error) {
        console.error('Fetch summary error:', error)
        toast.error('Unable to load saved summary')
      } finally {
        setLoading(false)
      }
    }

    fetchSummary()
  }, [meetingId, getToken])

  const generateSummary = async () => {
    if (!meetingId) {
      toast.error('Meeting ID is missing')
      return
    }

    if (!meetingContent.trim()) {
      console.log('Messages received:', messages)
      console.log('Transcript received:', transcript)
      console.log('Generated meeting content:', meetingContent)

      toast.error('No meeting transcript or chat messages available')
      return
    }

    try {
      setGenerating(true)

      const token = await getToken()

      const response = await fetch(
        `${API_BASE_URL}/meetings/${meetingId}/summary`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            meetingContent
          })
        }
      )

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(errorText || 'Failed to generate summary')
      }

      const data = await response.json()

      if (!data.summaryContent) {
        throw new Error('The server returned an empty summary')
      }

      setSummary(data.summaryContent)
      toast.success('Meeting summary generated and saved')
    } catch (error) {
      console.error('Generate summary error:', error)
      toast.error(error.message || 'Unable to generate meeting summary')
    } finally {
      setGenerating(false)
    }
  }

  const copySummary = async () => {
    if (!summary.trim()) {
      toast.error('No summary available to copy')
      return
    }

    try {
      await navigator.clipboard.writeText(summary)
      setCopied(true)
      toast.success('Summary copied')

      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error('Copy summary error:', error)
      toast.error('Unable to copy summary')
    }
  }

  const downloadSummary = () => {
    if (!summary.trim()) {
      toast.error('No summary available to download')
      return
    }

    const blob = new Blob([summary], {
      type: 'text/plain;charset=utf-8'
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = `meeting-summary-${meetingId}.txt`

    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    URL.revokeObjectURL(url)
    toast.success('Summary downloaded')
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-gray-800 dark:bg-gray-900 dark:text-gray-100">
      <div className="flex items-center justify-between border-b border-gray-200 p-4 dark:border-gray-700">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-purple-100 p-2 dark:bg-purple-900/40">
            <Sparkles className="h-5 w-5 text-purple-600 dark:text-purple-400" />
          </div>

          <div>
            <h2 className="text-lg font-semibold">Meeting Summary</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              AI-generated meeting insights
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-2 transition hover:bg-gray-100 dark:hover:bg-gray-800"
          aria-label="Close summary"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="flex h-48 items-center justify-center">
            <RefreshCw className="h-6 w-6 animate-spin text-purple-600" />
            <span className="ml-3 text-sm text-gray-500">
              Loading saved summary...
            </span>
          </div>
        ) : summary ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-green-600">
              <CheckCircle2 className="h-4 w-4" />
              Summary available
            </div>

            <div className="whitespace-pre-wrap rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm leading-7 dark:border-gray-700 dark:bg-gray-800">
              {summary}
            </div>
          </div>
        ) : (
          <div className="flex min-h-64 flex-col items-center justify-center text-center">
            <div className="mb-4 rounded-full bg-purple-100 p-4 dark:bg-purple-900/40">
              <FileText className="h-8 w-8 text-purple-600 dark:text-purple-400" />
            </div>

            <h3 className="text-lg font-semibold">
              No Summary Generated Yet
            </h3>

            <p className="mt-2 max-w-sm text-sm text-gray-500 dark:text-gray-400">
              Generate a summary from the available meeting transcript and chat
              messages.
            </p>
          </div>
        )}
      </div>

      <div className="border-t border-gray-200 p-4 dark:border-gray-700">
        <div className="mb-3 flex items-center justify-between text-xs text-gray-500">
          <span className="flex items-center gap-1">
            <Lightbulb className="h-3.5 w-3.5" />
            Gemini AI
          </span>

          <span className="flex items-center gap-1">
            <ListChecks className="h-3.5 w-3.5" />
            {Array.isArray(messages) ? messages.length : 0} chat messages
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={generateSummary}
            disabled={generating || loading}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {generating ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {summary ? 'Regenerate Summary' : 'Generate Summary'}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={copySummary}
            disabled={!summary || generating}
            className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 py-2.5 text-sm transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-800"
            title="Copy summary"
          >
            {copied ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={downloadSummary}
            disabled={!summary || generating}
            className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-3 py-2.5 text-sm transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-600 dark:hover:bg-gray-800"
            title="Download summary"
          >
            <Download className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

export default MeetingSummary
