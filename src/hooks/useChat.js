
import { useCallback, useEffect, useRef, useState } from "react"

const API_URL = "http://localhost:8080/api"

const formatMessage = (message) => ({
    id: String(message.id),
    text: message.text || message.message || "",
    senderName: message.senderName || message.sender_name || "Participant",
    senderId: message.senderId || message.sender_id || message.sender?.id || null,
    time: message.timestamp
        ? new Date(message.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        })
        : ""
})

export const useChat = (roomId, user, getToken) => {
    const [messages, setMessages] = useState([])
    const [unreadCount, setUnreadCount] = useState(0)
    const [isChatOpen, setIsChatOpen] = useState(false)

    const messagesRef = useRef([])
    const chatOpenRef = useRef(false)
    const mountedRef = useRef(false)

    useEffect(() => {
        mountedRef.current = true

        return () => {
            mountedRef.current = false
        }
    }, [])

    const updateMessages = useCallback((incomingMessages) => {
        if (!mountedRef.current) return

        const formattedMessages = incomingMessages.map(formatMessage)

        setMessages(previous => {
            const existingIds = new Set(previous.map(message => message.id))
            const merged = [...previous]

            formattedMessages.forEach(message => {
                if (!existingIds.has(message.id)) {
                    merged.push(message)
                    existingIds.add(message.id)
                }
            })

            merged.sort((a, b) => {
                const first = Number(a.id)
                const second = Number(b.id)

                return Number.isFinite(first) && Number.isFinite(second)
                    ? first - second
                    : 0
            })

            messagesRef.current = merged
            return merged
        })
    }, [])

    useEffect(() => {
        if (!roomId || !user?.id || !getToken) return

        let cancelled = false
        let interval = null
        let loadingMessages = false

        const loadMessages = async () => {
            if (loadingMessages || cancelled) return

            loadingMessages = true

            try {
                const token = await getToken()

                if (!token || cancelled) return

                const response = await fetch(
                    `${API_URL}/meetings/${encodeURIComponent(roomId)}/messages`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                            "Content-Type": "application/json"
                        }
                    }
                )

                if (!response.ok) {
                    throw new Error("Unable to load messages")
                }

                const data = await response.json()

                if (cancelled) return

                const messageList = Array.isArray(data)
                    ? data
                    : Array.isArray(data.messages)
                        ? data.messages
                        : []

                const existingIds = new Set(
                    messagesRef.current.map(message => message.id)
                )

                const newMessages = messageList
                    .map(formatMessage)
                    .filter(message => !existingIds.has(message.id))

                if (newMessages.length > 0 && !chatOpenRef.current) {
                    setUnreadCount(previous => previous + newMessages.filter(
                        message => message.senderId !== user.id
                    ).length)
                }

                updateMessages(messageList)
            } catch (error) {
                if (!cancelled) {
                    console.error("Load messages error:", error)
                }
            } finally {
                loadingMessages = false
            }
        }

        loadMessages()
        interval = setInterval(loadMessages, 3000)

        return () => {
            cancelled = true

            if (interval) {
                clearInterval(interval)
            }
        }
    }, [roomId, user?.id, getToken, updateMessages])

    const sendMessage = useCallback(async (text) => {
        const messageText = text?.trim()

        if (!messageText || !roomId || !user?.id) {
            throw new Error("Message or meeting information is missing")
        }

        const token = await getToken()

        if (!token) {
            throw new Error("Authentication token not available")
        }

        const response = await fetch(
            `${API_URL}/meetings/${encodeURIComponent(roomId)}/messages`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    text: messageText
                })
            }
        )

        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
            throw new Error(data.message || "Unable to send message")
        }

        const savedMessage = data.message || data

        if (savedMessage.id) {
            const newMessage = formatMessage(savedMessage)

            setMessages(previous => {
                if (previous.some(message => message.id === newMessage.id)) {
                    return previous
                }

                const updated = [...previous, newMessage]
                messagesRef.current = updated
                return updated
            })
        }

        return savedMessage
    }, [roomId, user?.id, getToken])

    const toggleChat = useCallback(() => {
        setIsChatOpen(previous => {
            const next = !previous
            chatOpenRef.current = next

            if (next) {
                setUnreadCount(0)
            }

            return next
        })
    }, [])

    return {
        messages,
        sendMessage,
        unreadCount,
        isChatOpen, 
        toggleChat
    }
}
