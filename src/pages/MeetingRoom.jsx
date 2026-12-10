
import { useAuth, useUser } from '@clerk/react'
import {
  ArrowLeft,
  Check,
  Copy,
  Hand,
  Info,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  MoreVertical,
  PhoneOff,
  Send,
  ShieldCheck,
  Users,
  Video,
  VideoOff,
  X
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import toast from 'react-hot-toast'
import { useNavigate, useParams } from 'react-router-dom'

import { useChat } from '../hooks/useChat'
import useMeetingCollaboration from '../hooks/useMeetingCollaboration'
import useWebRTC from '../hooks/useWebRTC'

import DeveloperCollaboration from '../components/meetings/DeveloperCollaboration'
import LivePresentation from '../components/meetings/LivePresentation'
import LiveTranscription from '../components/meetings/LiveTranscription'
import MeetingAssistant from '../components/meetings/MeetingAssistant'
import MeetingInteractions from '../components/meetings/MeetingInteractions'
import MeetingNotes from '../components/meetings/MeetingNotes'
import MeetingRecording from '../components/meetings/MeetingRecording'
import MeetingSettings from '../components/meetings/MeetingSettings'
import MeetingSummary from '../components/meetings/MeetingSummary'
import MeetingToolsPanel from '../components/meetings/MeetingToolsPanel'
import VideoGrid from '../components/meetings/VideoGrid'
import Whiteboard from '../components/meetings/Whiteboard'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'

const LOCAL_ONLY_TOOLS = new Set([
  'assistant',
  'summary',
  'transcription',
  'interactions',
  'recording',
  'settings'
])

const formatDuration = seconds => {
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60

  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }

  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

const MeetingRoom = () => {
  const { meetingId } = useParams()
  const navigate = useNavigate()
  const { user } = useUser()
  const { getToken } = useAuth()

  const [meeting, setMeeting] = useState(null)
  const [joined, setJoined] = useState(false)
  const [loading, setLoading] = useState(true)
  const [meetingEnded, setMeetingEnded] = useState(false)
  const [participantsOpen, setParticipantsOpen] = useState(false)
  const [inviteCardDismissed, setInviteCardDismissed] = useState(false)
  const [activePanel, setActivePanel] = useState(null)
  const [copied, setCopied] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [leaveMenuOpen, setLeaveMenuOpen] = useState(false)
  const [visibleReactions, setVisibleReactions] = useState([])

  const copiedTimerRef = useRef(null)
  const leavingRef = useRef(false)
  const chatBottomRef = useRef(null)
  const dismissedToolRef = useRef(null)
  const activePanelRef = useRef(activePanel)
  const reactionTimersRef = useRef(new Map())

  activePanelRef.current = activePanel

  const userData = useMemo(
    () => ({
      id: user?.id,
      name: user?.fullName || user?.username || user?.firstName || 'Participant',
      fullName: user?.fullName,
      firstName: user?.firstName,
      image: user?.imageUrl
    }),
    [
      user?.id,
      user?.fullName,
      user?.username,
      user?.firstName,
      user?.imageUrl
    ]
  )

  const handleMeetingEnded = useCallback(() => {
    setMeetingEnded(true)
    toast('The meeting has ended')
    navigate('/dashboard')
  }, [navigate])

  const {
    messages = [],
    sendMessage,
    unreadCount = 0,
    isChatOpen,
    toggleChat
  } = useChat(meetingId, userData, getToken)

  const isHost =
    meeting?.hostId === user?.id ||
    meeting?.host?.id === user?.id

  const {
    localStream,
    screenStream,
    remoteUsers = [],
    audioEnabled,
    videoEnabled,
    isScreenSharing,
    canScreenShare,
    screenSharePermissions = {},
    grantScreenShare,
    mediaError,
    toggleAudio,
    toggleVideo,
    startScreenShare,
    stopScreenShare
  } = useWebRTC(
    meetingId,
    userData,
    getToken,
    handleMeetingEnded,
    joined && !meetingEnded,
    isHost
  )

  const canUseSharedTools = Boolean(isHost || canScreenShare)

  const {
    connected: collaborationConnected,
    activeTool,
    whiteboardEvents = [],
    sharedNotes,
    sharedCode,
    sharedLanguage,
    sharedPresentation,
    selectTool,
    drawOnWhiteboard,
    clearWhiteboard,
    updateSharedNotes,
    updateSharedCode,
    updateSharedLanguage,
    startPresentation,
    updatePresentationScroll,
    addPresentationStroke,
    undoPresentationStroke,
    clearPresentationStrokes,
    closeSharedPresentation,
    raisedHands = [],
    recentReactions = [],
    sharedPoll = null,
    sendReaction,
    updateHand,
    updatePoll
  } = useMeetingCollaboration(
    meetingId,
    getToken,
    joined && !meetingEnded,
    canUseSharedTools
  )

  // Show the latest five reactions and remove each one after five seconds.
  useEffect(() => {
    if (!recentReactions.length) return

    const latest = recentReactions.slice(-5)

    setVisibleReactions(previous => {
      const merged = [...previous]

      latest.forEach((reaction, index) => {
        const reactionId =
          reaction.id ||
          `${reaction.userId || reaction.name || 'reaction'}-${reaction.emoji}-${index}`

        if (!merged.some(item => item.id === reactionId)) {
          merged.push({
            ...reaction,
            id: reactionId
          })
        }
      })

      return merged.slice(-5)
    })

    latest.forEach((reaction, index) => {
      const reactionId =
        reaction.id ||
        `${reaction.userId || reaction.name || 'reaction'}-${reaction.emoji}-${index}`

      if (reactionTimersRef.current.has(reactionId)) return

      const timer = setTimeout(() => {
        setVisibleReactions(previous =>
          previous.filter(item => item.id !== reactionId)
        )

        reactionTimersRef.current.delete(reactionId)
      }, 5000)

      reactionTimersRef.current.set(reactionId, timer)
    })
  }, [recentReactions])

  useEffect(() => {
    return () => {
      reactionTimersRef.current.forEach(timer => clearTimeout(timer))
      reactionTimersRef.current.clear()
    }
  }, [])

  useEffect(() => {
    if (!joined || meetingEnded) return undefined

    const timer = setInterval(() => {
      setElapsedSeconds(previous => previous + 1)
    }, 1000)

    return () => clearInterval(timer)
  }, [joined, meetingEnded])

  useEffect(() => {
    if (isChatOpen) {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isChatOpen])

  // Synchronize shared tools without replacing a participant's local tools.
  useEffect(() => {
  const currentPanel = activePanelRef.current

  if (LOCAL_ONLY_TOOLS.has(currentPanel)) return

  if (!activeTool) {
    activePanelRef.current = null
    setActivePanel(null)
    dismissedToolRef.current = null
    return
  }

  if (
    dismissedToolRef.current === 'all' ||
    dismissedToolRef.current === activeTool
  ) {
    return
  }

  activePanelRef.current = activeTool
  setActivePanel(activeTool)
}, [activeTool])

  // Close a participant's shared panel immediately when permission is revoked.
 // Keep an already-open presentation visible if permission changes.
// Permission checks inside the collaboration hook still prevent unauthorized actions.
useEffect(() => {
  if (canUseSharedTools) return;

  const currentPanel = activePanelRef.current;

  // Presentation remains visible in read-only mode.
  if (
    currentPanel === 'presentation' ||
    currentPanel === 'notes'
  ) {
    return;
  }

  if (
    currentPanel &&
    !LOCAL_ONLY_TOOLS.has(currentPanel)
  ) {
    dismissedToolRef.current = currentPanel;
    activePanelRef.current = null;
    setActivePanel(null);
  }
}, [canUseSharedTools]);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) {
        clearTimeout(copiedTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const initializeMeeting = async () => {
      try {
        const token = await getToken()

        if (!token) {
          throw new Error('Authentication token not available')
        }

        const response = await fetch(
          `${API_URL}/meetings/${encodeURIComponent(meetingId)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )

        if (!response.ok) {
          throw new Error('Meeting not found or access denied')
        }

        const meetingData = await response.json()

        if (cancelled) return

        const actualMeeting = meetingData.meeting || meetingData
        setMeeting(actualMeeting)

        const joinResponse = await fetch(
          `${API_URL}/meetings/${encodeURIComponent(meetingId)}/participants/join`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              name: userData.name
            })
          }
        )

        if (!joinResponse.ok) {
          const errorData = await joinResponse.json().catch(() => ({}))
          throw new Error(errorData.message || 'Unable to join meeting')
        }

        if (!cancelled) {
          setJoined(true)
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Meeting initialization error:', error)
          toast.error(error.message || 'Unable to join meeting')
          navigate('/dashboard')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    if (user?.id && meetingId) {
      initializeMeeting()
    }

    return () => {
      cancelled = true
    }
  }, [meetingId, user?.id, getToken, userData.name, navigate])

  const leaveMeeting = useCallback(async () => {
    if (leavingRef.current) return

    leavingRef.current = true
    setLeaveMenuOpen(false)

    try {
      const token = await getToken()

      if (token && joined) {
        await fetch(
          `${API_URL}/meetings/${encodeURIComponent(meetingId)}/participants/leave`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )
      }
    } catch (error) {
      console.error('Leave meeting error:', error)
    } finally {
      setJoined(false)
      navigate('/dashboard')
    }
  }, [getToken, joined, meetingId, navigate])

  const endMeeting = useCallback(async () => {
    if (!isHost || leavingRef.current) return

    leavingRef.current = true
    setLeaveMenuOpen(false)

    try {
      const token = await getToken()

      const response = await fetch(
        `${API_URL}/meetings/${encodeURIComponent(meetingId)}/end`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      if (!response.ok) {
        throw new Error('Unable to end meeting')
      }

      setMeetingEnded(true)
      toast.success('Meeting ended')
      navigate('/dashboard')
    } catch (error) {
      leavingRef.current = false
      console.error('End meeting error:', error)
      toast.error(error.message || 'Unable to end meeting')
    }
  }, [isHost, getToken, meetingId, navigate])

  const copyMeetingLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopied(true)
      toast.success('Joining info copied to clipboard')

      if (copiedTimerRef.current) {
        clearTimeout(copiedTimerRef.current)
      }

      copiedTimerRef.current = setTimeout(() => {
        setCopied(false)
      }, 2500)
    } catch {
      toast.error('Unable to copy meeting link')
    }
  }

  const handleToggleChat = useCallback(() => {
    setLeaveMenuOpen(false)

    if (!isChatOpen) {
      setParticipantsOpen(false)
    }

    toggleChat?.()
  }, [isChatOpen, toggleChat])

  const handleToggleParticipants = useCallback(() => {
    setLeaveMenuOpen(false)

    setParticipantsOpen(previous => {
      const next = !previous

      if (next && isChatOpen) {
        toggleChat?.()
      }

      return next
    })
  }, [isChatOpen, toggleChat])

  // Switch directly between tools. No manual close is required.
  
const handleToolSelect = useCallback(
  (tool, options = {}) => {
    const currentTool = activePanelRef.current

    setLeaveMenuOpen(false)

    if (!tool || tool === currentTool) {
      const currentIsShared =
        Boolean(currentTool) && !LOCAL_ONLY_TOOLS.has(currentTool)

      if (isHost && currentIsShared) {
        const sent = selectTool?.(null)

        if (!sent) {
          toast.error('Unable to close shared tool. Check connection.')
          return
        }
      }

      dismissedToolRef.current = tool || currentTool || 'all'
      activePanelRef.current = null
      setActivePanel(null)
      return
    }

    const isLocalOnly =
      options.localOnly !== undefined
        ? options.localOnly
        : LOCAL_ONLY_TOOLS.has(tool)

    if (isLocalOnly) {
      dismissedToolRef.current = null
      activePanelRef.current = tool
      setActivePanel(tool)
      return
    }

    // Meeting Notes are available to both host and participants.
    const isNotes = tool === 'notes'

    if (!canUseSharedTools && !isNotes) {
      toast.error('Ask the host to allow shared meeting tools')
      return
    }

    const sent = selectTool?.(tool)

    if (!sent) {
      toast.error('Unable to switch shared tool. Check connection.')
      return
    }

    dismissedToolRef.current = null
    activePanelRef.current = tool
    setActivePanel(tool)
  },
  [selectTool, isHost, canUseSharedTools]
)


  const dismissLocalTool = useCallback(() => {
    const currentTool = activePanelRef.current

    if (!LOCAL_ONLY_TOOLS.has(currentTool)) return

    // Return to the active shared tool, if one exists.
    const sharedTool =
      activeTool && !LOCAL_ONLY_TOOLS.has(activeTool)
        ? activeTool
        : null

    dismissedToolRef.current = sharedTool ? null : 'all'
    activePanelRef.current = sharedTool
    setActivePanel(sharedTool)
  }, [activeTool])

  const closeToolForAll = useCallback(() => {
    if (!isHost) {
      const currentTool = activePanelRef.current

      if (LOCAL_ONLY_TOOLS.has(currentTool)) {
        dismissLocalTool()
      } else {
        dismissedToolRef.current = currentTool || 'all'
        activePanelRef.current = null
        setActivePanel(null)
      }

      return
    }

    const sent = selectTool?.(null)

    if (!sent) {
      toast.error('Unable to close shared tool for everyone')
      return
    }

    dismissedToolRef.current = 'all'
    activePanelRef.current = null
    setActivePanel(null)
  }, [isHost, selectTool, dismissLocalTool])

  const handlePresentationClose = useCallback(() => {
    if (!isHost) {
      dismissedToolRef.current = 'presentation'
      activePanelRef.current = null
      setActivePanel(null)
      return
    }

    const sent = closeSharedPresentation?.()

    if (!sent) {
      toast.error('Unable to close presentation')
      return
    }

    closeToolForAll()
  }, [
    isHost,
    closeSharedPresentation,
    closeToolForAll
  ])

  const handleClearWhiteboard = useCallback(() => {
    if (!canUseSharedTools) {
      toast.error('Ask the host to allow shared meeting tools')
      return
    }

    const sent = clearWhiteboard?.()

    if (!sent) {
      toast.error('Unable to clear whiteboard')
    }
  }, [canUseSharedTools, clearWhiteboard])

  const handleSendMessage = async event => {
    event.preventDefault()

    const form = event.currentTarget
    const input = form.elements.message
    const text = input?.value?.trim()

    if (!text) return

    try {
      await sendMessage(text)
      input.value = ''
    } catch (error) {
      console.error('Send message error:', error)
      toast.error('Unable to send message')
    }
  }

  const handleSettingsSave = settings => {
    setMeeting(previous => ({
      ...previous,
      settings
    }))

    toast.success('Meeting settings saved')
  }

  const screenSharingParticipants = useMemo(
    () => remoteUsers.filter(
      participant => Boolean(participant.isScreenSharing)
    ),
    [remoteUsers]
  )

  const handleScreenSharePermission = useCallback(
    participantId => {
      if (!isHost || !participantId) return

      const currentlyAllowed =
        Boolean(screenSharePermissions[participantId])

      const nextPermission = !currentlyAllowed
      const sent = grantScreenShare?.(participantId, nextPermission)

      if (!sent) {
        toast.error('Unable to update participant permission')
        return
      }

      toast.success(
        nextPermission
          ? 'Screen sharing and shared tools allowed'
          : 'Screen sharing and shared tools permission revoked'
      )
    },
    [isHost, screenSharePermissions, grantScreenShare]
  )

  const handleToggleScreenShare = useCallback(() => {
    if (isScreenSharing) {
      stopScreenShare?.()
      return
    }

    if (!canUseSharedTools) {
      toast.error('Ask the host to allow screen sharing')
      return
    }

    startScreenShare?.()
  }, [
    isScreenSharing,
    canUseSharedTools,
    startScreenShare,
    stopScreenShare
  ])

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#131314] px-4 text-[#e8eaed]">
        <div className="relative mb-6 flex h-16 w-16 items-center justify-center">
          <div className="absolute inset-0 animate-ping rounded-full bg-[#8ab4f8]/20" />
          <div className="h-12 w-12 animate-spin rounded-full border-[3px] border-[#282a2c] border-t-[#8ab4f8]" />
        </div>
        <h2 className="text-lg font-medium tracking-tight">Getting ready...</h2>
        <p className="mt-1 text-center text-sm text-[#9aa0a6]">
          Setting up your audio, video, and secure connection
        </p>
      </div>
    )
  }

  if (meetingEnded) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#131314] px-4 text-[#e8eaed]">
        <h2 className="text-2xl font-normal tracking-tight">
          You left the meeting
        </h2>
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="mt-6 rounded-full bg-[#8ab4f8] px-6 py-2.5 text-sm font-medium text-[#131314] shadow-md transition-colors hover:bg-[#aecbfa]"
        >
          Return to home screen
        </button>
      </div>
    )
  }

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-[#131314] text-[#e8eaed] select-none">
      <header className="flex h-14 shrink-0 items-center justify-between px-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={leaveMeeting}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#9aa0a6] transition-colors hover:bg-white/10 hover:text-white"
            title="Back to dashboard"
          >
            <ArrowLeft size={19} />
          </button>

          <div
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-[#1e1f22] px-3 py-1 text-xs"
            title={
              collaborationConnected
                ? 'Collaboration connected'
                : 'Reconnecting collaboration...'
            }
          >
            <ShieldCheck
              size={14}
              className={
                collaborationConnected ? 'text-emerald-400' : 'text-amber-400'
              }
            />
            <span className="hidden font-medium text-[#bdc1c6] sm:inline">
              {collaborationConnected ? 'Connected' : 'Connecting...'}
            </span>
          </div>

          <div className="h-4 w-px shrink-0 bg-white/10" />

          <h1 className="truncate text-sm font-medium tracking-tight text-[#e8eaed] sm:text-base">
            {meeting?.title || 'ConnectMeet Meeting'}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {activePanel === 'recording' && (
            <div className="flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/15 px-3 py-1 text-xs font-medium text-rose-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
              <span>REC</span>
            </div>
          )}

          <button
            type="button"
            onClick={copyMeetingLink}
            className="flex items-center gap-2 rounded-full border border-white/10 bg-[#1e1f22] px-3.5 py-1.5 text-xs font-medium text-[#e8eaed] transition-colors hover:bg-[#282a2c]"
          >
            {copied ? (
              <>
                <Check size={14} className="text-emerald-400" />
                <span className="text-emerald-300">Copied</span>
              </>
            ) : (
              <>
                <Copy size={14} className="text-[#8ab4f8]" />
                <span className="hidden sm:inline">Copy link</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main className="relative flex min-h-0 flex-1 flex-row items-stretch gap-3 overflow-hidden px-3 pb-40 pt-1 sm:px-5">
        <div className="pointer-events-none absolute right-5 top-4 z-[80] flex max-w-[260px] flex-col items-end gap-2">
          {visibleReactions.map(reaction => (
            <div
              key={reaction.id}
              className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#202124]/95 px-4 py-3 text-white shadow-xl backdrop-blur-md"
            >
              <span className="text-3xl">{reaction.emoji}</span>
              <span className="max-w-[150px] truncate text-sm font-medium">
                {reaction.name || 'Participant'}
              </span>
            </div>
          ))}
        </div>

        {raisedHands.length > 0 && (
          <div className="pointer-events-none absolute bottom-5 right-5 z-[80] max-h-40 w-60 overflow-y-auto rounded-2xl border border-amber-400/30 bg-[#202124]/95 p-3 shadow-xl backdrop-blur-md">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-300">
              <Hand size={17} />
              Raised hands ({raisedHands.length})
            </div>

            {raisedHands.map(hand => (
              <div
                key={hand.userId}
                className="flex items-center gap-2 border-t border-white/10 py-2 text-sm text-[#e8eaed]"
              >
                <Hand size={14} className="shrink-0 text-amber-300" />
                <span className="truncate">{hand.name || 'Participant'}</span>
              </div>
            ))}
          </div>
        )}

        {sharedPoll && (
          <div className="pointer-events-none absolute bottom-5 left-5 z-[80] max-w-[min(90%,320px)] rounded-2xl border border-[#8ab4f8]/30 bg-[#202124]/95 p-3 shadow-xl backdrop-blur-md">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#8ab4f8]">
              <Info size={16} />
              Active meeting poll
            </div>
            <p className="mt-2 break-words text-sm text-[#e8eaed]">
              {sharedPoll.question || sharedPoll.title || 'A poll is active in this meeting'}
            </p>
          </div>
        )}

        <section className="relative flex min-h-0 min-w-0 flex-1 flex-col gap-2.5 overflow-hidden">
          {mediaError && (
            <div className="flex shrink-0 items-center gap-2.5 rounded-xl border border-amber-400/25 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
              <Info size={15} className="shrink-0 text-amber-400" />
              <span className="truncate">{mediaError}</span>
            </div>
          )}

          {isScreenSharing && (
            <div className="mx-auto flex w-fit shrink-0 items-center gap-3 rounded-full bg-[#1e8e3e] px-4 py-1.5 text-xs font-medium text-white shadow-lg">
              <span className="flex items-center gap-2">
                <MonitorUp size={15} className="animate-pulse" />
                You are presenting to everyone
              </span>
              <button
                type="button"
                onClick={stopScreenShare}
                className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold text-white transition-colors hover:bg-white/30"
              >
                Stop presenting
              </button>
            </div>
          )}

          {activePanel && screenSharingParticipants.length > 0 && (
            <div className="h-36 shrink-0 overflow-hidden rounded-2xl border border-emerald-500/30 bg-[#1e1f22] p-2">
              <VideoGrid
                remoteUsers={screenSharingParticipants}
                showLocal={false}
              />
            </div>
          )}

          <div className="relative min-h-0 flex-1 overflow-hidden">
            {activePanel === 'presentation' ? (
              <LivePresentation
                isHost={isHost}
                sharedPresentation={sharedPresentation}
                startPresentation={startPresentation}
                updatePresentationScroll={updatePresentationScroll}
                addPresentationStroke={addPresentationStroke}
                undoPresentationStroke={undoPresentationStroke}
                clearPresentationStrokes={clearPresentationStrokes}
                onClose={handlePresentationClose}
              />
            ) : activePanel === 'whiteboard' ? (
              <Whiteboard
                meetingId={meetingId}
                whiteboardEvents={whiteboardEvents}
                onDraw={drawOnWhiteboard}
                onClear={handleClearWhiteboard}
                onClose={closeToolForAll}
                onDismissLocal={dismissLocalTool}
                isHost={isHost}
              />
            ) : activePanel === 'notes' ? (
              <MeetingNotes
                meetingId={meetingId}
                onClose={closeToolForAll}
                onDismissLocal={dismissLocalTool}
                sharedNotes={sharedNotes}
                onUpdateSharedNotes={updateSharedNotes}
                isHost={isHost}
              />
            ) : activePanel === 'assistant' ? (
              <MeetingAssistant
                meetingId={meetingId}
                onClose={dismissLocalTool}
                messages={messages}
              />
            ) : activePanel === 'summary' ? (
              <MeetingSummary
                meetingId={meetingId}
                onClose={dismissLocalTool}
                messages={messages}
              />
            ) : activePanel === 'developer' ? (
              <DeveloperCollaboration
                onClose={isHost ? closeToolForAll : dismissLocalTool}
                sharedCode={sharedCode}
                onUpdateCode={updateSharedCode}
                sharedLanguage={sharedLanguage}
                onUpdateLanguage={updateSharedLanguage}
              />
            ) : activePanel === 'transcription' ? (
              <LiveTranscription onClose={dismissLocalTool} />
            ) : activePanel === 'interactions' ? (
              <MeetingInteractions
                onClose={dismissLocalTool}
                onSendReaction={sendReaction}
                onUpdateHand={updateHand}
                sharedHandRaised={raisedHands.some(
                  hand => hand.userId === user?.id
                )}
                raisedHands={raisedHands}
                recentReactions={recentReactions}
                sharedPoll={sharedPoll}
                onUpdatePoll={updatePoll}
              />
            ) : activePanel === 'recording' ? (
              <MeetingRecording
                stream={localStream}
                onClose={dismissLocalTool}
              />
            ) : activePanel === 'settings' ? (
              <MeetingSettings
                onClose={dismissLocalTool}
                onSave={handleSettingsSave}
              />
            ) : (
              <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden">
                <div className="min-h-0 flex-1 overflow-hidden">
                  <VideoGrid
                    localStream={localStream}
                    screenStream={screenStream}
                    remoteUsers={remoteUsers}
                    user={userData}
                    audioEnabled={audioEnabled}
                    videoEnabled={videoEnabled}
                    isScreenSharing={isScreenSharing}
                  />
                </div>

                {remoteUsers.length === 0 && !inviteCardDismissed && (
                  <div className="absolute bottom-4 left-4 z-20 w-[min(90vw,340px)] rounded-2xl border border-white/10 bg-[#1e1f22]/95 p-4 shadow-2xl backdrop-blur-xl">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-medium text-[#e8eaed]">
                          Your meeting&apos;s ready
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#9aa0a6]">
                          Share this meeting link with others you want in the meeting
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInviteCardDismissed(true)}
                        className="rounded-full p-1 text-[#9aa0a6] transition-colors hover:bg-white/10 hover:text-white"
                        aria-label="Dismiss invite card"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#131314] px-3 py-2">
                      <span className="truncate font-mono text-xs text-[#bdc1c6]">
                        {meetingId}
                      </span>
                      <button
                        type="button"
                        onClick={copyMeetingLink}
                        className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-[#8ab4f8] transition-colors hover:bg-[#8ab4f8]/10"
                      >
                        {copied ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {isChatOpen && (
          <aside className="z-30 flex w-full max-w-sm shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1e1f22] shadow-2xl sm:w-[340px]">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
              <div className="flex items-center gap-2">
                <MessageSquare size={17} className="text-[#8ab4f8]" />
                <h2 className="text-sm font-medium text-[#e8eaed]">
                  In-call messages
                </h2>
              </div>
              <button
                type="button"
                onClick={toggleChat}
                className="rounded-full p-1.5 text-[#9aa0a6] transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Close chat"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mx-3 mt-3 rounded-xl border border-white/5 bg-[#131314] px-3 py-2 text-center text-[11px] leading-relaxed text-[#9aa0a6]">
              Messages can only be seen by people in the call and are deleted when the call ends.
            </div>

            <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <div className="my-auto text-center">
                  <p className="text-sm font-medium text-[#bdc1c6]">
                    No messages yet
                  </p>
                  <p className="mt-1 text-xs text-[#9aa0a6]">
                    Send a message to everyone in the meeting
                  </p>
                </div>
              ) : (
                messages.map((message, index) => {
                  const isOwn = message.senderId === userData.id

                  return (
                    <div
                      key={message.id || `${message.senderId || 'msg'}-${index}`}
                      className={`flex flex-col ${
                        isOwn ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div className="mb-1 flex items-baseline gap-2 px-1">
                        <span className="text-xs font-medium text-[#e8eaed]">
                          {isOwn ? 'You' : message.senderName || 'Participant'}
                        </span>
                        <span className="text-[10px] text-[#9aa0a6]">
                          {message.time || ''}
                        </span>
                      </div>
                      <div
                        className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                          isOwn
                            ? 'rounded-tr-sm bg-[#8ab4f8] font-medium text-[#131314]'
                            : 'rounded-tl-sm border border-white/10 bg-[#282a2c] text-[#e8eaed]'
                        }`}
                      >
                        {message.text || message.message}
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={chatBottomRef} />
            </div>

            <form onSubmit={handleSendMessage} className="p-3 pt-1">
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#282a2c] px-4 py-1.5 focus-within:border-[#8ab4f8] focus-within:ring-1 focus-within:ring-[#8ab4f8]">
                <input
                  name="message"
                  placeholder="Send a message to everyone"
                  autoComplete="off"
                  className="min-w-0 flex-1 bg-transparent py-1.5 text-sm text-[#e8eaed] placeholder-[#9aa0a6] outline-none"
                />
                <button
                  type="submit"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#8ab4f8] transition-colors hover:bg-[#8ab4f8]/15"
                  aria-label="Send message"
                >
                  <Send size={17} />
                </button>
              </div>
            </form>
          </aside>
        )}

        {participantsOpen && (
          <aside className="z-30 flex w-full max-w-sm shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1e1f22] shadow-2xl sm:w-[320px]">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
              <div className="flex items-center gap-2">
                <Users size={17} className="text-[#8ab4f8]" />
                <h2 className="text-sm font-medium text-[#e8eaed]">
                  People ({remoteUsers.length + 1})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setParticipantsOpen(false)}
                className="rounded-full p-1.5 text-[#9aa0a6] transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Close participants"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-3">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#131314] px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#e8eaed]">
                    {userData.name} (You)
                  </p>
                  <p className="text-xs text-[#9aa0a6]">
                    {isHost ? 'Meeting host' : 'Participant'}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-[#bdc1c6]">
                  {audioEnabled ? (
                    <Mic size={15} />
                  ) : (
                    <MicOff size={15} className="text-rose-400" />
                  )}
                  {videoEnabled ? (
                    <Video size={15} />
                  ) : (
                    <VideoOff size={15} className="text-rose-400" />
                  )}
                </div>
              </div>

              {remoteUsers.map(participant => (
                <div
                  key={participant.userId}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-[#131314] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#e8eaed]">
                      {participant.name || 'Participant'}
                    </p>
                    <p className="text-xs text-[#9aa0a6]">
                      {participant.isScreenSharing
                        ? 'Presenting screen'
                        : 'In call'}
                    </p>
                    {isHost && (
                      <p className="mt-1 text-[11px] text-[#8ab4f8]">
                        {screenSharePermissions[participant.userId]
                          ? 'Screen sharing + shared tools allowed'
                          : 'Screen sharing + shared tools blocked'}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[#bdc1c6]">
                    {participant.audioEnabled === false ? (
                      <MicOff size={15} className="text-rose-400" />
                    ) : (
                      <Mic size={15} />
                    )}
                    {participant.videoEnabled === false &&
                    !participant.isScreenSharing ? (
                      <VideoOff size={15} className="text-rose-400" />
                    ) : (
                      <Video size={15} />
                    )}
                    {isHost && (
                      <button
                        type="button"
                        onClick={() =>
                          handleScreenSharePermission(participant.userId)
                        }
                        className={`ml-2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                          screenSharePermissions[participant.userId]
                            ? 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                            : 'bg-[#8ab4f8]/15 text-[#8ab4f8] hover:bg-[#8ab4f8]/25'
                        }`}
                      >
                        {screenSharePermissions[participant.userId]
                          ? 'Revoke'
                          : 'Allow'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}
      </main>

      
{/* Always-visible tools toolbar */}
<div className="fixed bottom-[76px] left-1/2 z-[100] w-[min(96vw,1000px)] -translate-x-1/2">
  <MeetingToolsPanel
    activeTool={activePanel}
    onSelectTool={handleToolSelect}
    isHost={isHost}
    canUseSharedTools={canUseSharedTools}
  />
</div>


      
{/* Main meeting controls */}
<footer className="fixed bottom-3 left-1/2 z-[150] flex max-w-[96vw] -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-[#1e1f22]/95 px-3.5 py-2 shadow-2xl backdrop-blur-xl sm:px-4">
  <span className="hidden px-2 font-mono text-xs text-[#9aa0a6] md:inline">
    {formatDuration(elapsedSeconds)}
  </span>

  <button
    type="button"
    onClick={toggleAudio}
    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
      audioEnabled
        ? 'bg-[#282a2c] text-[#e8eaed] hover:bg-[#36393c]'
        : 'bg-rose-600 text-white hover:bg-rose-700'
    }`}
    title={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
  >
    {audioEnabled ? <Mic size={19} /> : <MicOff size={19} />}
  </button>

  <button
    type="button"
    onClick={toggleVideo}
    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
      videoEnabled
        ? 'bg-[#282a2c] text-[#e8eaed] hover:bg-[#36393c]'
        : 'bg-rose-600 text-white hover:bg-rose-700'
    }`}
    title={videoEnabled ? 'Turn off camera' : 'Turn on camera'}
  >
    {videoEnabled ? <Video size={19} /> : <VideoOff size={19} />}
  </button>

  <button
    type="button"
    onClick={handleToggleScreenShare}
    disabled={!isScreenSharing && !canUseSharedTools}
    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-40 ${
      isScreenSharing
        ? 'bg-[#1e8e3e] text-white'
        : 'bg-[#282a2c] text-[#e8eaed] hover:bg-[#36393c]'
    }`}
    title={isScreenSharing ? 'Stop presenting' : 'Share screen'}
  >
    {isScreenSharing ? <MonitorOff size={19} /> : <MonitorUp size={19} />}
  </button>

  <button
    type="button"
    onClick={handleToggleChat}
    className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
      isChatOpen
        ? 'bg-[#8ab4f8] text-[#131314]'
        : 'bg-[#282a2c] text-[#e8eaed] hover:bg-[#36393c]'
    }`}
    title="In-call messages"
  >
    <MessageSquare size={19} />
    {unreadCount > 0 && !isChatOpen && (
      <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#8ab4f8] px-1 text-[10px] font-bold text-[#131314]">
        {unreadCount}
      </span>
    )}
  </button>

  <button
    type="button"
    onClick={handleToggleParticipants}
    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
      participantsOpen
        ? 'bg-[#8ab4f8] text-[#131314]'
        : 'bg-[#282a2c] text-[#e8eaed] hover:bg-[#36393c]'
    }`}
    title="People"
  >
    <Users size={19} />
  </button>

  <div className="relative z-[160] shrink-0">
    <button
      type="button"
      onClick={() => {
        if (isHost) {
          setLeaveMenuOpen(previous => !previous)
        } else {
          leaveMeeting()
        }
      }}
      className="flex h-11 items-center gap-1.5 rounded-full bg-rose-600 px-4 text-sm font-medium text-white shadow-md hover:bg-rose-700"
      title="Leave call"
    >
      <PhoneOff size={18} />
      {isHost && <MoreVertical size={15} />}
    </button>

    {isHost && leaveMenuOpen && (
      <div className="absolute bottom-[58px] right-0 z-[200] w-56 overflow-hidden rounded-2xl border border-white/10 bg-[#282a2c] p-2 shadow-2xl">
        <button
          type="button"
          onClick={leaveMeeting}
          className="w-full rounded-xl px-3 py-3 text-left text-sm text-[#e8eaed] hover:bg-white/10"
        >
          Leave meeting
        </button>

        <div className="my-1 border-t border-white/10" />

        <button
          type="button"
          onClick={endMeeting}
          className="w-full rounded-xl px-3 py-3 text-left text-sm font-semibold text-rose-400 hover:bg-rose-500/15"
        >
          End meeting for all
        </button>
      </div>
    )}
  </div>
</footer>

    </div>
  )
}

export default MeetingRoom
