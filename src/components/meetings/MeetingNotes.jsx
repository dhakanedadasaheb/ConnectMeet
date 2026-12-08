
import { useAuth } from '@clerk/react'
import { AlertCircle, CheckCircle2, FileText, Loader2, Save, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

const API_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  'http://localhost:8080/api/meetings'

const MeetingNotes = ({
  meetingId,
  onClose,
  onDismissLocal,
  sharedNotes = '',
  onUpdateNotes,
  onUpdateSharedNotes,
  isHost = false
}) => {
  const { getToken } = useAuth()

  const [notes, setNotes] = useState(
    typeof sharedNotes === 'string' ? sharedNotes : ''
  )
  const [status, setStatus] = useState('Loading...')
  const [statusType, setStatusType] = useState('loading')
  const [lastSaved, setLastSaved] = useState(null)
  const [loaded, setLoaded] = useState(false)

  const updateNotesCallback = onUpdateSharedNotes || onUpdateNotes
  const lastSavedContentRef = useRef('')
  const isRemoteSyncRef = useRef(false)

  useEffect(() => {
    if (
      typeof sharedNotes === 'string' &&
      loaded &&
      sharedNotes !== notes &&
      sharedNotes !== lastSavedContentRef.current
    ) {
      isRemoteSyncRef.current = true
      lastSavedContentRef.current = sharedNotes
      setNotes(sharedNotes)
      setStatus('Synced with session')
      setStatusType('saved')
    }
  }, [sharedNotes, loaded, notes])

  useEffect(() => {
    if (!meetingId) {
      setLoaded(false)
      setNotes('')
      setStatus('No active meeting')
      setStatusType('error')
      return
    }

    let active = true

    const fetchNotes = async () => {
      try {
        setLoaded(false)
        lastSavedContentRef.current = ''
        setStatus('Loading...')
        setStatusType('loading')

        const token = await getToken()
        if (!token) throw new Error('Missing authentication token')

        const response = await fetch(`${API_BASE_URL}/${meetingId}/notes`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`
          }
        })

        if (!response.ok) {
          throw new Error(`Failed to fetch meeting notes (${response.status})`)
        }

        const data = await response.json()
        const content =
          typeof data.notesContent === 'string' ? data.notesContent : ''

        if (active) {
          lastSavedContentRef.current = content
          setNotes(content)
          updateNotesCallback?.(content)
          setStatus('Notes loaded')
          setStatusType('saved')
          setLoaded(true)
        }
      } catch (error) {
        if (active) {
          setStatus('Unable to load notes')
          setStatusType('error')
          console.error('Fetch notes error:', error)
        }
      }
    }

    fetchNotes()

    return () => {
      active = false
    }
  }, [meetingId, getToken, updateNotesCallback])

  useEffect(() => {
    if (!loaded || !meetingId) return

    if (isRemoteSyncRef.current) {
      isRemoteSyncRef.current = false
      return
    }

    if (notes === lastSavedContentRef.current) return

    const contentToSave = notes

    const timer = setTimeout(async () => {
      try {
        setStatus('Saving...')
        setStatusType('loading')

        const token = await getToken()
        if (!token) throw new Error('Missing authentication token')

        const response = await fetch(`${API_BASE_URL}/${meetingId}/notes`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            notesContent: contentToSave
          })
        })

        if (!response.ok) {
          throw new Error(`Failed to save meeting notes (${response.status})`)
        }

        lastSavedContentRef.current = contentToSave
        setStatus('Saved to database')
        setStatusType('saved')
        setLastSaved(new Date())
      } catch (error) {
        setStatus('Save failed')
        setStatusType('error')
        console.error('Save notes error:', error)
      }
    }, 1000)

    return () => clearTimeout(timer)
  }, [notes, loaded, meetingId, getToken])

  const handleChange = useCallback(
    value => {
      setNotes(value)
      updateNotesCallback?.(value)

      if (value !== lastSavedContentRef.current) {
        setStatus('Unsaved changes')
        setStatusType('dirty')
      }
    },
    [updateNotesCallback]
  )

  const handleCloseAction = useCallback(() => {
    if (onDismissLocal) {
      onDismissLocal()
      return
    }

    onClose?.()
  }, [onDismissLocal, onClose])

  const downloadNotes = useCallback(() => {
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
  }, [notes, meetingId])

  const statusStyles = {
    saved: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
    loading: 'border-sky-500/25 bg-sky-500/10 text-sky-300',
    dirty: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
    error: 'border-rose-500/25 bg-rose-500/10 text-rose-300'
  }

  const renderStatusIcon = () => {
    if (statusType === 'loading') {
      return <Loader2 size={14} className="animate-spin" />
    }

    if (statusType === 'error') {
      return <AlertCircle size={14} />
    }

    return <CheckCircle2 size={14} />
  }

  return (
    <section
      aria-label="Shared Meeting Notes"
      className="flex h-full min-h-[360px] w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1e1f22] text-[#e8eaed] shadow-2xl"
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#17181b] px-4 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8ab4f8]/15 text-[#8ab4f8]">
            <FileText size={18} />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-medium tracking-tight text-[#e8eaed] sm:text-base">
                Shared Meeting Notes
              </h2>

              {isHost && (
                <span className="shrink-0 rounded-md border border-[#8ab4f8]/30 bg-[#8ab4f8]/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#8ab4f8]">
                  Host
                </span>
              )}
            </div>

            <p className="truncate text-[11px] text-[#9aa0a6]">
              Meeting: {meetingId || 'Active session'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCloseAction}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-white/5 bg-[#282a2c] px-3 py-1.5 text-xs font-medium text-[#e8eaed] transition-colors hover:border-white/15 hover:bg-[#36393c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8ab4f8]"
          title="Hide notes"
          aria-label="Hide notes"
        >
          <X size={15} />
          <span>Hide</span>
        </button>
      </header>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#1e1f22] px-4 py-2.5 sm:px-5">
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            statusStyles[statusType] || statusStyles.saved
          }`}
        >
          {renderStatusIcon()}
          <span>{status}</span>
        </div>

        <button
          type="button"
          onClick={downloadNotes}
          disabled={!loaded}
          className="flex items-center gap-2 rounded-full bg-[#8ab4f8] px-3.5 py-1.5 text-xs font-medium text-[#131314] transition-colors hover:bg-[#aecbfa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8ab4f8] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Save size={14} />
          <span>Download</span>
        </button>
      </div>

      <div className="min-h-0 flex-1 bg-[#131314] p-3 sm:p-4">
        <textarea
          value={notes}
          onChange={event => handleChange(event.target.value)}
          disabled={!loaded}
          placeholder={
            loaded
              ? 'Write meeting notes here. Other participants can see your changes...'
              : 'Loading meeting notes...'
          }
          aria-label="Meeting notes editor"
          className="meeting-notes-scroll h-full w-full resize-none rounded-xl border border-white/10 bg-[#1e1f22] p-4 text-sm leading-relaxed text-[#e8eaed] placeholder-[#9aa0a6] shadow-inner transition-colors focus:border-[#8ab4f8] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>

      <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#17181b] px-4 py-2.5 text-xs text-[#9aa0a6] sm:px-5">
        <span className="truncate">
          {lastSaved
            ? `Last saved: ${lastSaved.toLocaleTimeString()}`
            : status}
        </span>

        <span className="shrink-0 tabular-nums">
          {notes.length} {notes.length === 1 ? 'char' : 'chars'}
        </span>
      </footer>
    </section>
  )
}

export default MeetingNotes
