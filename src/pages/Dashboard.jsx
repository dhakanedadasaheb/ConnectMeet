
import { useAuth, useUser } from '@clerk/react'
import {
  ArrowRightIcon,
  KeyboardIcon,
  PlusIcon,
  ShieldCheckIcon,
  VideoIcon,
  XIcon
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { dummyStats } from '../assets/asset'

const API_URL = 'http://localhost:8080/api'

const Dashboard = () => {
  const { user } = useUser()
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const navigate = useNavigate()

  const [isCreating, setIsCreating] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [meetingTitle, setMeetingTitle] = useState('')
  const [joinId, setJoinId] = useState('')
  const [currentTime, setCurrentTime] = useState(new Date())

  const stats = dummyStats

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && !isCreating) {
        setShowCreateModal(false)
      }
    }

    window.addEventListener('keydown', handleEscape)

    return () => window.removeEventListener('keydown', handleEscape)
  }, [isCreating])

  const handleCreateMeeting = async (e) => {
    e.preventDefault()

    const cleanTitle = meetingTitle.trim()

    if (!cleanTitle) {
      toast.error('Please enter a meeting title')
      return
    }

    if (!isLoaded || !isSignedIn) {
      toast.error('Please log in first')
      return
    }

    setIsCreating(true)

    try {
      const token = await getToken()

      if (!token) {
        throw new Error('Authentication token not available. Please log in again.')
      }

      const response = await fetch(`${API_URL}/meetings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          title: cleanTitle
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || data.message || `Request failed: ${response.status}`
        )
      }

      if (!data.success || !data.meeting?.meeting_id) {
        throw new Error('Invalid response received from server')
      }

      toast.success('Meeting created successfully!')

      setShowCreateModal(false)
      setMeetingTitle('')

      navigate(`/meeting/${encodeURIComponent(data.meeting.meeting_id)}`)
    } catch (error) {
      console.error('Create meeting error:', error)
      toast.error(error.message || 'Failed to create meeting')
    } finally {
      setIsCreating(false)
    }
  }

  const handleJoinMeeting = (e) => {
    e.preventDefault()

    const cleanId = joinId.trim()

    if (!/^[a-z]{3}(?:-[a-z]{3}){2}$/.test(cleanId)) {
      toast.error('Please enter a valid meeting ID')
      return
    }

    navigate(`/meeting/${encodeURIComponent(cleanId)}`)
  }

  return (
    <div className='flex-1 max-w-7xl w-full mx-auto p-6 md:p-12 flex flex-col justify-center'>

      <div className='grid grid-cols-1 lg:grid-cols-12 gap-12 items-center'>

        <div className='lg:col-span-7 space-y-8'>

          <div className='space-y-3'>

            <div className='inline-flex items-center gap-2 px-3.5 pr-6 py-2 rounded-full bg-white/25 font-medium'>
              <ShieldCheckIcon size={16} />
              Secure Peer-to-Peer Encryption
            </div>

            <h1 className='text-4xl sm:text-5xl text-slate-800 leading-tight font-medium'>
              High quality video calls.<br />
              <span className='text-primary'>Built for everyone.</span>
            </h1>

            <p className='text-slate-700 text-base sm:text-lg max-w-xl leading-relaxed'>
              Connect, collaborate, and celebrate from anywhere with ultra-low latency video, screen sharing, and real-time chat.
            </p>

            <div className='flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2'>

              <button
                type='button'
                onClick={() => setShowCreateModal(true)}
                disabled={!isLoaded || !isSignedIn || isCreating}
                className='bg-primary hover:bg-primary-hover text-white font-medium px-6 py-3.5 rounded-full shadow-md shadow-primary/20 flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-50'
              >
                <PlusIcon className='w-5 h-5' />
                <span>New Meeting</span>
              </button>

              <form onSubmit={handleJoinMeeting} className='flex-1 flex items-center gap-2'>

                <div className='relative flex-1'>

                  <KeyboardIcon className='w-5 h-5 text-primary/90 absolute left-4 top-1/2 -translate-y-1/2' />

                  <input
                    type='text'
                    placeholder='Enter Meeting code (e.g. abc-def-ghi)'
                    value={joinId}
                    onChange={(e) => setJoinId(e.target.value)}
                    className='w-full bg-white/75 border border-primary-border/80 focus:border-primary/60 focus:ring-1 focus:ring-primary/60 rounded-full pl-12 pr-4 py-3.5 text-sm text-slate-800 placeholder-slate-400 outline-none transition-all'
                  />

                </div>

                <button
                  type='submit'
                  disabled={!joinId.trim()}
                  className='bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-medium px-6 py-3.5 rounded-full transition-all flex items-center justify-center cursor-pointer shadow-xs'
                >
                  Join
                  <ArrowRightIcon className='w-4 h-4 ml-1.5' />
                </button>

              </form>

            </div>
          </div>
        </div>

        <div className='lg:col-span-5 flex flex-col items-center justify-center space-y-4'>

          <div className='w-full bg-white/25 backdrop-blur rounded-4xl p-8 border border-slate-200 text-center space-y-6 relative overflow-hidden'>

            <div className='space-y-1'>

              <p className='mb-5 text-xl text-left'>
                Hi, <span className='font-medium'>{user?.fullName || 'User'}</span>
              </p>

              <h2 className='text-4xl xl:text-7xl my-4 text-slate-900 tracking-wide'>
                {currentTime.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </h2>

              <p className='font-medium tracking-wider text-primary'>
                {currentTime.toLocaleDateString(undefined, {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                })}
              </p>

            </div>

            <div className='pt-4 border-t border-white/30 text-sm text-slate-600'>

              <div className='flex items-center justify-between py-6 px-4'>
                <p>
                  Logged in as:{' '}
                  <span className='text-slate-900'>
                    {user?.primaryEmailAddress?.emailAddress}
                  </span>
                </p>

                <span className={`px-4 py-1 rounded-full font-semibold text-xs uppercase ${stats.plan === 'premium' ? 'bg-blue-700 text-white' : 'bg-white/70 text-slate-800'}`}>
                  {stats.plan || 'Free'}
                </span>
              </div>

              {stats && (
                <div className='w-full bg-white/50 rounded-2xl px-5 py-4 border border-slate-100'>

                  <div className='flex items-center justify-between text-sm'>
                    <span>Monthly Meetings</span>

                    <span className='text-xs text-slate-600 font-mono'>
                      {stats.monthlyLimit
                        ? `${stats.monthlyCount} / ${stats.monthlyLimit}`
                        : `${stats.monthlyCount} Created (Unlimited)`}
                    </span>
                  </div>

                </div>
              )}

            </div>
          </div>
        </div>

      </div>

      {/* Create Meeting Modal */}

      {showCreateModal && (
        <div
          className='fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4'
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isCreating) {
              setShowCreateModal(false)
            }
          }}
        >

          <div className='w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 sm:p-8 relative'>

            <button
              type='button'
              onClick={() => setShowCreateModal(false)}
              disabled={isCreating}
              className='absolute top-4 right-4 text-slate-400 hover:text-slate-800 disabled:opacity-50'
              aria-label='Close'
            >
              <XIcon size={22} />
            </button>

            <div className='flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 text-primary mb-5'>
              <VideoIcon size={28} />
            </div>

            <h2 className='text-2xl font-semibold text-slate-900'>
              Create a Meeting
            </h2>

            <p className='text-sm text-slate-500 mt-2 mb-6'>
              Give your meeting a name before starting.
            </p>

            <form onSubmit={handleCreateMeeting}>

              <label
                htmlFor='meetingTitle'
                className='block text-sm font-medium text-slate-700 mb-2'
              >
                Meeting Title
              </label>

              <input
                id='meetingTitle'
                type='text'
                placeholder='e.g. Project Discussion'
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                maxLength={255}
                autoFocus
                disabled={isCreating}
                className='w-full border border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/20 rounded-xl px-4 py-3 text-slate-800 outline-none transition-all'
              />

              <p className='text-xs text-slate-400 mt-2'>
                {meetingTitle.length}/255 characters
              </p>

              <div className='flex items-center gap-3 mt-7'>

                <button
                  type='button'
                  onClick={() => setShowCreateModal(false)}
                  disabled={isCreating}
                  className='flex-1 border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium py-3 rounded-xl transition-all disabled:opacity-50'
                >
                  Cancel
                </button>

                <button
                  type='submit'
                  disabled={isCreating || !meetingTitle.trim() || !isLoaded || !isSignedIn}
                  className='flex-1 bg-primary hover:bg-primary-hover text-white font-medium py-3 rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50'
                >
                  {isCreating ? 'Creating...' : 'Create Meeting'}
                  {!isCreating && <ArrowRightIcon size={17} />}
                </button>

              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  )
}

export default Dashboard
