
import { useCallback, useEffect, useRef, useState } from 'react'

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8080/ws'

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
}

const AUDIO_CONSTRAINTS = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
  sampleRate: { ideal: 48000 },
  channelCount: { ideal: 1 }
}

const VIDEO_CONSTRAINTS = {
  width: { ideal: 1280 },
  height: { ideal: 720 },
  frameRate: { ideal: 30 }
}

const useWebRTC = (
  roomId,
  user,
  getToken,
  onMeetingEnded,
  enabled = true,
  isHost = false
) => {
  const [localStream, setLocalStream] = useState(null)
  const [screenStream, setScreenStream] = useState(null)
  const [remoteUsers, setRemoteUsers] = useState([])
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [videoEnabled, setVideoEnabled] = useState(true)
  const [isScreenSharing, setIsScreenSharing] = useState(false)
  const [canScreenShare, setCanScreenShare] = useState(Boolean(isHost))
  const [screenSharePermissions, setScreenSharePermissions] = useState({})
  const [mediaError, setMediaError] = useState('')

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
  const screenStartRef = useRef(false)
  const canScreenShareRef = useRef(Boolean(isHost))
  const isHostRef = useRef(Boolean(isHost))
  const stopScreenShareRef = useRef(null)

  useEffect(() => {
    onMeetingEndedRef.current = onMeetingEnded
  }, [onMeetingEnded])

  useEffect(() => {
    userIdRef.current = user?.id
  }, [user?.id])

  useEffect(() => {
    isHostRef.current = Boolean(isHost)

    if (isHost) {
      canScreenShareRef.current = true
      setCanScreenShare(true)
    }
  }, [isHost])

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
      console.error('Signaling send error:', error)
      return false
    }
  }, [roomId])

  const updateRemote = useCallback((userId, changes) => {
    if (!userId || String(userId) === String(userIdRef.current)) return

    setRemoteUsers(previous => {
      const index = previous.findIndex(
        participant => String(participant.userId) === String(userId)
      )

      if (index === -1) {
        return [
          ...previous,
          {
            userId,
            name: 'Participant',
            stream: remoteStreamsRef.current.get(userId) || null,
            streamVersion: 0,
            audioEnabled: true,
            videoEnabled: true,
            isScreenSharing: false,
            ...changes
          }
        ]
      }

      return previous.map(participant =>
        String(participant.userId) === String(userId)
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
      previous.filter(
        participant => String(participant.userId) !== String(userId)
      )
    )
  }, [])

  const getVideoSender = useCallback(peer => {
    return (
      peer.getSenders().find(sender => sender.track?.kind === 'video') ||
      peer.getTransceivers().find(
        transceiver => transceiver.receiver?.track?.kind === 'video'
      )?.sender ||
      null
    )
  }, [])

  const addPendingCandidates = useCallback(async (userId, peer) => {
    const candidates = pendingCandidatesRef.current.get(userId) || []
    pendingCandidatesRef.current.delete(userId)

    for (const candidate of candidates) {
      try {
        await peer.addIceCandidate(new RTCIceCandidate(candidate))
      } catch (error) {
        console.error('Pending ICE error:', error)
      }
    }
  }, [])

  const createPeer = useCallback((userId, name) => {
    if (!userId || String(userId) === String(userIdRef.current)) {
      return null
    }

    const existingPeer = peersRef.current.get(userId)

    if (
      existingPeer &&
      existingPeer.connectionState !== 'closed' &&
      existingPeer.connectionState !== 'failed'
    ) {
      return existingPeer
    }

    if (existingPeer) {
      existingPeer.close()
      peersRef.current.delete(userId)
    }

    const peer = new RTCPeerConnection(ICE_SERVERS)
    peersRef.current.set(userId, peer)

    const stream = localStreamRef.current
    const screenTrack = screenStreamRef.current?.getVideoTracks()[0]

    if (stream) {
      stream.getAudioTracks().forEach(track => {
        peer.addTrack(track, stream)
      })

      if (screenTrack && screenStreamRef.current) {
        peer.addTrack(screenTrack, screenStreamRef.current)
      } else {
        stream.getVideoTracks().forEach(track => {
          peer.addTrack(track, stream)
        })
      }
    }

    if (!peer.getTransceivers().some(
      transceiver => transceiver.sender?.track?.kind === 'video' ||
        transceiver.receiver?.track?.kind === 'video'
    )) {
      peer.addTransceiver('video', { direction: 'sendrecv' })
    }

    peer.onicecandidate = event => {
      if (event.candidate) {
        sendSignal({
          type: 'ice-candidate',
          targetId: userId,
          candidate: event.candidate
        })
      }
    }

    peer.ontrack = event => {
      let remoteStream = remoteStreamsRef.current.get(userId)

      if (!remoteStream) {
        remoteStream = new MediaStream()
        remoteStreamsRef.current.set(userId, remoteStream)
      }

      const incomingTrack = event.track

      const existingTrack = remoteStream
        .getTracks()
        .find(track => track.kind === incomingTrack.kind)

      if (existingTrack && existingTrack.id !== incomingTrack.id) {
        remoteStream.removeTrack(existingTrack)
      }

      if (!remoteStream.getTracks().some(
        track => track.id === incomingTrack.id
      )) {
        remoteStream.addTrack(incomingTrack)
      }

      const updateStream = () => {
        updateRemote(userId, {
          name: name || 'Participant',
          stream: remoteStream,
          streamVersion: Date.now()
        })
      }

      incomingTrack.onunmute = updateStream
      incomingTrack.onmute = updateStream
      incomingTrack.onended = updateStream

      updateStream()
    }

    peer.onconnectionstatechange = () => {
      console.log('Peer connection:', userId, peer.connectionState)

      if (
        peer.connectionState === 'failed' ||
        peer.connectionState === 'closed'
      ) {
        removePeer(userId)
      }
    }

    peer.oniceconnectionstatechange = () => {
      console.log('ICE connection:', userId, peer.iceConnectionState)
    }

    updateRemote(userId, { name: name || 'Participant' })

    return peer
  }, [sendSignal, updateRemote, removePeer])

  const createOffer = useCallback(async (userId, name) => {
    const peer = createPeer(userId, name)

    if (!peer || peer.signalingState !== 'stable') return

    try {
      const offer = await peer.createOffer()
      await peer.setLocalDescription(offer)

      sendSignal({
        type: 'offer',
        targetId: userId,
        offer: peer.localDescription
      })
    } catch (error) {
      console.error('Create offer error:', error)
    }
  }, [createPeer, sendSignal])

  const handleSignal = useCallback(async message => {
    const senderId = message.senderId

    if (message.type === 'meeting-ended') {
      onMeetingEndedRef.current?.()
      return
    }

    if (message.type === 'screen-share-permission') {
      const targetId = message.targetId
      const granted = Boolean(message.granted)

      if (isHostRef.current) {
        if (targetId) {
          setScreenSharePermissions(previous => ({
            ...previous,
            [targetId]: granted
          }))
        }
        return
      }

      if (
        targetId &&
        String(targetId) !== String(userIdRef.current)
      ) {
        return
      }

      canScreenShareRef.current = granted
      setCanScreenShare(granted)

      if (!granted) {
        stopScreenShareRef.current?.()
      }
      return
    }

    if (message.type === 'screen-share-revoked') {
      if (
        message.targetId &&
        String(message.targetId) !== String(userIdRef.current)
      ) {
        return
      }

      if (!isHostRef.current) {
        canScreenShareRef.current = false
        setCanScreenShare(false)
        stopScreenShareRef.current?.()
      }
      return
    }

    if (
      message.type === 'participants' ||
      message.type === 'participant-list'
    ) {
      for (const participant of message.participants || []) {
        const id = participant.userId || participant.id

        if (!id || String(id) === String(userIdRef.current)) continue

        updateRemote(id, {
          name: participant.name || 'Participant'
        })

        if (
          String(userIdRef.current).localeCompare(String(id)) < 0
        ) {
          await createOffer(id, participant.name)
        } else {
          createPeer(id, participant.name)
        }
      }
      return
    }

    if (!senderId || String(senderId) === String(userIdRef.current)) {
      return
    }

    if (message.type === 'participant-joined') {
      updateRemote(senderId, {
        name: message.name || 'Participant'
      })

      if (
        String(userIdRef.current).localeCompare(String(senderId)) < 0
      ) {
        await createOffer(senderId, message.name)
      } else {
        createPeer(senderId, message.name)
      }
      return
    }

    if (message.type === 'participant-left') {
      removePeer(senderId)
      return
    }

    if (
      message.targetId &&
      String(message.targetId) !== String(userIdRef.current)
    ) {
      return
    }

    if (message.type === 'offer') {
      const peer = createPeer(senderId, message.name)
      if (!peer || !message.offer) return

      try {
        if (peer.signalingState !== 'stable') {
          await peer.setLocalDescription({ type: 'rollback' })
        }

        await peer.setRemoteDescription(
          new RTCSessionDescription(message.offer)
        )

        await addPendingCandidates(senderId, peer)

        const answer = await peer.createAnswer()
        await peer.setLocalDescription(answer)

        sendSignal({
          type: 'answer',
          targetId: senderId,
          answer: peer.localDescription
        })
      } catch (error) {
        console.error('Handle offer error:', error)
      }
      return
    }

    if (message.type === 'answer') {
      const peer = peersRef.current.get(senderId)
      if (!peer || !message.answer) return

      try {
        await peer.setRemoteDescription(
          new RTCSessionDescription(message.answer)
        )
        await addPendingCandidates(senderId, peer)
      } catch (error) {
        console.error('Handle answer error:', error)
      }
      return
    }

    if (message.type === 'ice-candidate') {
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
        console.error('Add ICE candidate error:', error)
      }
      return
    }

    if (message.type === 'screen-share-state') {
      updateRemote(senderId, {
        isScreenSharing: Boolean(message.isScreenSharing)
      })
      return
    }

    if (message.type === 'participant-media') {
      updateRemote(senderId, {
        audioEnabled: message.audioEnabled ?? true,
        videoEnabled: message.videoEnabled ?? true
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
    if (!enabled || !roomId || !user?.id || !getToken) {
      return undefined
    }

    let cancelled = false
    let socket = null

    const startMeeting = async () => {
      let stream = null

      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera and microphone are not supported')
        }

        let cameraError = null

        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: AUDIO_CONSTRAINTS,
            video: VIDEO_CONSTRAINTS
          })
        } catch (error) {
          cameraError = error
          console.warn('Combined camera/microphone request failed:', error)

          try {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: AUDIO_CONSTRAINTS,
              video: false
            })
          } catch (audioError) {
            console.warn('Audio-only request failed:', audioError)

            try {
              stream = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: VIDEO_CONSTRAINTS
              })
            } catch (videoError) {
              throw new Error(
                `Unable to access camera or microphone. ${videoError.message || ''}`
              )
            }
          }

          if (stream && stream.getVideoTracks().length === 0) {
            setMediaError(
              `Camera unavailable: ${cameraError?.message || 'Camera access denied'}. Microphone is available.`
            )
          }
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

        if (hasVideo) {
          setMediaError('')
        } else if (!cameraError) {
          setMediaError('Camera is not available')
        }

        const token = await getToken()

        if (!token) {
          throw new Error('Authentication token unavailable')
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
            type: 'join',
            meetingId: roomId,
            name: user.fullName || user.firstName || 'Participant'
          }))
        }

        socket.onmessage = event => {
          if (cancelled) return

          try {
            const message = JSON.parse(event.data)

            if (message.type === 'error') {
              console.error('WebSocket error:', message.message)
              return
            }

            handleSignal(message)
          } catch (error) {
            console.error('Signaling message error:', error)
          }
        }

        socket.onerror = error => {
          console.error('WebSocket error:', error)
        }

        socket.onclose = event => {
          if (!cancelled) {
            console.error(
              'WebSocket disconnected:',
              event.code,
              event.reason
            )
          }
        }
      } catch (error) {
        console.error('Meeting startup error:', error)

        if (!cancelled) {
          setMediaError(error.message || 'Unable to start meeting')
        }
      }
    }

    startMeeting()

    return () => {
      cancelled = true

      const activeSocket = socketRef.current

      if (activeSocket) {
        activeSocket.onopen = null
        activeSocket.onmessage = null
        activeSocket.onerror = null
        activeSocket.onclose = null

        if (activeSocket.readyState === WebSocket.OPEN) {
          try {
            activeSocket.send(JSON.stringify({
              type: 'leave',
              meetingId: roomId
            }))
          } catch (error) {
            console.error('WebSocket leave error:', error)
          }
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

      localStreamRef.current?.getTracks().forEach(track => track.stop())
      screenStreamRef.current?.getTracks().forEach(track => track.stop())

      localStreamRef.current = null
      screenStreamRef.current = null

      screenSharingRef.current = false
      screenStartRef.current = false
      canScreenShareRef.current = Boolean(isHostRef.current)

      setLocalStream(null)
      setScreenStream(null)
      setRemoteUsers([])
      setIsScreenSharing(false)
      setCanScreenShare(Boolean(isHostRef.current))
      setScreenSharePermissions({})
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
    const tracks = localStreamRef.current?.getAudioTracks() || []

    if (!tracks.length) {
      setMediaError('Microphone is not available')
      return
    }

    const next = !audioEnabledRef.current

    tracks.forEach(track => {
      track.enabled = next
    })

    audioEnabledRef.current = next
    setAudioEnabled(next)

    sendSignal({
      type: 'participant-media',
      audioEnabled: next,
      videoEnabled: videoEnabledRef.current,
      isScreenSharing: screenSharingRef.current
    })
  }, [sendSignal])

  const toggleVideo = useCallback(() => {
    const tracks = localStreamRef.current?.getVideoTracks() || []

    if (!tracks.length) {
      setMediaError('Camera is not available')
      return
    }

    const next = !videoEnabledRef.current

    tracks.forEach(track => {
      track.enabled = next
    })

    videoEnabledRef.current = next
    setVideoEnabled(next)

    sendSignal({
      type: 'participant-media',
      audioEnabled: audioEnabledRef.current,
      videoEnabled: next,
      isScreenSharing: screenSharingRef.current
    })
  }, [sendSignal])

  const stopScreenShare = useCallback(async () => {
    const displayStream = screenStreamRef.current

    if (!screenSharingRef.current && !displayStream) return

    const cameraTrack =
      localStreamRef.current?.getVideoTracks()[0] || null

    const restoreTasks = []

    peersRef.current.forEach(peer => {
      const sender = getVideoSender(peer)

      if (sender) {
        restoreTasks.push(
          sender.replaceTrack(cameraTrack).catch(error => {
            console.error('Camera restore error:', error)
          })
        )
      }
    })

    await Promise.all(restoreTasks)

    if (cameraTrack) {
      cameraTrack.enabled = videoEnabledRef.current
    }

    displayStream?.getTracks().forEach(track => {
      track.onended = null
      track.stop()
    })

    screenStreamRef.current = null
    screenSharingRef.current = false

    setScreenStream(null)
    setIsScreenSharing(false)

    sendSignal({
      type: 'screen-share-state',
      isScreenSharing: false
    })

    sendSignal({
      type: 'participant-media',
      audioEnabled: audioEnabledRef.current,
      videoEnabled: videoEnabledRef.current
    })
  }, [sendSignal, getVideoSender])

  useEffect(() => {
    stopScreenShareRef.current = stopScreenShare
  }, [stopScreenShare])

  const grantScreenShare = useCallback((targetId, granted = true) => {
    if (!isHostRef.current || !targetId) return false

    return sendSignal({
      type: 'screen-share-permission',
      targetId,
      granted: Boolean(granted)
    })
  }, [sendSignal])

  const startScreenShare = useCallback(async () => {
    if (screenStartRef.current || screenSharingRef.current) return false

    if (!isHostRef.current && !canScreenShareRef.current) {
      setMediaError('Ask the host to allow screen sharing first')
      return false
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError('Screen sharing is not supported by this browser')
      return false
    }

    screenStartRef.current = true
    let displayStream = null

    try {
      setMediaError('')

      displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: 20, max: 30 },
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      })

      const screenTrack = displayStream.getVideoTracks()[0]

      if (!screenTrack) {
        throw new Error('Screen video track unavailable')
      }

      if (!isHostRef.current && !canScreenShareRef.current) {
        throw new Error('Screen sharing permission was revoked by the host.')
      }

      screenStreamRef.current = displayStream
      setScreenStream(displayStream)

      const replacements = []

      for (const [peerId, peer] of peersRef.current.entries()) {
        let sender = getVideoSender(peer)

        if (!sender) {
          sender = peer.addTransceiver('video', {
            direction: 'sendrecv'
          }).sender
        }

        replacements.push(
          sender.replaceTrack(screenTrack).catch(error => {
            console.error('Screen replacement failed:', peerId, error)
            throw error
          })
        )
      }

      await Promise.all(replacements)

      if (!isHostRef.current && !canScreenShareRef.current) {
        await stopScreenShare()
        throw new Error('Screen sharing permission was revoked by the host.')
      }

      screenSharingRef.current = true
      setIsScreenSharing(true)

      sendSignal({
        type: 'screen-share-state',
        isScreenSharing: true
      })

      sendSignal({
        type: 'participant-media',
        audioEnabled: audioEnabledRef.current,
        videoEnabled: videoEnabledRef.current
      })

      screenTrack.onended = () => {
        stopScreenShare()
      }

      return true
    } catch (error) {
      console.error('Screen sharing error:', error)

      if (screenStreamRef.current) {
        await stopScreenShare()
      } else if (displayStream) {
        displayStream.getTracks().forEach(track => track.stop())
      }

      if (error.name === 'NotAllowedError') {
        setMediaError(
          'Screen sharing cancelled. Select a screen and click Share.'
        )
      } else {
        setMediaError(error.message || 'Unable to start screen sharing')
      }

      return false
    } finally {
      screenStartRef.current = false
    }
  }, [sendSignal, stopScreenShare, getVideoSender])

  return {
    localStream,
    screenStream,
    remoteUsers,
    audioEnabled,
    videoEnabled,
    isScreenSharing,
    canScreenShare,
    screenSharePermissions,
    grantScreenShare,
    mediaError,
    startScreenShare,
    stopScreenShare,
    toggleAudio,
    toggleVideo
  }
}

export default useWebRTC
