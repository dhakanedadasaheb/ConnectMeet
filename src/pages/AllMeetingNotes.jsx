
import { useAuth } from '@clerk/react'
import {
    AlertCircle,
    CalendarDays,
    FileText,
    Loader2,
    RefreshCw,
    Search
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

const API_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  'http://localhost:8080/api/meetings'

const AllMeetingNotes = () => {
  const { getToken } = useAuth()

  const [notes, setNotes] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expandedId, setExpandedId] = useState(null)

  const fetchAllNotes = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const token = await getToken()

      if (!token) {
        throw new Error('Authentication token not found')
      }

      const response = await fetch(`${API_BASE_URL}/notes`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      if (!response.ok) {
        throw new Error(`Unable to fetch notes (${response.status})`)
      }

      const data = await response.json()

      const records = Array.isArray(data)
        ? data
        : Array.isArray(data.notes)
          ? data.notes
          : []

      setNotes(records)
    } catch (err) {
      console.error('Fetch all meeting notes error:', err)
      setError(err.message || 'Unable to load meeting notes')
    } finally {
      setLoading(false)
    }
  }, [getToken])

  useEffect(() => {
    fetchAllNotes()
  }, [fetchAllNotes])

  const filteredNotes = notes.filter(note => {
    const searchText = search.toLowerCase()

    return (
      String(note.meetingTitle || '').toLowerCase().includes(searchText) ||
      String(note.notesContent || '').toLowerCase().includes(searchText) ||
      String(note.meetingId || '').toLowerCase().includes(searchText)
    )
  })

  const formatDate = value => {
    if (!value) return 'Date unavailable'

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) return 'Date unavailable'

    return date.toLocaleString()
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-blue-600">
              <FileText size={22} />
              <span className="text-sm font-semibold">ConnectMeet</span>
            </div>

            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              All Meeting Notes
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              View notes saved from your meetings.
            </p>
          </div>

          <button
            type="button"
            onClick={fetchAllNotes}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        <div className="mb-6 flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <Search size={18} className="shrink-0 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search meeting title or notes..."
            className="w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
          />
        </div>

        {loading ? (
          <div className="flex min-h-60 items-center justify-center gap-3 text-slate-500">
            <Loader2 size={22} className="animate-spin" />
            Loading meeting notes...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
            <AlertCircle className="mx-auto mb-3 text-red-500" size={28} />
            <p className="font-medium text-red-700">{error}</p>
            <button
              type="button"
              onClick={fetchAllNotes}
              className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700"
            >
              Try Again
            </button>
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
            <FileText className="mx-auto mb-4 text-slate-300" size={42} />
            <h2 className="text-lg font-semibold text-slate-800">
              {search ? 'No matching notes found' : 'No meeting notes yet'}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {search
                ? 'Try searching with another keyword.'
                : 'Notes saved during your meetings will appear here.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {filteredNotes.map((note, index) => {
              const noteId = note.id ?? note.meetingId ?? index
              const isExpanded = expandedId === noteId

              return (
                <article
                  key={noteId}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="border-b border-slate-100 p-5">
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
                          <FileText size={20} />
                        </div>

                        <div className="min-w-0">
                          <h2 className="truncate font-semibold text-slate-900">
                            {note.meetingTitle || `Meeting ${note.meetingId || ''}`}
                          </h2>
                          <p className="mt-1 text-xs text-slate-500">
                            Meeting ID: {note.meetingId || 'N/A'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <CalendarDays size={14} />
                      {formatDate(note.updatedAt)}
                    </div>
                  </div>

                  <div className="p-5">
                    <p className={`whitespace-pre-wrap break-words text-sm leading-6 text-slate-600 ${
                      isExpanded ? '' : 'line-clamp-4'
                    }`}>
                      {note.notesContent || 'This meeting has no notes.'}
                    </p>

                    {note.notesContent && note.notesContent.length > 180 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : noteId)
                        }
                        className="mt-3 text-sm font-semibold text-blue-600 hover:text-blue-700"
                      >
                        {isExpanded ? 'Show less' : 'Read more'}
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}

export default AllMeetingNotes
