
import {
  Crown,
  Mic,
  MicOff,
  Monitor,
  MoreVertical,
  Users,
  Video,
  VideoOff,
  X
} from 'lucide-react'
import { useState } from 'react'

const ParticipantList = ({
  participants = [],
  localUser,
  isHost = false,
  onClose,
  onMuteParticipant,
  onRemoveParticipant
}) => {
  const [menuUser, setMenuUser] = useState(null)

  const normalizedParticipants = participants.map((participant, index) => ({
    ...participant,
    id: participant.id || participant.userId || `participant-${index}`,
    name: participant.name || 'Participant',
    isHost: Boolean(participant.isHost),
    audioEnabled: participant.audioEnabled ?? true,
    videoEnabled: participant.videoEnabled ?? true,
    isScreenSharing: Boolean(participant.isScreenSharing)
  }))

  const currentUserId = localUser?.id

  return (
    <div className="h-full w-full flex flex-col bg-[#171b23] text-white">

      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
        <div>
          <h2 className="font-semibold text-lg flex items-center gap-2">
            <Users size={19} />
            Participants
            <span className="text-sm text-gray-400">
              ({normalizedParticipants.length})
            </span>
          </h2>
          <p className="text-xs text-gray-400">People in this meeting</p>
        </div>

        <button
          onClick={onClose}
          className="p-2 rounded-lg hover:bg-white/10"
          aria-label="Close participants"
        >
          <X size={20} />
        </button>
      </div>

      <div className="p-4 border-b border-white/10">
        <div className="rounded-xl bg-blue-600/10 border border-blue-500/20 p-3">
          <p className="text-sm font-medium text-blue-300">
            In this meeting
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {normalizedParticipants.length} participant(s) connected
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {normalizedParticipants.map(participant => {
          const isCurrentUser = participant.id === currentUserId
          const canManage = isHost && !isCurrentUser

          return (
            <div
              key={participant.id}
              className="relative flex items-center gap-3 rounded-xl p-3 bg-white/[0.04] hover:bg-white/[0.07]"
            >
              <div className="w-11 h-11 shrink-0 rounded-full bg-blue-600/20 flex items-center justify-center text-blue-200 font-semibold">
                {participant.name.charAt(0).toUpperCase()}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium truncate">
                    {participant.name}
                    {isCurrentUser ? ' (You)' : ''}
                  </p>

                  {participant.isHost && (
                    <Crown size={14} className="shrink-0 text-yellow-400" />
                  )}
                </div>

                <div className="flex items-center gap-2 mt-1">
                  {participant.isScreenSharing && (
                    <span className="flex items-center gap-1 text-[10px] text-green-400">
                      <Monitor size={12} />
                      Sharing
                    </span>
                  )}

                  {participant.isHost && (
                    <span className="text-[10px] text-yellow-400">Host</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 text-gray-400">
                {participant.audioEnabled
                  ? <Mic size={16} className="text-green-400" />
                  : <MicOff size={16} className="text-red-400" />
                }

                {participant.videoEnabled
                  ? <Video size={16} className="text-green-400" />
                  : <VideoOff size={16} className="text-red-400" />
                }

                {canManage && (
                  <button
                    onClick={() => setMenuUser(
                      menuUser === participant.id ? null : participant.id
                    )}
                    className="p-1 rounded-lg hover:bg-white/10"
                    aria-label={`Manage ${participant.name}`}
                  >
                    <MoreVertical size={17} />
                  </button>
                )}
              </div>

              {menuUser === participant.id && (
                <div className="absolute right-3 top-14 z-20 w-48 rounded-xl bg-[#303744] border border-white/10 p-2 shadow-xl">
                  <button
                    onClick={() => {
                      onMuteParticipant?.(participant.id)
                      setMenuUser(null)
                    }}
                    className="w-full text-left p-2 rounded-lg text-sm hover:bg-white/10"
                  >
                    Mute participant
                  </button>

                  <button
                    onClick={() => {
                      onRemoveParticipant?.(participant.id)
                      setMenuUser(null)
                    }}
                    className="w-full text-left p-2 rounded-lg text-sm text-red-400 hover:bg-white/10"
                  >
                    Remove participant
                  </button>
                </div>
              )}
            </div>
          )
        })}

        {normalizedParticipants.length === 0 && (
          <div className="py-12 text-center text-gray-400">
            <Users size={35} className="mx-auto mb-3 opacity-50" />
            <p className="text-sm">No participants found</p>
          </div>
        )}
      </div>

      <div className="border-t border-white/10 p-4">
        <p className="text-xs text-gray-500 text-center">
          Participant controls are managed by the meeting host.
        </p>
      </div>
    </div>
  )
}

export default ParticipantList
