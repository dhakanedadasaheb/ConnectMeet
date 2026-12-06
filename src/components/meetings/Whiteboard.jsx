import {
  Download,
  Eraser,
  Pencil,
  Redo2,
  Trash2,
  Undo2,
  Wifi,
  WifiOff,
  X
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react'

const COLORS = [
  '#000000',
  '#2563eb',
  '#dc2626',
  '#16a34a',
  '#9333ea',
  '#f59e0b',
  '#ec4899',
  '#ffffff'
]

const Whiteboard = ({
  meetingId,
  onClose,
  onDismissLocal,
  whiteboardEvents = [],
  onDraw,
  onClear,
  isHost = false
}) => {
  const canvasRef = useRef(null)
  const isDrawing = useRef(false)
  const currentStroke = useRef(null)

  const history = useRef([])
  const historyIndex = useRef(-1)
  const processedEvents = useRef(0)
  const initialized = useRef(false)

  const [tool, setTool] = useState('pen')
  const [color, setColor] = useState('#2563eb')
  const [brushSize, setBrushSize] = useState(4)
  const [connected, setConnected] = useState(true)
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(historyIndex.current > 0)
    setCanRedo(historyIndex.current < history.current.length - 1)
  }, [])

  const getContext = useCallback(() => {
    return canvasRef.current?.getContext('2d')
  }, [])

  const paintWhiteBackground = useCallback((ctx, width, height) => {
    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
  }, [])

  const saveHistory = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const image = canvas.toDataURL('image/png')

    history.current = history.current.slice(0, historyIndex.current + 1)
    history.current.push(image)
    historyIndex.current = history.current.length - 1

    if (history.current.length > 50) {
      history.current.shift()
      historyIndex.current--
    }

    syncHistoryFlags()
  }, [syncHistoryFlags])

  const renderStroke = useCallback((stroke) => {
    const canvas = canvasRef.current
    const ctx = getContext()
    if (!canvas || !ctx || !stroke) return

    const rect = canvas.getBoundingClientRect()
    const width = rect.width || canvas.width
    const height = rect.height || canvas.height
    if (!width || !height) return

    const strokeTool = stroke.tool || 'pen'
    const strokeColor =
      strokeTool === 'eraser' ? '#ffffff' : (stroke.color || '#000000')
    const strokeWidth = stroke.size || stroke.lineWidth || 4

    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = strokeWidth
    ctx.strokeStyle = strokeColor

    if (Array.isArray(stroke.points) && stroke.points.length > 0) {
      const points = stroke.points
      ctx.beginPath()
      ctx.moveTo(points[0].x * width, points[0].y * height)

      if (points.length === 1) {
        ctx.lineTo(points[0].x * width + 0.1, points[0].y * height + 0.1)
      } else {
        for (let i = 1; i < points.length; i++) {
          ctx.lineTo(points[i].x * width, points[i].y * height)
        }
      }

      ctx.stroke()
      ctx.closePath()
    } else if (
      typeof stroke.x1 === 'number' &&
      typeof stroke.y1 === 'number' &&
      typeof stroke.x2 === 'number' &&
      typeof stroke.y2 === 'number'
    ) {
      ctx.beginPath()
      ctx.moveTo(stroke.x1 * width, stroke.y1 * height)
      ctx.lineTo(stroke.x2 * width, stroke.y2 * height)
      ctx.stroke()
      ctx.closePath()
    }

    ctx.restore()
  }, [getContext])

  const clearCanvas = useCallback((broadcast = true) => {
    const canvas = canvasRef.current
    const ctx = getContext()
    if (!canvas || !ctx) return

    const rect = canvas.getBoundingClientRect()
    paintWhiteBackground(
      ctx,
      rect.width || canvas.width,
      rect.height || canvas.height
    )

    if (broadcast && isHost && onClear) {
      try {
        const sent = onClear()
        setConnected(sent !== false)
      } catch (error) {
        console.error('Whiteboard clear sync error:', error)
        setConnected(false)
      }
    }

    saveHistory()
  }, [getContext, isHost, onClear, paintWhiteBackground, saveHistory])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return

      const oldImage = initialized.current
        ? canvas.toDataURL('image/png')
        : null

      const ratio = window.devicePixelRatio || 1
      canvas.width = Math.max(1, Math.floor(rect.width * ratio))
      canvas.height = Math.max(1, Math.floor(rect.height * ratio))

      const ctx = canvas.getContext('2d')
      if (!ctx) return

      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      paintWhiteBackground(ctx, rect.width, rect.height)

      if (oldImage) {
        const image = new Image()
        image.onload = () => {
          ctx.save()
          ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
          ctx.drawImage(image, 0, 0, rect.width, rect.height)
          ctx.restore()
        }
        image.src = oldImage
      }

      if (!initialized.current) {
        initialized.current = true
        saveHistory()
      }
    }

    resizeCanvas()

    const observer = new ResizeObserver(resizeCanvas)
    observer.observe(canvas)

    return () => observer.disconnect()
  }, [paintWhiteBackground, saveHistory])

  const getPosition = useCallback((event) => {
    const canvas = canvasRef.current
    if (!canvas) return null

    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null

    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
    }
  }, [])

  const startDrawing = (event) => {
    if (!canvasRef.current || isDrawing.current) return
    event.preventDefault()

    const point = getPosition(event)
    if (!point) return

    isDrawing.current = true
    currentStroke.current = {
      tool,
      color,
      size: brushSize,
      points: [point]
    }

    canvasRef.current.setPointerCapture(event.pointerId)
  }

  const draw = (event) => {
    if (!isDrawing.current || !currentStroke.current) return
    event.preventDefault()

    const point = getPosition(event)
    if (!point) return

    const stroke = currentStroke.current
    const points = stroke.points
    const previous = points[points.length - 1]
    points.push(point)

    const canvas = canvasRef.current
    const ctx = getContext()
    if (!canvas || !ctx) return

    const rect = canvas.getBoundingClientRect()
    const width = rect.width || canvas.width
    const height = rect.height || canvas.height

    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = stroke.size
    ctx.strokeStyle = stroke.tool === 'eraser' ? '#ffffff' : stroke.color

    ctx.beginPath()
    ctx.moveTo(previous.x * width, previous.y * height)
    ctx.lineTo(point.x * width, point.y * height)
    ctx.stroke()
    ctx.closePath()
    ctx.restore()
  }

  const stopDrawing = (event) => {
    if (!isDrawing.current) return
    isDrawing.current = false

    const stroke = currentStroke.current
    currentStroke.current = null

    if (stroke?.points?.length) {
      if (onDraw) {
        try {
          const sent = onDraw(stroke)
          setConnected(sent !== false)
        } catch (error) {
          console.error('Whiteboard synchronization error:', error)
          setConnected(false)
        }
      }

      saveHistory()
    }

    if (
      event?.pointerId !== undefined &&
      canvasRef.current?.hasPointerCapture(event.pointerId)
    ) {
      canvasRef.current.releasePointerCapture(event.pointerId)
    }
  }

  useEffect(() => {
    if (!Array.isArray(whiteboardEvents)) return

    if (whiteboardEvents.length < processedEvents.current) {
      processedEvents.current = 0
    }

    const newEvents = whiteboardEvents.slice(processedEvents.current)
    processedEvents.current = whiteboardEvents.length

    newEvents.forEach(event => {
      if (!event) return

      if (event.type === 'whiteboard-clear') {
        const canvas = canvasRef.current
        const ctx = getContext()
        if (canvas && ctx) {
          const rect = canvas.getBoundingClientRect()
          paintWhiteBackground(
            ctx,
            rect.width || canvas.width,
            rect.height || canvas.height
          )
          saveHistory()
        }
        return
      }

      if (event.type === 'whiteboard-draw') {
        renderStroke(event.drawing || event.stroke || event.event || event)
        saveHistory()
        return
      }

      if (event.points || typeof event.x1 === 'number') {
        renderStroke(event)
        saveHistory()
      }
    })
  }, [whiteboardEvents, renderStroke, getContext, paintWhiteBackground, saveHistory])

  const restoreHistory = useCallback((index) => {
    const imageData = history.current[index]
    if (!imageData) return

    const image = new Image()
    image.onload = () => {
      const canvas = canvasRef.current
      const ctx = getContext()
      if (!canvas || !ctx) return

      const rect = canvas.getBoundingClientRect()
      const ratio = window.devicePixelRatio || 1
      const width = rect.width || canvas.width / ratio
      const height = rect.height || canvas.height / ratio

      ctx.save()
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      paintWhiteBackground(ctx, width, height)
      ctx.drawImage(image, 0, 0, width, height)
      ctx.restore()
      syncHistoryFlags()
    }
    image.src = imageData
  }, [getContext, paintWhiteBackground, syncHistoryFlags])

  const undo = () => {
    if (historyIndex.current <= 0) return
    historyIndex.current--
    restoreHistory(historyIndex.current)
    syncHistoryFlags()
  }

  const redo = () => {
    if (historyIndex.current >= history.current.length - 1) return
    historyIndex.current++
    restoreHistory(historyIndex.current)
    syncHistoryFlags()
  }

  const downloadCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return

    const link = document.createElement('a')
    link.download = `whiteboard-${meetingId || 'meeting'}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  const handleClear = () => {
    if (!isHost) return
    clearCanvas(true)
  }

  const handleCloseAction = () => {
    if (isHost) {
      onClose?.()
    } else {
      onDismissLocal?.()
    }
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#1e1f22] text-[#e8eaed] shadow-2xl">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#17181b] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div>
            <h2 className="text-sm font-medium tracking-tight text-[#e8eaed]">
              Collaborative Whiteboard
            </h2>
            <p className="text-[11px] text-[#9aa0a6]">
              Meeting ID: {meetingId || 'Active session'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {connected ? (
            <span className="flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
              <Wifi size={14} />
              Live collaboration
            </span>
          ) : (
            <span className="flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 text-rose-300">
              <WifiOff size={14} />
              Disconnected
            </span>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2.5 border-b border-white/10 bg-[#1e1f22] px-3 py-2.5">
        <button
          type="button"
          onClick={() => setTool('pen')}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
            tool === 'pen'
              ? 'bg-[#8ab4f8] text-[#131314]'
              : 'bg-[#282a2c] text-[#e8eaed] hover:bg-[#36393c]'
          }`}
        >
          <Pencil size={15} />
          Pen
        </button>

        <button
          type="button"
          onClick={() => setTool('eraser')}
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
            tool === 'eraser'
              ? 'bg-[#8ab4f8] text-[#131314]'
              : 'bg-[#282a2c] text-[#e8eaed] hover:bg-[#36393c]'
          }`}
        >
          <Eraser size={15} />
          Eraser
        </button>

        <div className="flex items-center gap-1.5 border-l border-white/10 pl-2.5">
          {COLORS.map(item => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setColor(item)
                setTool('pen')
              }}
              style={{ backgroundColor: item }}
              title={item}
              className={`h-5 w-5 rounded-full border transition-transform ${
                tool === 'pen' && color === item
                  ? 'scale-110 ring-2 ring-[#8ab4f8] ring-offset-2 ring-offset-[#1e1f22]'
                  : 'border-white/20 opacity-85 hover:scale-105 hover:opacity-100'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2 border-l border-white/10 pl-2.5">
          <span className="text-xs text-[#9aa0a6]">Size</span>
          <input
            type="range"
            min="1"
            max="20"
            value={brushSize}
            onChange={event => setBrushSize(Number(event.target.value))}
            className="w-20 accent-[#8ab4f8]"
          />
          <span className="w-8 text-xs text-[#bdc1c6]">{brushSize}px</span>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title="Undo"
            className="rounded-xl bg-[#282a2c] p-2 text-[#e8eaed] transition-colors hover:bg-[#36393c] disabled:opacity-40"
          >
            <Undo2 size={16} />
          </button>

          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title="Redo"
            className="rounded-xl bg-[#282a2c] p-2 text-[#e8eaed] transition-colors hover:bg-[#36393c] disabled:opacity-40"
          >
            <Redo2 size={16} />
          </button>

          {isHost && (
            <button
              type="button"
              onClick={handleClear}
              className="flex items-center gap-1.5 rounded-xl border border-rose-400/20 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/25"
              title="Clear whiteboard (Host only)"
            >
              <Trash2 size={15} />
              Clear
            </button>
          )}

          <button
            type="button"
            onClick={downloadCanvas}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700"
          >
            <Download size={15} />
            Download
          </button>

          <button
            type="button"
            onClick={handleCloseAction}
            className="flex items-center gap-1.5 rounded-xl bg-[#282a2c] px-3 py-1.5 text-xs font-medium text-[#e8eaed] transition-colors hover:bg-[#36393c]"
            title={
              isHost
                ? 'Close whiteboard for everyone'
                : 'Hide whiteboard on your screen'
            }
          >
            <X size={15} />
            {isHost ? 'Close' : 'Hide'}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 bg-[#131314] p-3">
        <canvas
          ref={canvasRef}
          onPointerDown={startDrawing}
          onPointerMove={draw}
          onPointerUp={stopDrawing}
          onPointerCancel={stopDrawing}
          onLostPointerCapture={stopDrawing}
          className="block h-full w-full cursor-crosshair touch-none rounded-xl border border-black/15 bg-white shadow-inner"
        />
      </div>
    </div>
  )
}

export default Whiteboard