
import { useAuth } from '@clerk/react'
import { ArrowLeftIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { Link, useNavigate } from 'react-router-dom'
import EmptySessions from '../components/sessions/EmptySessions'
import SessionCard from '../components/sessions/SessionCard'
import SessionDetailModel from '../components/sessions/SessionDetailModel'

const API_URL = 'http://localhost:8080/api'

const Sessions = () => {
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedSession, setSelectedSession] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    const fetchSessions = async () => {
      if (!isLoaded) return

      if (!isSignedIn) {
        setLoading(false)
        return
      }

      try {
        setLoading(true)

        const token = await getToken()

        if (!token) {
          throw new Error('Authentication token not available. Please log in again.')
        }

        const response = await fetch(`${API_URL}/meetings/sessions`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || data.error || 'Unable to load sessions')
        }

        const meetingList = (data.meetings || []).map((meeting) => ({
          ...meeting,
          meetingId: meeting.meeting_id,
          createdAt: meeting.created_at,
          endedAt: meeting.ended_at,
          host: meeting.host,
          participants: meeting.participants || [],
          messages: meeting.messages || []
        }))

        setSessions(meetingList)
      } catch (error) {
        console.error('Fetch sessions error:', error)
        toast.error(error.message || 'Failed to load meeting sessions')
      } finally {
        setLoading(false)
      }
    }

    fetchSessions()
  }, [isLoaded, isSignedIn, getToken])

  const openSessionDetails = (sessionId) => {
    const session = sessions.find(
      (s) => s.id === sessionId || s.meetingId === sessionId
    )

    if (session) {
      setSelectedSession(session)
    }
  }

  return (
    <main className='flex-1 max-w-7xl w-full mx-auto p-6 md:p-12'>
      <Link
        to='/dashboard'
        className='flex items-center text-sm gap-1 mb-4 text-slate-500 hover:text-slate-900 transition-colors'
      >
        <ArrowLeftIcon size={14} />
        Go to Dashboard
      </Link>

      <div className='mb-8'>
        <h1 className='text-3xl font-medium tracking-tight text-slate-900'>
          Meeting Sessions.
        </h1>
        <p className='text-sm text-slate-500 mt-1'>
          Review your past and active meeting history, participant logs, and chat transcripts.
        </p>
      </div>

      {loading ? (
        <div className='text-center py-16 text-slate-500'>
          Loading meeting sessions...
        </div>
      ) : sessions.length === 0 ? (
        <EmptySessions />
      ) : (
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6'>
          {sessions.map((session) => (
            <SessionCard
              key={session.id}
              session={session}
              onOpenDetails={openSessionDetails}
              onRejoin={(meetingId) =>
                navigate(`/meeting/${encodeURIComponent(meetingId)}`)
              }
            />
          ))}
        </div>
      )}

      <SessionDetailModel
        session={selectedSession}
        onClose={() => setSelectedSession(null)}
      />
    </main>
  )
}

export default Sessions
