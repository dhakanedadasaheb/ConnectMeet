import { useCallback, useEffect, useRef, useState } from "react"

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8080/ws"

const ICE_SERVERS = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" }
    ]
}

const useWebRTC = (roomId, user, getToken, onMeetingEnded, enabled = true) => {
    const [localStream, setLocalStream] = useState(null)
    const [screenStream, setScreenStream] = useState(null)
    const [remoteUsers, setRemoteUsers] = useState([])
    const [audioEnabled, setAudioEnabled] = useState(true)
    const [videoEnabled, setVideoEnabled] = useState(true)
    const [isScreenSharing, setIsScreenSharing] = useState(false)
    const [mediaError, setMediaError] = useState("")

    const socketRef = useRef(null)
    const localStreamRef = useRef(null)
    const screenStreamRef = useRef(null)
    const peersRef = useRef(new Map())
    const remoteStreamsRef = useRef(new Map())
    const pendingCandidatesRef = useRef(new Map())
    const onMeetingEndedRef = useRef(onMeetingEnded)
    const userIdRef = useRef(user?.id)
    const audioEnabledRef = useRef(true)
    const videoEnabledRef = useRef(true)
    const screenSharingRef = useRef(false)
    const mountedRef = useRef(false)

    useEffect(() => {
        onMeetingEndedRef.current = onMeetingEnded
    }, [onMeetingEnded])

    useEffect(() => {
        userIdRef.current = user?.id
    }, [user?.id])

    const sendSignal = useCallback((data) => {
        const socket = socketRef.current

        if (!socket || socket.readyState !== WebSocket.OPEN) {
            return false
        }

        try {
            socket.send(JSON.stringify({
                ...data,
                meetingId: roomId
            }))
            return true
        } catch (error) {
            console.error("Signaling send error:", error)
            return false
        }
    }, [roomId])

    const updateRemote = useCallback((userId, changes) => {
        if (!userId || userId === userIdRef.current) return

        setRemoteUsers(previous => {
            const index = previous.findIndex(
                participant => participant.userId === userId
            )

            if (index === -1) {
                return [...previous, {
                    userId,
                    name: "Participant",
                    stream: remoteStreamsRef.current.get(userId) || null,
                    streamVersion: 0,
                    audioEnabled: true,
                    videoEnabled: true,
                    isScreenSharing: false,
                    ...changes
                }]
            }

            return previous.map(participant =>
                participant.userId === userId
                    ? { ...participant, ...changes }
                    : participant
            )
        })
    }, [])

    const removePeer = useCallback((userId) => {
        const peer = peersRef.current.get(userId)

        if (peer) {
            peer.ontrack = null
            peer.onicecandidate = null
            peer.onconnectionstatechange = null
            peer.oniceconnectionstatechange = null
            peer.close()
            peersRef.current.delete(userId)
        }

        pendingCandidatesRef.current.delete(userId)
        remoteStreamsRef.current.delete(userId)

        setRemoteUsers(previous =>
            previous.filter(participant => participant.userId !== userId)
        )
    }, [])

    const getVideoSender = useCallback((peer) => {
        const videoSender = peer.getSenders().find(
            sender => sender.track?.kind === "video"
        )
        if (videoSender) return videoSender

        const videoTransceiver = peer.getTransceivers().find(
            transceiver =>
                transceiver.sender?.track?.kind === "video" ||
                transceiver.receiver?.track?.kind === "video"
        )
        return videoTransceiver?.sender || null
    }, [])

    const addPendingCandidates = useCallback(async (userId, peer) => {
        const candidates = pendingCandidatesRef.current.get(userId) || []

        pendingCandidatesRef.current.delete(userId)

        for (const candidate of candidates) {
            try {
                await peer.addIceCandidate(
                    new RTCIceCandidate(candidate)
                )
            } catch (error) {
                console.error("Pending ICE error:", error)
            }
        }
    }, [])

    const createOffer = useCallback(async (userId, name) => {
        const peer = createPeer(userId, name)

        if (!peer || peer.signalingState !== "stable") return

        try {
            const offer = await peer.createOffer()
            await peer.setLocalDescription(offer)

            sendSignal({
                type: "offer",
                targetId: userId,
                offer: peer.localDescription
            })
        } catch (error) {
            console.error("Create offer error:", error)
        }
    }, [sendSignal])

    const createPeer = useCallback((userId, name) => {
        if (!userId || userId === userIdRef.current) return null

        const existingPeer = peersRef.current.get(userId)

        if (existingPeer) return existingPeer

        const peer = new RTCPeerConnection(ICE_SERVERS)

        peersRef.current.set(userId, peer)

        const stream = localStreamRef.current
        const activeScreenTrack =
            screenStreamRef.current?.getVideoTracks()[0] || null

        if (stream) {
            stream.getTracks().forEach(track => {
                if (track.kind === "video" && activeScreenTrack) {
                    peer.addTrack(activeScreenTrack, screenStreamRef.current)
                } else {
                    peer.addTrack(track, stream)
                }
            })
        } else if (activeScreenTrack) {
            peer.addTrack(activeScreenTrack, screenStreamRef.current)
        }

        if (!getVideoSender(peer)) {
            peer.addTransceiver("video", { direction: "sendrecv" })
        }

        peer.onicecandidate = event => {
            if (event.candidate) {
                sendSignal({
                    type: "ice-candidate",
                    targetId: userId,
                    candidate: event.candidate
                })
            }
        }

        peer.ontrack = event => {
            let remoteStream = remoteStreamsRef.current.get(userId)

            if (!remoteStream) {
                remoteStream = event.streams?.[0] || new MediaStream()
                remoteStreamsRef.current.set(userId, remoteStream)
            }

            if (event.track.kind === "video") {
                remoteStream.getVideoTracks().forEach(existingTrack => {
                    if (existingTrack.id !== event.track.id) {
                        remoteStream.removeTrack(existingTrack)
                    }
                })
            }

            if (!remoteStream.getTracks().some(
                track => track.id === event.track.id
            )) {
                remoteStream.addTrack(event.track)
            }

            updateRemote(userId, {
                name: name || "Participant",
                stream: remoteStream,
                streamVersion: Date.now()
            })

            event.track.onunmute = () => {
                updateRemote(userId, {
                    name: name || "Participant",
                    stream: remoteStream,
                    streamVersion: Date.now()
                })
            }

            event.track.onended = () => {
                updateRemote(userId, {
                    name: name || "Participant",
                    stream: remoteStream,
                    streamVersion: Date.now()
                })
            }
        }

        peer.onconnectionstatechange = () => {
            console.log(
                "Peer connection:",
                userId,
                peer.connectionState
            )

            if (peer.connectionState === "failed") {
                console.error("Peer connection failed:", userId)
                removePeer(userId)
            }

            if (peer.connectionState === "closed") {
                removePeer(userId)
            }
        }

        peer.oniceconnectionstatechange = () => {
            console.log(
                "ICE connection:",
                userId,
                peer.iceConnectionState
            )
        }

        updateRemote(userId, {
            name: name || "Participant"
        })

        return peer
    }, [sendSignal, updateRemote, removePeer, getVideoSender])

    const handleSignal = useCallback(async (message) => {
        const senderId = message.senderId

        if (message.type === "meeting-ended") {
            onMeetingEndedRef.current?.()
            return
        }

        if (
            message.type === "participants" ||
            message.type === "participant-list"
        ) {
            const participants = message.participants || []

            for (const participant of participants) {
                const participantId =
                    participant.userId || participant.id

                if (
                    !participantId ||
                    participantId === userIdRef.current
                ) {
                    continue
                }

                updateRemote(participantId, {
                    name: participant.name || "Participant"
                })

                if (
                    String(userIdRef.current).localeCompare(
                        String(participantId)
                    ) < 0
                ) {
                    await createOffer(
                        participantId,
                        participant.name
                    )
                } else {
                    createPeer(
                        participantId,
                        participant.name
                    )
                }
            }

            return
        }

        if (!senderId || senderId === userIdRef.current) return

        if (message.type === "participant-joined") {
            updateRemote(senderId, {
                name: message.name || "Participant"
            })

            if (
                String(userIdRef.current).localeCompare(
                    String(senderId)
                ) < 0
            ) {
                await createOffer(senderId, message.name)
            } else {
                createPeer(senderId, message.name)
            }

            return
        }

        if (message.type === "participant-left") {
            removePeer(senderId)
            return
        }

        if (
            message.targetId &&
            String(message.targetId) !== String(userIdRef.current)
        ) {
            return
        }

        if (message.type === "offer") {
            const peer = createPeer(senderId, message.name)

            if (!peer || !message.offer) return

            try {
                if (peer.signalingState !== "stable") {
                    await peer.setLocalDescription({
                        type: "rollback"
                    })
                }

                await peer.setRemoteDescription(
                    new RTCSessionDescription(message.offer)
                )

                await addPendingCandidates(senderId, peer)

                const answer = await peer.createAnswer()

                await peer.setLocalDescription(answer)

                sendSignal({
                    type: "answer",
                    targetId: senderId,
                    answer: peer.localDescription
                })
            } catch (error) {
                console.error("Handle offer error:", error)
            }

            return
        }

        if (message.type === "answer") {
            const peer = peersRef.current.get(senderId)

            if (!peer || !message.answer) return

            try {
                await peer.setRemoteDescription(
                    new RTCSessionDescription(message.answer)
                )

                await addPendingCandidates(senderId, peer)
            } catch (error) {
                console.error("Handle answer error:", error)
            }

            return
        }

        if (message.type === "ice-candidate") {
            if (!message.candidate) return

            const peer = peersRef.current.get(senderId)

            if (!peer || !peer.remoteDescription) {
                const pending =
                    pendingCandidatesRef.current.get(senderId) || []

                pending.push(message.candidate)
                pendingCandidatesRef.current.set(senderId, pending)
                return
            }

            try {
                await peer.addIceCandidate(
                    new RTCIceCandidate(message.candidate)
                )
            } catch (error) {
                console.error("Add ICE candidate error:", error)
            }

            return
        }

        if (message.type === "participant-media") {
            updateRemote(senderId, {
                audioEnabled: message.audioEnabled ?? true,
                videoEnabled: message.videoEnabled ?? true,
                isScreenSharing: message.isScreenSharing ?? false
            })
        }
    }, [
        createPeer,
        createOffer,
        removePeer,
        sendSignal,
        updateRemote,
        addPendingCandidates
    ])

    useEffect(() => {
        if (!enabled || !roomId || !user?.id || !getToken) return

        let cancelled = false
        let socket = null

        mountedRef.current = true

        const startMeeting = async () => {
            try {
                let stream

                if (!navigator.mediaDevices?.getUserMedia) {
                    throw new Error(
                        "Camera and microphone are not supported"
                    )
                }

                try {
                    stream = await navigator.mediaDevices.getUserMedia({
                        audio: true,
                        video: {
                            width: { ideal: 1280 },
                            height: { ideal: 720 },
                            frameRate: { ideal: 30 }
                        }
                    })
                    setMediaError("")
                } catch (error) {
                    console.warn("Camera access error:", error)

                    setMediaError(
                        "Camera unavailable. Trying microphone only."
                    )

                    stream = await navigator.mediaDevices.getUserMedia({
                        audio: true,
                        video: false
                    })
                }

                if (cancelled) {
                    stream.getTracks().forEach(track => track.stop())
                    return
                }

                localStreamRef.current = stream
                setLocalStream(stream)

                const hasAudio = stream.getAudioTracks().length > 0
                const hasVideo = stream.getVideoTracks().length > 0

                audioEnabledRef.current = hasAudio
                videoEnabledRef.current = hasVideo

                setAudioEnabled(hasAudio)
                setVideoEnabled(hasVideo)

                const token = await getToken()

                if (!token) {
                    throw new Error("Authentication token unavailable")
                }

                if (cancelled) {
                    stream.getTracks().forEach(track => track.stop())
                    return
                }

                socket = new WebSocket(
                    `${WS_URL}?token=${encodeURIComponent(token)}`
                )

                socketRef.current = socket

                socket.onopen = () => {
                    if (cancelled) {
                        socket.close()
                        return
                    }

                    socket.send(JSON.stringify({
                        type: "join",
                        meetingId: roomId,
                        name: user.fullName ||
                            user.firstName ||
                            "Participant"
                    }))
                }

                socket.onmessage = event => {
                    if (cancelled) return

                    try {
                        const message = JSON.parse(event.data)

                        if (message.type === "error") {
                            console.error(
                                "WebSocket server error:",
                                message.message
                            )
                            return
                        }

                        handleSignal(message)
                    } catch (error) {
                        console.error(
                            "Signaling message error:",
                            error
                        )
                    }
                }

                socket.onerror = error => {
                    console.error("WebSocket error:", error)
                }

                socket.onclose = event => {
                    if (!cancelled) {
                        console.error(
                            "WebSocket disconnected:",
                            event.code,
                            event.reason
                        )
                    }
                }
            } catch (error) {
                console.error("Meeting startup error:", error)

                if (!cancelled) {
                    setMediaError(
                        error.message || "Unable to start meeting"
                    )
                }
            }
        }

        startMeeting()

        return () => {
            cancelled = true
            mountedRef.current = false

            const activeSocket = socketRef.current

            if (activeSocket) {
                activeSocket.onopen = null
                activeSocket.onmessage = null
                activeSocket.onerror = null
                activeSocket.onclose = null

                if (activeSocket.readyState === WebSocket.OPEN) {
                    activeSocket.send(JSON.stringify({
                        type: "leave",
                        meetingId: roomId
                    }))
                }

                if (
                    activeSocket.readyState === WebSocket.OPEN ||
                    activeSocket.readyState === WebSocket.CONNECTING
                ) {
                    activeSocket.close()
                }

                socketRef.current = null
            }

            peersRef.current.forEach(peer => peer.close())
            peersRef.current.clear()

            remoteStreamsRef.current.clear()
            pendingCandidatesRef.current.clear()

            localStreamRef.current?.getTracks().forEach(track => {
                track.stop()
            })

            screenStreamRef.current?.getTracks().forEach(track => {
                track.stop()
            })

            localStreamRef.current = null
            screenStreamRef.current = null

            screenSharingRef.current = false
            audioEnabledRef.current = true
            videoEnabledRef.current = true

            setLocalStream(null)
            setScreenStream(null)
            setRemoteUsers([])
            setIsScreenSharing(false)
        }
    }, [
        enabled,
        roomId,
        user?.id,
        user?.fullName,
        user?.firstName,
        getToken,
        handleSignal
    ])

    const toggleAudio = useCallback(() => {
        const tracks =
            localStreamRef.current?.getAudioTracks() || []

        if (!tracks.length) {
            setMediaError("Microphone is not available")
            return
        }

        const next = !audioEnabledRef.current

        tracks.forEach(track => {
            track.enabled = next
        })

        audioEnabledRef.current = next
        setAudioEnabled(next)

        sendSignal({
            type: "participant-media",
            audioEnabled: next,
            videoEnabled: videoEnabledRef.current,
            isScreenSharing: screenSharingRef.current
        })
    }, [sendSignal])

    const toggleVideo = useCallback(() => {
        const tracks =
            localStreamRef.current?.getVideoTracks() || []

        if (!tracks.length) {
            setMediaError("Camera is not available")
            return
        }

        const next = !videoEnabledRef.current

        tracks.forEach(track => {
            track.enabled = next
        })

        videoEnabledRef.current = next
        setVideoEnabled(next)

        sendSignal({
            type: "participant-media",
            audioEnabled: audioEnabledRef.current,
            videoEnabled: next,
            isScreenSharing: screenSharingRef.current
        })
    }, [sendSignal])

    const stopScreenShare = useCallback(async () => {
        const screenStreamCurrent = screenStreamRef.current

        if (!screenSharingRef.current && !screenStreamCurrent) return

        const cameraTrack =
            localStreamRef.current?.getVideoTracks()[0] || null

        const restoreTasks = []

        peersRef.current.forEach(peer => {
            const sender = getVideoSender(peer)

            if (sender) {
                restoreTasks.push(
                    sender.replaceTrack(cameraTrack).catch(error => {
                        console.error("Camera restore error:", error)
                    })
                )
            }
        })

        await Promise.all(restoreTasks)

        if (cameraTrack) {
            cameraTrack.enabled = videoEnabledRef.current
        }

        if (screenStreamCurrent) {
            screenStreamCurrent.getTracks().forEach(track => {
                track.onended = null
                track.stop()
            })
        }

        screenStreamRef.current = null
        screenSharingRef.current = false
        setScreenStream(null)
        setIsScreenSharing(false)

        sendSignal({
            type: "participant-media",
            audioEnabled: audioEnabledRef.current,
            videoEnabled: videoEnabledRef.current,
            isScreenSharing: false
        })
    }, [sendSignal, getVideoSender])

    const startScreenShare = useCallback(async () => {
        let displayStream = null

        try {
            if (!navigator.mediaDevices?.getDisplayMedia) {
                throw new Error("Screen sharing is not supported")
            }

            if (screenSharingRef.current) return

            displayStream =
                await navigator.mediaDevices.getDisplayMedia({
                    video: {
                        frameRate: { ideal: 15, max: 30 }
                    },
                    audio: false
                })

            const screenTrack = displayStream.getVideoTracks()[0]

            if (!screenTrack) {
                throw new Error("Screen video track unavailable")
            }

            screenStreamRef.current = displayStream
            setScreenStream(displayStream)

            let needsRenegotiation = false
            const replacements = []

            for (const [peerId, peer] of peersRef.current.entries()) {
                let sender = getVideoSender(peer)

                if (!sender) {
                    sender = peer.addTransceiver("video", {
                        direction: "sendrecv"
                    }).sender
                    needsRenegotiation = true
                }

                replacements.push(
                    sender.replaceTrack(screenTrack).catch(error => {
                        console.error("Screen replaceTrack error for", peerId, error)
                    })
                )
            }

            await Promise.all(replacements)

            if (needsRenegotiation) {
                for (const [peerId, peer] of peersRef.current.entries()) {
                    if (peer.signalingState === "stable") {
                        const offer = await peer.createOffer()
                        await peer.setLocalDescription(offer)
                        sendSignal({
                            type: "offer",
                            targetId: peerId,
                            offer: peer.localDescription
                        })
                    }
                }
            }

            screenSharingRef.current = true
            setIsScreenSharing(true)
            setMediaError("")

            sendSignal({
                type: "participant-media",
                audioEnabled: audioEnabledRef.current,
                videoEnabled: videoEnabledRef.current,
                isScreenSharing: true
            })

            screenTrack.onended = () => {
                stopScreenShare()
            }
        } catch (error) {
            console.error("Screen sharing error:", error)

            if (displayStream) {
                const cameraTrack =
                    localStreamRef.current?.getVideoTracks()[0] || null

                const restoreTasks = []

                peersRef.current.forEach(peer => {
                    const sender = getVideoSender(peer)

                    if (sender) {
                        restoreTasks.push(
                            sender.replaceTrack(cameraTrack).catch(
                                restoreError => {
                                    console.error(
                                        "Camera restore error:",
                                        restoreError
                                    )
                                }
                            )
                        )
                    }
                })

                await Promise.all(restoreTasks)

                displayStream.getTracks().forEach(track => {
                    track.stop()
                })
            }

            screenStreamRef.current = null
            screenSharingRef.current = false
            setScreenStream(null)
            setIsScreenSharing(false)

            setMediaError(
                error.message || "Unable to share screen"
            )
        }
    }, [sendSignal, stopScreenShare, getVideoSender])

    return {
        localStream,
        screenStream,
        remoteUsers,
        audioEnabled,
        videoEnabled,
        isScreenSharing,
        mediaError,
        startScreenShare,
        stopScreenShare,
        toggleAudio,
        toggleVideo
    }
}

export default useWebRTC