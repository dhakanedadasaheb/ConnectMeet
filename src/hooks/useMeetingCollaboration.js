
import { useUser } from "@clerk/react";
import { useCallback, useEffect, useRef, useState } from "react";

const WS_URL = import.meta.env.VITE_WS_URL || "ws://localhost:8080/ws";
const MAX_RECONNECT_ATTEMPTS = 5;
const MAX_PRESENTATION_SIZE = 15 * 1024 * 1024;
const CHUNK_SIZE = 3000;

const LOCAL_ONLY_TOOLS = new Set([
  "assistant",
  "summary",
  "transcription",
  "interactions",
  "recording",
  "settings"
]);

const SHARED_TOOLS = new Set([
  "whiteboard",
  "presentation",
  "developer",
  "notes"
]);

const useMeetingCollaboration = (
  meetingId,
  getToken,
  enabled = true,
  canUseSharedTools = false
) => {
  const { user } = useUser();

  const socketRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);
  const intentionalCloseRef = useRef(false);
  const getTokenRef = useRef(getToken);
  const userIdRef = useRef(user?.id);
  const userNameRef = useRef(
    user?.fullName || user?.firstName || "Participant"
  );
  const incomingPresentationRef = useRef(null);
  const canUseSharedToolsRef = useRef(Boolean(canUseSharedTools));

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
    userNameRef.current =
      user?.fullName || user?.firstName || "Participant";
  }, [user?.id, user?.fullName, user?.firstName]);

  useEffect(() => {
    canUseSharedToolsRef.current = Boolean(canUseSharedTools);

    if (!canUseSharedTools) {
      setActiveTool(null);
      setSharedPresentation(null);
      incomingPresentationRef.current = null;
    }
  }, [canUseSharedTools]);

  const sendMessage = useCallback((message) => {
    const socket = socketRef.current;

    if (!socket || socket.readyState !== WebSocket.OPEN) {
      console.warn("Collaboration socket is not connected:", message.type);
      return false;
    }

    try {
      socket.send(JSON.stringify({
        ...message,
        meetingId,
        name: userNameRef.current
      }));

      return true;
    } catch (error) {
      console.error("Collaboration send error:", error);
      return false;
    }
  }, [meetingId]);

  const sendSharedToolMessage = useCallback((message) => {
    if (!canUseSharedToolsRef.current) {
      console.warn("Host permission required for shared meeting tools.");
      return false;
    }

    return sendMessage(message);
  }, [sendMessage]);

  const selectTool = useCallback((tool) => {
    if (tool && LOCAL_ONLY_TOOLS.has(tool)) {
      return false;
    }

    if (tool && !SHARED_TOOLS.has(tool)) {
      return false;
    }

    if (!canUseSharedToolsRef.current) {
      return false;
    }

    const nextTool = tool || null;

    const sent = sendSharedToolMessage({
      type: "collaboration-tool",
      tool: nextTool
    });

    if (sent) {
      setActiveTool(nextTool);
    }

    return sent;
  }, [sendSharedToolMessage]);

  const drawOnWhiteboard = useCallback((event) => {
    if (!event) return false;

    const sent = sendSharedToolMessage({
      type: "whiteboard-draw",
      event
    });

    if (sent) {
      setWhiteboardEvents(previous => [...previous, event]);
    }

    return sent;
  }, [sendSharedToolMessage]);

  const clearWhiteboard = useCallback(() => {
    const sent = sendSharedToolMessage({
      type: "whiteboard-clear"
    });

    if (sent) {
      setWhiteboardEvents([]);
    }

    return sent;
  }, [sendSharedToolMessage]);

  const updateSharedNotes = useCallback((notes) => {
    if (typeof notes !== "string") return false;

    const sent = sendSharedToolMessage({
      type: "shared-notes",
      notes
    });

    if (sent) {
      setSharedNotes(notes);
    }

    return sent;
  }, [sendSharedToolMessage]);

  const updateSharedCode = useCallback((code) => {
    if (typeof code !== "string") return false;

    const sent = sendSharedToolMessage({
      type: "shared-code",
      code
    });

    if (sent) {
      setSharedCode(code);
    }

    return sent;
  }, [sendSharedToolMessage]);

  const updateSharedLanguage = useCallback((language) => {
    if (typeof language !== "string") return false;

    const sent = sendSharedToolMessage({
      type: "shared-language",
      language
    });

    if (sent) {
      setSharedLanguage(language);
    }

    return sent;
  }, [sendSharedToolMessage]);

  // Local interaction tools are intentionally not permission-gated.
  const sendReaction = useCallback((emoji) => {
    if (!emoji || !userIdRef.current) return false;

    const reaction = {
      id: `${userIdRef.current}-${Date.now()}-${Math.random()}`,
      userId: userIdRef.current,
      name: userNameRef.current,
      emoji
    };

    const sent = sendMessage({
      type: "interaction-reaction",
      emoji
    });

    if (sent) {
      setRecentReactions(previous =>
        [...previous, reaction].slice(-30)
      );
    }

    return sent;
  }, [sendMessage]);

  const updateHand = useCallback((raised) => {
    const userId = userIdRef.current;

    if (!userId) return false;

    const nextRaised = Boolean(raised);

    const sent = sendMessage({
      type: "interaction-hand",
      raised: nextRaised
    });

    if (!sent) return false;

    setRaisedHands(previous => {
      const filtered = previous.filter(
        hand => hand.userId !== userId
      );

      return nextRaised
        ? [...filtered, {
            userId,
            name: userNameRef.current
          }]
        : filtered;
    });

    return true;
  }, [sendMessage]);

  const updatePoll = useCallback((poll) => {
    if (!poll || typeof poll !== "object") return false;

    const sent = sendMessage({
      type: "interaction-poll",
      poll
    });

    if (sent) {
      setSharedPoll(poll);
    }

    return sent;
  }, [sendMessage]);

  const startPresentation = useCallback(async (file) => {
    if (!canUseSharedToolsRef.current) {
      throw new Error("Host permission required to start a presentation.");
    }

    if (!(file instanceof File)) {
      throw new Error("Please select a valid presentation file.");
    }

    if (file.size === 0 || file.size > MAX_PRESENTATION_SIZE) {
      throw new Error("Presentation file must be between 1 byte and 15 MB.");
    }

    const extension = file.name.split(".").pop()?.toLowerCase();

    if (!["pdf", "ppt", "pptx"].includes(extension)) {
      throw new Error("Only PDF, PPT and PPTX files are supported.");
    }

    if (
      !socketRef.current ||
      socketRef.current.readyState !== WebSocket.OPEN
    ) {
      throw new Error("Collaboration connection is not ready.");
    }

    const bytes = new Uint8Array(await file.arrayBuffer());

    if (!canUseSharedToolsRef.current) {
      throw new Error("Presentation permission was revoked.");
    }

    const chunks = [];

    for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
      const part = bytes.subarray(offset, offset + CHUNK_SIZE);
      let binary = "";

      for (let i = 0; i < part.length; i++) {
        binary += String.fromCharCode(part[i]);
      }

      chunks.push(btoa(binary));
    }

    if (!canUseSharedToolsRef.current) {
      throw new Error("Presentation permission was revoked.");
    }

    const fileId =
      `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const started = sendSharedToolMessage({
      type: "presentation-start",
      fileId,
      fileName: file.name,
      fileType: extension,
      totalChunks: chunks.length
    });

    if (!started) {
      throw new Error("Unable to start presentation transfer.");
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

      if (
        !canUseSharedToolsRef.current ||
        !socketRef.current ||
        socketRef.current.readyState !== WebSocket.OPEN
      ) {
        setSharedPresentation(null);
        throw new Error(
          "Presentation transfer interrupted or permission revoked."
        );
      }

      const sent = sendSharedToolMessage({
        type: "presentation-chunk",
        fileId,
        index,
        content: chunks[index]
      });

      if (!sent) {
        setSharedPresentation(null);
        throw new Error("Presentation transfer interrupted.");
      }
    }

    if (!canUseSharedToolsRef.current) {
      setSharedPresentation(null);
      throw new Error("Presentation permission was revoked.");
    }

    if (!sendSharedToolMessage({
      type: "presentation-complete",
      fileId
    })) {
      setSharedPresentation(null);
      throw new Error("Unable to finish presentation transfer.");
    }

    return true;
  }, [sendSharedToolMessage]);

  const updatePresentationPage = useCallback((page) => {
    if (!Number.isInteger(page) || page < 1) return false;

    const sent = sendSharedToolMessage({
      type: "presentation-page",
      page
    });

    if (sent) {
      setSharedPresentation(previous =>
        previous ? { ...previous, currentPage: page } : previous
      );
    }

    return sent;
  }, [sendSharedToolMessage]);

  const updatePresentationScroll = useCallback((scrollRatio) => {
    const ratio = Math.max(0, Math.min(1, Number(scrollRatio) || 0));

    const sent = sendSharedToolMessage({
      type: "presentation-scroll",
      scrollRatio: ratio
    });

    if (sent) {
      setSharedPresentation(previous =>
        previous ? { ...previous, scrollRatio: ratio } : previous
      );
    }

    return sent;
  }, [sendSharedToolMessage]);

  const addPresentationStroke = useCallback((stroke) => {
    if (!stroke) return false;

    const sent = sendSharedToolMessage({
      type: "presentation-stroke",
      stroke
    });

    if (sent) {
      setSharedPresentation(previous =>
        previous
          ? { ...previous, strokes: [...previous.strokes, stroke] }
          : previous
      );
    }

    return sent;
  }, [sendSharedToolMessage]);

  const undoPresentationStroke = useCallback(() => {
    const sent = sendSharedToolMessage({
      type: "presentation-undo"
    });

    if (sent) {
      setSharedPresentation(previous =>
        previous
          ? {
              ...previous,
              strokes: previous.strokes.slice(0, -1)
            }
          : previous
      );
    }

    return sent;
  }, [sendSharedToolMessage]);

  const clearPresentationStrokes = useCallback(() => {
    const sent = sendSharedToolMessage({
      type: "presentation-clear"
    });

    if (sent) {
      setSharedPresentation(previous =>
        previous ? { ...previous, strokes: [] } : previous
      );
    }

    return sent;
  }, [sendSharedToolMessage]);

  const closeSharedPresentation = useCallback(() => {
    const sent = sendSharedToolMessage({
      type: "presentation-close"
    });

    if (sent) {
      setSharedPresentation(null);
      incomingPresentationRef.current = null;
    }

    return sent;
  }, [sendSharedToolMessage]);

  useEffect(() => {
    if (!enabled || !meetingId || !user?.id || !getTokenRef.current) {
      setConnected(false);
      return undefined;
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

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }

      const delay = Math.min(
        1000 * Math.pow(2, reconnectAttemptsRef.current),
        10000
      );

      reconnectAttemptsRef.current++;

      reconnectTimerRef.current = setTimeout(() => {
        reconnectTimerRef.current = null;

        if (!cancelled) {
          connect();
        }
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

        socket.onmessage = async event => {
          try {
            const data = JSON.parse(event.data);

            if (data.meetingId !== meetingId) return;
            if (data.senderId === userIdRef.current) return;

            switch (data.type) {
              case "collaboration-tool":
                if (data.tool && LOCAL_ONLY_TOOLS.has(data.tool)) break;
                if (data.tool && !SHARED_TOOLS.has(data.tool)) break;

                setActiveTool(data.tool || null);
                break;

              case "whiteboard-draw":
                if (data.event) {
                  setWhiteboardEvents(previous =>
                    [...previous, data.event]
                  );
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
                  setRecentReactions(previous =>
                    [...previous, {
                      id: `${data.senderId}-${Date.now()}-${Math.random()}`,
                      userId: data.senderId,
                      name: data.name || "Participant",
                      emoji: data.emoji
                    }].slice(-30)
                  );
                }
                break;

              case "interaction-poll":
                if (data.poll && typeof data.poll === "object") {
                  setSharedPoll(data.poll);
                }
                break;

              case "presentation-start":
                if (
                  !data.fileId ||
                  !data.fileName ||
                  !["pdf", "ppt", "pptx"].includes(data.fileType) ||
                  !Number.isInteger(data.totalChunks) ||
                  data.totalChunks < 1 ||
                  data.totalChunks > 6000
                ) {
                  incomingPresentationRef.current = null;
                  break;
                }

                incomingPresentationRef.current = {
                  fileId: data.fileId,
                  fileName: data.fileName,
                  fileType: data.fileType,
                  totalChunks: data.totalChunks,
                  chunks: new Array(data.totalChunks)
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

                const incomplete = Array.from(
                  { length: transfer.totalChunks },
                  (_, index) => transfer.chunks[index]
                ).some(chunk => typeof chunk !== "string");

                if (incomplete) {
                  console.error("Presentation transfer is incomplete.");
                  incomingPresentationRef.current = null;
                  break;
                }

                try {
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
                      type: mimeTypes[transfer.fileType] ||
                        "application/octet-stream"
                    }
                  );

                  setSharedPresentation(previous =>
                    previous?.fileId === transfer.fileId
                      ? { ...previous, file: receivedFile }
                      : previous
                  );
                } catch (error) {
                  console.error(
                    "Presentation reconstruction error:",
                    error
                  );
                } finally {
                  incomingPresentationRef.current = null;
                }

                break;
              }

              case "presentation-page":
                if (Number.isInteger(data.page) && data.page > 0) {
                  setSharedPresentation(previous =>
                    previous
                      ? { ...previous, currentPage: data.page }
                      : previous
                  );
                }
                break;

              case "presentation-scroll":
                if (Number.isFinite(data.scrollRatio)) {
                  setSharedPresentation(previous =>
                    previous
                      ? {
                          ...previous,
                          scrollRatio: Math.max(
                            0,
                            Math.min(1, data.scrollRatio)
                          )
                        }
                      : previous
                  );
                }
                break;

              case "presentation-stroke":
                if (data.stroke) {
                  setSharedPresentation(previous =>
                    previous
                      ? {
                          ...previous,
                          strokes: [...previous.strokes, data.stroke]
                        }
                      : previous
                  );
                }
                break;

              case "presentation-undo":
                setSharedPresentation(previous =>
                  previous
                    ? {
                        ...previous,
                        strokes: previous.strokes.slice(0, -1)
                      }
                    : previous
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

              case "participant-left":
                setRaisedHands(previous =>
                  previous.filter(hand => hand.userId !== data.senderId)
                );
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
            setConnected(false);
          }

          if (!cancelled && !intentionalCloseRef.current) {
            scheduleReconnect();
          }
        };

        socket.onerror = error => {
          console.error("Collaboration WebSocket error:", error);

          if (socketRef.current === socket) {
            setConnected(false);
          }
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

      incomingPresentationRef.current = null;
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
