import { useUser } from "@clerk/react";
import { useCallback, useEffect, useRef, useState } from "react";

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8080/ws";
const MAX_RECONNECT_ATTEMPTS = 5;

const useMeetingCollaboration = (
  meetingId,
  getToken,
  enabled = true
) => {
  const { user } = useUser();

  const socketRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);
  const mountedRef = useRef(false);
  const intentionalCloseRef = useRef(false);
  const getTokenRef = useRef(getToken);
  const userIdRef = useRef(user?.id);
  const userNameRef = useRef(
    user?.fullName || user?.firstName || "Participant"
  );

  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  useEffect(() => {
    userIdRef.current = user?.id;
    userNameRef.current = user?.fullName || user?.firstName || "Participant";
  }, [user?.id, user?.fullName, user?.firstName]);

  const [connected, setConnected] = useState(false);
  const [activeTool, setActiveTool] = useState(null);
  const [whiteboardEvents, setWhiteboardEvents] = useState([]);
  const [sharedNotes, setSharedNotes] = useState("");
  const [sharedCode, setSharedCode] = useState("// Start coding together...");
  const [sharedLanguage, setSharedLanguage] = useState("javascript");

  const sendMessage = useCallback((message) => {
    const socket = socketRef.current;

    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return false;
    }

    try {
      socket.send(
        JSON.stringify({
          ...message,
          meetingId
        })
      );

      return true;
    } catch (error) {
      console.error("Collaboration send error:", error);
      return false;
    }
  }, [meetingId]);

  const selectTool = useCallback((tool) => {
    const normalizedTool = tool || null;
    setActiveTool(normalizedTool);

    return sendMessage({
      type: "collaboration-tool",
      tool: normalizedTool
    });
  }, [sendMessage]);

  const drawOnWhiteboard = useCallback((drawingEvent) => {
    setWhiteboardEvents((previous) => [
      ...previous,
      drawingEvent
    ]);

    return sendMessage({
      type: "whiteboard-draw",
      event: drawingEvent
    });
  }, [sendMessage]);

  const clearWhiteboard = useCallback(() => {
    setWhiteboardEvents([]);

    return sendMessage({
      type: "whiteboard-clear"
    });
  }, [sendMessage]);

  const updateSharedNotes = useCallback((notes) => {
    setSharedNotes(notes);

    return sendMessage({
      type: "shared-notes",
      notes
    });
  }, [sendMessage]);

  const updateSharedCode = useCallback((code) => {
    setSharedCode(code);

    return sendMessage({
      type: "shared-code",
      code
    });
  }, [sendMessage]);

  const updateSharedLanguage = useCallback((language) => {
    setSharedLanguage(language);

    return sendMessage({
      type: "shared-language",
      language
    });
  }, [sendMessage]);

  useEffect(() => {
    if (!enabled || !meetingId || !user?.id || !getTokenRef.current) {
      setConnected(false);
      return;
    }

    mountedRef.current = true;
    intentionalCloseRef.current = false;
    reconnectAttemptsRef.current = 0;

    let cancelled = false;
    let currentSocket = null;

    const scheduleReconnect = () => {
      if (
        cancelled ||
        intentionalCloseRef.current ||
        reconnectAttemptsRef.current >= MAX_RECONNECT_ATTEMPTS
      ) {
        return;
      }

      const delay = Math.min(
        1000 * Math.pow(2, reconnectAttemptsRef.current),
        10000
      );

      reconnectAttemptsRef.current += 1;

      reconnectTimerRef.current = setTimeout(() => {
        if (!cancelled) connect();
      }, delay);
    };

    const connect = async () => {
      try {
        const token = await getTokenRef.current?.();

        if (!token || cancelled) return;

        const socket = new WebSocket(
          `${WS_URL}?token=${encodeURIComponent(token)}`
        );

        currentSocket = socket;
        socketRef.current = socket;

        socket.onopen = () => {
          if (cancelled) {
            socket.close();
            return;
          }

          reconnectAttemptsRef.current = 0;
          setConnected(true);

          socket.send(JSON.stringify({
            type: "collaboration-join",
            meetingId,
            name: userNameRef.current
          }));
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);

            if (data.meetingId !== meetingId) return;
            if (data.senderId && data.senderId === userIdRef.current) return;

            switch (data.type) {
              case "collaboration-tool":
                setActiveTool(data.tool || null);
                break;

              case "whiteboard-draw":
                if (data.event) {
                  setWhiteboardEvents((previous) => [
                    ...previous,
                    data.event
                  ]);
                }
                break;

              case "whiteboard-clear":
                setWhiteboardEvents([]);
                break;

              case "shared-notes":
                if (typeof data.notes === "string") {
                  setSharedNotes(data.notes);
                }
                break;

              case "shared-code":
                if (typeof data.code === "string") {
                  setSharedCode(data.code);
                }
                break;

              case "shared-language":
                if (typeof data.language === "string") {
                  setSharedLanguage(data.language);
                }
                break;

              default:
                break;
            }
          } catch (error) {
            console.error("Collaboration message error:", error);
          }
        };

        socket.onclose = () => {
          if (socketRef.current === socket) {
            socketRef.current = null;
          }

          setConnected(false);

          if (!cancelled && !intentionalCloseRef.current) {
            scheduleReconnect();
          }
        };

        socket.onerror = (error) => {
          console.error("Collaboration WebSocket error:", error);
          setConnected(false);
        };
      } catch (error) {
        console.error("Collaboration connection error:", error);
        setConnected(false);
        scheduleReconnect();
      }
    };

    connect();

    return () => {
      cancelled = true;
      mountedRef.current = false;
      intentionalCloseRef.current = true;

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      if (
        currentSocket &&
        currentSocket.readyState < WebSocket.CLOSING
      ) {
        if (currentSocket.readyState === WebSocket.OPEN) {
          try {
            currentSocket.send(JSON.stringify({
              type: "collaboration-leave",
              meetingId
            }));
          } catch {
            // ignore close-time send failure
          }
        }
        currentSocket.close();
      }

      if (socketRef.current === currentSocket) {
        socketRef.current = null;
      }

      setConnected(false);
    };
  }, [enabled, meetingId, user?.id]);

  return {
    connected,
    activeTool,
    whiteboardEvents,
    sharedNotes,
    sharedCode,
    sharedLanguage,
    selectTool,
    drawOnWhiteboard,
    clearWhiteboard,
    updateSharedNotes,
    updateSharedCode,
    updateSharedLanguage
  };
};

export default useMeetingCollaboration;