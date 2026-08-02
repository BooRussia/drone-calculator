import { useEffect, useRef, useState, forwardRef, useImperativeHandle } from 'react'

export interface SignaturePadHandle {
  hasInk: () => boolean
  toDataURL: () => string
  clear: () => void
}

interface SignaturePadProps {
  onChange?: (hasInk: boolean) => void
}

export const SignaturePad = forwardRef<SignaturePadHandle, SignaturePadProps>(
  function SignaturePad({ onChange }, ref) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const [hasInk, setHasInk] = useState(false)
    const drawing = useRef(false)
    const last = useRef({ x: 0, y: 0 })

    const paintBlank = () => {
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const cssW = canvas.clientWidth
      const cssH = canvas.clientHeight || 160
      canvas.width = Math.round(cssW * dpr)
      canvas.height = Math.round(cssH * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#f8fafc'
      ctx.fillRect(0, 0, cssW, cssH)
      ctx.lineWidth = 2.4
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = '#0b1120'
    }

    useEffect(() => {
      paintBlank()
      const onResize = () => {
        const ink = hasInk
        paintBlank()
        if (ink) {
          setHasInk(false)
          onChange?.(false)
        }
      }
      window.addEventListener('resize', onResize)
      return () => window.removeEventListener('resize', onResize)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useImperativeHandle(ref, () => ({
      hasInk: () => hasInk,
      toDataURL: () => canvasRef.current?.toDataURL('image/png') ?? '',
      clear: () => {
        paintBlank()
        setHasInk(false)
        onChange?.(false)
      },
    }))

    const pos = (e: React.PointerEvent | React.TouchEvent) => {
      const canvas = canvasRef.current!
      const r = canvas.getBoundingClientRect()
      const pt = 'touches' in e && e.touches[0] ? e.touches[0] : (e as React.PointerEvent)
      return { x: pt.clientX - r.left, y: pt.clientY - r.top }
    }

    const start = (e: React.PointerEvent) => {
      e.preventDefault()
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      if (!canvas || !ctx) return
      drawing.current = true
      const p = pos(e)
      last.current = p
      if (!hasInk) {
        setHasInk(true)
        onChange?.(true)
      }
      ctx.beginPath()
      ctx.arc(p.x, p.y, 1.2, 0, Math.PI * 2)
      ctx.fillStyle = '#0b1120'
      ctx.fill()
    }

    const move = (e: React.PointerEvent) => {
      if (!drawing.current) return
      e.preventDefault()
      const ctx = canvasRef.current?.getContext('2d')
      if (!ctx) return
      const p = pos(e)
      ctx.beginPath()
      ctx.moveTo(last.current.x, last.current.y)
      ctx.lineTo(p.x, p.y)
      ctx.stroke()
      last.current = p
    }

    const end = () => {
      drawing.current = false
    }

    return (
      <div className="sg-canvas-wrap">
        <canvas
          ref={canvasRef}
          className="sg-canvas"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
        />
        <div className="sg-canvas-base" />
        {!hasInk && <div className="sg-canvas-hint">Draw your signature here</div>}
        <button
          type="button"
          className="sg-canvas-clear"
          onClick={() => {
            paintBlank()
            setHasInk(false)
            onChange?.(false)
          }}
        >
          Clear
        </button>
      </div>
    )
  },
)
