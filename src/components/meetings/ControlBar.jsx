
import {
    MessageSquare,
    Mic,
    MicOff,
    MonitorOff,
    MonitorUp,
    MoreHorizontal,
    PhoneOff,
    Users,
    Video,
    VideoOff,
    Wrench,
    X
} from 'lucide-react'
import { useState } from 'react'

const ControlBar = ({
  roomId,
  audioEnabled,
  videoEnabled,
  onToggleAudio,
  onToggleVideo,
  onToggleChat,
  onToggleParticipants,
  onToggleTools,
  isChatOpen,
  isParticipantsOpen,
  isToolsOpen,
  unreadCount = 0,
  participantCount = 1,
  isHost = false,
  onLeave,
  onEndMeeting,
  isScreenSharing = false,
  onStartScreenShare,
  onStopScreenShare
}) => {
  const [showMore, setShowMore] = useState(false)
  const [showEndConfirm, setShowEndConfirm] = useState(false)

  const handleScreenShare = async () => {
    try {
      if (isScreenSharing) {
        await onStopScreenShare?.()
      } else {
        await onStartScreenShare?.()
      }
    } catch (error) {
      console.error('Screen sharing error:', error)
    }
  }

  const handleLeave = () => {
    setShowMore(false)
    onLeave?.()
  }

  const handleEndMeeting = () => {
    setShowEndConfirm(false)
    setShowMore(false)
    onEndMeeting?.()
  }

  const ControlButton = ({
    icon: Icon,
    label,
    onClick,
    active = false,
    danger = false,
    badge,
    disabled = false
  }) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`relative flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${
        danger
          ? 'bg-red-600 text-white hover:bg-red-700'
          : active
            ? 'bg-blue-600 text-white hover:bg-blue-700'
            : 'bg-[#303136] text-white hover:bg-[#45464d]'
      }`}
    >
      <Icon size={21} />
      {badge > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-bold text-white">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </button>
  )

  return (
    <>
      <div className="fixed bottom-0 left-0 z-40 w-full border-t border-white/10 bg-[#202124] px-3 py-3 text-white shadow-2xl sm:px-5">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
          <div className="hidden min-w-0 flex-1 sm:block">
            <p className="truncate text-sm font-semibold text-white">
              ConnectMeet
            </p>
            <p className="truncate text-xs text-gray-400">
              Meeting ID: {roomId || 'Meeting'}
            </p>
          </div>

          <div className="flex flex-1 items-center justify-center gap-2 sm:gap-3">
            <ControlButton
              icon={audioEnabled ? Mic : MicOff}
              label={audioEnabled ? 'Turn off microphone' : 'Turn on microphone'}
              onClick={onToggleAudio}
              active={!audioEnabled}
            />

            <ControlButton
              icon={videoEnabled ? Video : VideoOff}
              label={videoEnabled ? 'Turn off camera' : 'Turn on camera'}
              onClick={onToggleVideo}
              active={!videoEnabled}
            />

            <div className="hidden sm:block">
              <ControlButton
                icon={isScreenSharing ? MonitorOff : MonitorUp}
                label={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
                onClick={handleScreenShare}
                active={isScreenSharing}
              />
            </div>

            <div className="hidden sm:block">
              <ControlButton
                icon={MessageSquare}
                label="Chat"
                onClick={onToggleChat}
                active={isChatOpen}
                badge={unreadCount}
              />
            </div>

            <div className="hidden sm:block">
              <ControlButton
                icon={Users}
                label="Participants"
                onClick={onToggleParticipants}
                active={isParticipantsOpen}
                badge={participantCount}
              />
            </div>

            <div className="hidden sm:block">
              <ControlButton
                icon={Wrench}
                label="Meeting tools"
                onClick={onToggleTools}
                active={isToolsOpen}
              />
            </div>

            <ControlButton
              icon={PhoneOff}
              label="Leave meeting"
              onClick={handleLeave}
              danger
            />

            <div className="relative sm:hidden">
              <ControlButton
                icon={showMore ? X : MoreHorizontal}
                label="More controls"
                onClick={() => setShowMore(!showMore)}
                active={showMore}
              />

              {showMore && (
                <div className="absolute bottom-16 right-0 flex w-60 flex-col gap-2 rounded-xl border border-white/10 bg-[#303136] p-3 shadow-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      handleScreenShare()
                      setShowMore(false)
                    }}
                    className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm hover:bg-white/10"
                  >
                    {isScreenSharing ? <MonitorOff size={19} /> : <MonitorUp size={19} />}
                    {isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleChat?.()
                      setShowMore(false)
                    }}
                    className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm hover:bg-white/10"
                  >
                    <MessageSquare size={19} />
                    Chat
                    {unreadCount > 0 && (
                      <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleParticipants?.()
                      setShowMore(false)
                    }}
                    className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm hover:bg-white/10"
                  >
                    <Users size={19} />
                    Participants ({participantCount})
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleTools?.()
                      setShowMore(false)
                    }}
                    className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm hover:bg-white/10"
                  >
                    <Wrench size={19} />
                    Meeting tools
                  </button>

                  {isHost && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowEndConfirm(true)
                        setShowMore(false)
                      }}
                      className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-red-400 hover:bg-red-500/10"
                    >
                      <PhoneOff size={19} />
                      End meeting for everyone
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="hidden flex-1 justify-end sm:flex">
            {isHost && (
              <button
                type="button"
                onClick={() => setShowEndConfirm(true)}
                className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                End meeting
              </button>
            )}
          </div>
        </div>
      </div>

      {showEndConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#292a2f] p-6 text-white shadow-2xl">
            <h2 className="text-lg font-semibold">
              End meeting for everyone?
            </h2>
            <p className="mt-2 text-sm text-gray-400">
              All participants will be disconnected from this meeting.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowEndConfirm(false)}
                className="rounded-lg bg-[#45464d] px-4 py-2 text-sm hover:bg-[#55565e]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleEndMeeting}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold hover:bg-red-700"
              >
                End meeting
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default ControlBar
