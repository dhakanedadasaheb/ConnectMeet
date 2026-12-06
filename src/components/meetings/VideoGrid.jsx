import React from "react"
import VideoTile from "./VideoTile"

const VideoGrid = ({
    localStream,
    screenStream = null,
    remoteUsers = [],
    user,
    audioEnabled = true,
    videoEnabled = true,
    isScreenSharing = false,
    showLocal = true
}) => {
    const activeLocalStream =
        isScreenSharing && screenStream ? screenStream : localStream

    const localParticipant = showLocal
        ? {
              userId: user?.id || "local-user",
              name: user?.fullName || user?.firstName || "You",
              stream: activeLocalStream,
              streamVersion: activeLocalStream?.id || "local",
              audioEnabled,
              videoEnabled,
              isScreenSharing,
              isLocal: true
          }
        : null

    const allParticipants = [
        ...(localParticipant ? [localParticipant] : []),
        ...remoteUsers.map(participant => ({
            ...participant,
            isLocal: false
        }))
    ]

    if (allParticipants.length === 0) return null

    const presenter =
        remoteUsers.find(p => p.isScreenSharing) ||
        (isScreenSharing && localParticipant ? localParticipant : null)

    if (presenter) {
        const stripParticipants = allParticipants.filter(
            p => p.userId !== presenter.userId
        )

        return (
            <div className="flex h-full min-h-0 w-full flex-col gap-3 overflow-hidden lg:flex-row">
                {/* Main Stage for Shared Screen */}
                <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-2xl bg-black">
                    <VideoTile
                        key={`stage-${presenter.userId}`}
                        stream={presenter.stream}
                        streamVersion={presenter.streamVersion || 0}
                        name={presenter.name}
                        muted={Boolean(presenter.isLocal)}
                        audioEnabled={presenter.audioEnabled}
                        videoEnabled={presenter.videoEnabled}
                        isScreenSharing={true}
                        isLocal={Boolean(presenter.isLocal)}
                        featured={true}
                    />
                </div>

                {/* Participant Camera Filmstrip */}
                {stripParticipants.length > 0 && (
                    <div className="flex h-32 shrink-0 gap-2.5 overflow-x-auto lg:h-full lg:w-60 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden">
                        {stripParticipants.map((participant, index) => (
                            <div
                                key={participant.userId || index}
                                className="h-full w-44 shrink-0 overflow-hidden lg:h-36 lg:w-full"
                            >
                                <VideoTile
                                    stream={
                                        participant.isLocal
                                            ? localStream
                                            : participant.stream
                                    }
                                    streamVersion={participant.streamVersion || 0}
                                    name={participant.name}
                                    muted={Boolean(participant.isLocal)}
                                    audioEnabled={participant.audioEnabled}
                                    videoEnabled={participant.videoEnabled}
                                    isScreenSharing={false}
                                    isLocal={Boolean(participant.isLocal)}
                                />
                            </div>
                        ))}
                    </div>
                )}
            </div>
        )
    }

    const columns =
        allParticipants.length === 1
            ? "grid-cols-1"
            : allParticipants.length === 2
              ? "grid-cols-1 md:grid-cols-2"
              : allParticipants.length <= 4
                ? "grid-cols-1 sm:grid-cols-2"
                : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"

    return (
        <div className={`grid h-full min-h-0 w-full ${columns} auto-rows-fr gap-3 overflow-hidden`}>
            {allParticipants.map((participant, index) => (
                <div key={participant.userId || index} className="min-h-0 min-w-0 overflow-hidden">
                    <VideoTile
                        stream={participant.stream}
                        streamVersion={participant.streamVersion || 0}
                        name={participant.name}
                        muted={Boolean(participant.isLocal)}
                        audioEnabled={participant.audioEnabled}
                        videoEnabled={participant.videoEnabled}
                        isScreenSharing={participant.isScreenSharing}
                        isLocal={Boolean(participant.isLocal)}
                    />
                </div>
            ))}
        </div>
    )
}

export default VideoGrid