
import { useUser } from "@clerk/react";
import { useCallback, useEffect, useRef, useState } from "react";

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8080/ws";
const MAX_RECONNECT_ATTEMPTS = 5;

const LOCAL_ONLY_TOOLS = new Set([
  "assistant",
  "summary",
  "transcription",
  "interactions"
]);

const useMeetingCollaboration = (meetingId, getToken, enabled = true) => {
  const { user } = useUser();

  const socketRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);
  const intentionalCloseRef = useRef(false);
  const getTokenRef = useRef(getToken);
  const userIdRef = useRef(user?.id);
  const userNameRef = useRef(user?.fullName || user?.firstName || "Participant");
  const incomingPresentationRef = useRef(null);

  const [connected, setConnected] = useState(false);
  const [activeTool, setActiveTool] = useState(null);
  const [whiteboardEvents, setWhiteboardEvents] = useState([]);
  const [sharedNotes, setSharedNotes] = useState("");
  const [sharedCode, setSharedCode] = useState("// Start coding together...");
  const [sharedLanguage, setSharedLanguage] = useState("javascript");
  const [sharedPresentation, setSharedPresentation] = useState(null);

  const [raisedHands, setRaisedHands] = useState([]);
  const [recentReactions, setRecentReactions] = useState([]);
  const [sharedPoll, setSharedPoll] = useState(null);

  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  useEffect(() => {
    userIdRef.current = user?.id;
    userNameRef.current = user?.fullName || user?.firstName || "Participant";
  }, [user?.id, user?.fullName, user?.firstName]);

  const sendMessage = useCallback((message) => {
    const socket = socketRef.current;

    if (!socket || socket.readyState !== WebSocket.OPEN) {
      console.warn("Collaboration socket is not connected:", message.type);
      return false;
    }

    try {
      socket.send(JSON.stringify({
        ...message,
        meetingId
      }));
      return true;
    } catch (error) {
      console.error("Collaboration send error:", error);
      return false;
    }
  }, [meetingId]);

  const selectTool = useCallback((tool) => {
    if (tool && LOCAL_ONLY_TOOLS.has(tool)) {
      return false;
    }

    setActiveTool(tool || null);

    return sendMessage({
      type: "collaboration-tool",
      tool: tool || null
    });
  }, [sendMessage]);

  const drawOnWhiteboard = useCallback((event) => {
    setWhiteboardEvents(previous => [...previous, event]);

    return sendMessage({
      type: "whiteboard-draw",
      event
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

  const sendReaction = useCallback((emoji) => {
    if (!emoji || !userIdRef.current) return false;

    const reaction = {
      id: `${userIdRef.current}-${Date.now()}-${Math.random()}`,
      userId: userIdRef.current,
      name: userNameRef.current,
      emoji
    };

    setRecentReactions(previous => [...previous, reaction].slice(-30));

    return sendMessage({
      type: "interaction-reaction",
      emoji
    });
  }, [sendMessage]);

  const updateHand = useCallback((raised) => {
    const userId = userIdRef.current;

    if (!userId) return false;

    setRaisedHands(previous => {
      const filtered = previous.filter(hand => hand.userId !== userId);

      return raised
        ? [...filtered, {
            userId,
            name: userNameRef.current
          }]
        : filtered;
    });

    return sendMessage({
      type: "interaction-hand",
      raised: Boolean(raised)
    });
  }, [sendMessage]);

  const updatePoll = useCallback((poll) => {
    setSharedPoll(poll);

    return sendMessage({
      type: "interaction-poll",
      poll
    });
  }, [sendMessage]);

  const startPresentation = useCallback(async (file) => {
    if (!(file instanceof File)) return false;

    if (file.size > 15 * 1024 * 1024) {
      throw new Error("Presentation file must be 15 MB or smaller.");
    }

    const extension = file.name.split(".").pop().toLowerCase();

    if (!["pdf", "ppt", "pptx"].includes(extension)) {
      throw new Error("Only PDF, PPT and PPTX files are supported.");
    }

    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      throw new Error("Collaboration connection is not ready.");
    }

    const fileId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const chunks = [];

    for (let offset = 0; offset < bytes.length; offset += 3000) {
      const part = bytes.subarray(offset, offset + 3000);
      let binary = "";

      for (let i = 0; i < part.length; i++) {
        binary += String.fromCharCode(part[i]);
      }

      chunks.push(btoa(binary));
    }

    if (!sendMessage({
      type: "presentation-start",
      fileId,
      fileName: file.name,
      fileType: extension,
      totalChunks: chunks.length
    })) {
      throw new Error("Collaboration connection is not ready.");
    }

    setSharedPresentation({
      fileId,
      file,
      fileName: file.name,
      fileType: extension,
      currentPage: 1,
      scrollRatio: 0,
      strokes: []
    });

    for (let index = 0; index < chunks.length; index++) {
      while (
        socketRef.current &&
        socketRef.current.readyState === WebSocket.OPEN &&
        socketRef.current.bufferedAmount > 1024 * 1024
      ) {
        await new Promise(resolve => setTimeout(resolve, 30));
      }

      if (!sendMessage({
        type: "presentation-chunk",
        fileId,
        index,
        content: chunks[index]
      })) {
        throw new Error("Presentation transfer interrupted. Please try again.");
      }
    }

    if (!sendMessage({
      type: "presentation-complete",
      fileId
    })) {
      throw new Error("Unable to finish presentation transfer.");
    }

    return true;
  }, [sendMessage]);

  const updatePresentationPage = useCallback((page) => {
    setSharedPresentation(previous =>
      previous ? { ...previous, currentPage: page } : previous
    );

    return sendMessage({
      type: "presentation-page",
      page
    });
  }, [sendMessage]);

  const updatePresentationScroll = useCallback((scrollRatio) => {
    const ratio = Math.max(0, Math.min(1, scrollRatio));

    setSharedPresentation(previous =>
      previous ? { ...previous, scrollRatio: ratio } : previous
    );

    return sendMessage({
      type: "presentation-scroll",
      scrollRatio: ratio
    });
  }, [sendMessage]);

  const addPresentationStroke = useCallback((stroke) => {
    setSharedPresentation(previous =>
      previous ? {
        ...previous,
        strokes: [...previous.strokes, stroke]
      } : previous
    );

    return sendMessage({
      type: "presentation-stroke",
      stroke
    });
  }, [sendMessage]);

  const undoPresentationStroke = useCallback(() => {
    setSharedPresentation(previous =>
      previous ? {
        ...previous,
        strokes: previous.strokes.slice(0, -1)
      } : previous
    );

    return sendMessage({
      type: "presentation-undo"
    });
  }, [sendMessage]);

  const clearPresentationStrokes = useCallback(() => {
    setSharedPresentation(previous =>
      previous ? { ...previous, strokes: [] } : previous
    );

    return sendMessage({
      type: "presentation-clear"
    });
  }, [sendMessage]);

  const closeSharedPresentation = useCallback(() => {
    setSharedPresentation(null);
    incomingPresentationRef.current = null;

    return sendMessage({
      type: "presentation-close"
    });
  }, [sendMessage]);

  useEffect(() => {
    if (!enabled || !meetingId || !user?.id || !getTokenRef.current) {
      setConnected(false);
      return;
    }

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

      reconnectAttemptsRef.current++;

      reconnectTimerRef.current = setTimeout(() => {
        if (!cancelled) connect();
      }, delay);
    };

    const connect = async () => {
      try {
        const token = await getTokenRef.current?.();

        if (!token || cancelled) {
          scheduleReconnect();
          return;
        }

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

        socket.onmessage = async (event) => {
          try {
            const data = JSON.parse(event.data);

            if (data.meetingId !== meetingId) return;
            if (data.senderId === userIdRef.current) return;

            switch (data.type) {
              case "collaboration-tool":
                if (data.tool && LOCAL_ONLY_TOOLS.has(data.tool)) break;
                setActiveTool(data.tool || null);
                break;

              case "whiteboard-draw":
                if (data.event) {
                  setWhiteboardEvents(previous => [...previous, data.event]);
                }
                break;

              case "whiteboard-clear":
                setWhiteboardEvents([]);
                break;

              case "shared-notes":
                if (typeof data.notes === "string") setSharedNotes(data.notes);
                break;

              case "shared-code":
                if (typeof data.code === "string") setSharedCode(data.code);
                break;

              case "shared-language":
                if (typeof data.language === "string") setSharedLanguage(data.language);
                break;

              case "interaction-hand": {
                const participantId = data.senderId;
                if (!participantId) break;

                setRaisedHands(previous => {
                  const filtered = previous.filter(
                    hand => hand.userId !== participantId
                  );

                  return data.raised
                    ? [...filtered, {
                        userId: participantId,
                        name: data.name || "Participant"
                      }]
                    : filtered;
                });
                break;
              }

              case "interaction-reaction":
                if (data.emoji && data.senderId) {
                  setRecentReactions(previous => [
                    ...previous,
                    {
                      id: `${data.senderId}-${Date.now()}-${Math.random()}`,
                      userId: data.senderId,
                      name: data.name || "Participant",
                      emoji: data.emoji
                    }
                  ].slice(-30));
                }
                break;

              case "interaction-poll":
                if (data.poll && typeof data.poll === "object") {
                  setSharedPoll(data.poll);
                }
                break;

              case "presentation-start":
                incomingPresentationRef.current = {
                  fileId: data.fileId,
                  fileName: data.fileName,
                  fileType: data.fileType,
                  totalChunks: data.totalChunks,
                  chunks: []
                };

                setSharedPresentation({
                  fileId: data.fileId,
                  file: null,
                  fileName: data.fileName,
                  fileType: data.fileType,
                  currentPage: 1,
                  scrollRatio: 0,
                  strokes: []
                });
                break;

              case "presentation-chunk": {
                const transfer = incomingPresentationRef.current;

                if (
                  transfer &&
                  transfer.fileId === data.fileId &&
                  Number.isInteger(data.index) &&
                  data.index >= 0 &&
                  data.index < transfer.totalChunks &&
                  typeof data.content === "string"
                ) {
                  transfer.chunks[data.index] = data.content;
                }
                break;
              }

              case "presentation-complete": {
                const transfer = incomingPresentationRef.current;

                if (!transfer || transfer.fileId !== data.fileId) break;

                if (
                  transfer.chunks.length !== transfer.totalChunks ||
                  transfer.chunks.some(chunk => typeof chunk !== "string")
                ) {
                  console.error("Presentation transfer is incomplete.");
                  incomingPresentationRef.current = null;
                  break;
                }

                const binary = atob(transfer.chunks.join(""));
                const bytes = new Uint8Array(binary.length);

                for (let i = 0; i < binary.length; i++) {
                  bytes[i] = binary.charCodeAt(i);
                }

                const mimeTypes = {
                  pdf: "application/pdf",
                  ppt: "application/vnd.ms-powerpoint",
                  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation"
                };

                const receivedFile = new File(
                  [bytes],
                  transfer.fileName,
                  {
                    type: mimeTypes[transfer.fileType] || "application/octet-stream"
                  }
                );

                setSharedPresentation(previous =>
                  previous?.fileId === transfer.fileId
                    ? { ...previous, file: receivedFile }
                    : previous
                );

                incomingPresentationRef.current = null;
                break;
              }

              case "presentation-page":
                setSharedPresentation(previous =>
                  previous ? { ...previous, currentPage: data.page } : previous
                );
                break;

              case "presentation-scroll":
                setSharedPresentation(previous =>
                  previous ? { ...previous, scrollRatio: data.scrollRatio } : previous
                );
                break;

              case "presentation-stroke":
                if (data.stroke) {
                  setSharedPresentation(previous =>
                    previous ? {
                      ...previous,
                      strokes: [...previous.strokes, data.stroke]
                    } : previous
                  );
                }
                break;

              case "presentation-undo":
                setSharedPresentation(previous =>
                  previous ? {
                    ...previous,
                    strokes: previous.strokes.slice(0, -1)
                  } : previous
                );
                break;

              case "presentation-clear":
                setSharedPresentation(previous =>
                  previous ? { ...previous, strokes: [] } : previous
                );
                break;

              case "presentation-close":
                setSharedPresentation(null);
                incomingPresentationRef.current = null;
                break;

              default:
                break;
            }
          } catch (error) {
            console.error("Collaboration message error:", error);
          }
        };

        socket.onclose = () => {
          if (socketRef.current === socket) socketRef.current = null;

          setConnected(false);

          if (!cancelled && !intentionalCloseRef.current) {
            scheduleReconnect();
          }
        };

        socket.onerror = error => {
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
      intentionalCloseRef.current = true;

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      if (currentSocket && currentSocket.readyState < WebSocket.CLOSING) {
        if (currentSocket.readyState === WebSocket.OPEN) {
          try {
            currentSocket.send(JSON.stringify({
              type: "collaboration-leave",
              meetingId
            }));
          } catch (error) {
            console.error("Collaboration leave error:", error);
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
    sharedPresentation,
    raisedHands,
    recentReactions,
    sharedPoll,
    sendReaction,
    updateHand,
    updatePoll,
    selectTool,
    drawOnWhiteboard,
    clearWhiteboard,
    updateSharedNotes,
    updateSharedCode,
    updateSharedLanguage,
    startPresentation,
    updatePresentationPage,
    updatePresentationScroll,
    addPresentationStroke,
    undoPresentationStroke,
    clearPresentationStrokes,
    closeSharedPresentation
  };
};

export default useMeetingCollaboration;
