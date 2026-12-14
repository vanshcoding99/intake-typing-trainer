import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { Rect } from './renderer'

export interface FormViewerHandle {
  zoomIn(): void
  zoomOut(): void
  fitWidth(): void
  rotate(): void
  reset(): void
  focusRect(r: Rect): void
}

interface Props {
  src: string | null
  width: number
  height: number
  label: string
  /** Field to outline, in image coordinates. */
  highlight?: Rect | null
  highlightColor?: string
  className?: string
}

interface View {
  z: number
  x: number
  y: number
  rot: number
}

const MIN_Z = 0.15
const MAX_Z = 6

export const FormViewer = forwardRef<FormViewerHandle, Props>(function FormViewer(
  { src, width, height, label, highlight, highlightColor = '#f59e0b', className = '' },
  ref,
) {
  const box = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>({ z: 0.5, x: 0, y: 0, rot: 0 })
  const viewRef = useRef(view)
  viewRef.current = view
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ dist: number; z: number } | null>(null)

  const contentSize = (rot: number) =>
    rot % 180 === 0 ? { cw: width, ch: height } : { cw: height, ch: width }

  const fit = useCallback(
    (rot = viewRef.current.rot) => {
      const el = box.current
      if (!el) return
      const { cw } = contentSize(rot)
      const z = Math.max(MIN_Z, Math.min(MAX_Z, (el.clientWidth - 16) / cw))
      setView({ z, x: 8, y: 8, rot })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, height],
  )

  useLayoutEffect(() => {
    fit(0)
  }, [fit, src])

  const zoomAt = useCallback((factor: number, px?: number, py?: number) => {
    const el = box.current
    if (!el) return
    const v = viewRef.current
    const cx = px ?? el.clientWidth / 2
    const cy = py ?? el.clientHeight / 2
    const z2 = Math.max(MIN_Z, Math.min(MAX_Z, v.z * factor))
    setView({ ...v, z: z2, x: cx - (cx - v.x) * (z2 / v.z), y: cy - (cy - v.y) * (z2 / v.z) })
  }, [])

  const toContent = useCallback(
    (px: number, py: number, rot: number) => {
      const { cw, ch } = contentSize(rot)
      const dx = px - width / 2
      const dy = py - height / 2
      const a = (rot * Math.PI) / 180
      return {
        x: cw / 2 + dx * Math.cos(a) - dy * Math.sin(a),
        y: ch / 2 + dx * Math.sin(a) + dy * Math.cos(a),
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, height],
  )

  const focusRect = useCallback(
    (r: Rect) => {
      const el = box.current
      if (!el) return
      const v = viewRef.current
      const c = toContent(r.x + r.w / 2, r.y + r.h / 2, v.rot)
      const span = v.rot % 180 === 0 ? r.w : r.h
      const z = Math.max(0.4, Math.min(2.2, (el.clientWidth * 0.85) / (span + 40)))
      setView({ ...v, z, x: el.clientWidth / 2 - c.x * z, y: el.clientHeight / 2 - c.y * z })
    },
    [toContent],
  )

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => zoomAt(1.25),
      zoomOut: () => zoomAt(0.8),
      fitWidth: () => fit(),
      rotate: () => fit((viewRef.current.rot + 90) % 360),
      reset: () => fit(0),
      focusRect,
    }),
    [zoomAt, fit, focusRect],
  )

  // Ctrl+wheel (and trackpad pinch, which arrives as ctrl+wheel) zooms. Plain wheel pans.
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) {
        zoomAt(Math.exp(-e.deltaY * 0.0025), e.clientX - rect.left, e.clientY - rect.top)
      } else {
        const v = viewRef.current
        setView({
          ...v,
          x: v.x - (e.shiftKey ? e.deltaY : e.deltaX),
          y: v.y - (e.shiftKey ? 0 : e.deltaY),
        })
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  const onPointerDown = (e: React.PointerEvent) => {
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), z: viewRef.current.z }
    }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      const rect = box.current?.getBoundingClientRect()
      const target = pinch.current.z * (d / pinch.current.dist)
      if (rect)
        zoomAt(target / viewRef.current.z, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top)
      return
    }
    const v = viewRef.current
    setView({ ...v, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y })
  }
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const v = viewRef.current
    const step = 60
    const map: Record<string, () => void> = {
      '+': () => zoomAt(1.25),
      '=': () => zoomAt(1.25),
      '-': () => zoomAt(0.8),
      '0': () => fit(0),
      r: () => fit((v.rot + 90) % 360),
      w: () => fit(),
      ArrowLeft: () => setView({ ...v, x: v.x + step }),
      ArrowRight: () => setView({ ...v, x: v.x - step }),
      ArrowUp: () => setView({ ...v, y: v.y + step }),
      ArrowDown: () => setView({ ...v, y: v.y - step }),
    }
    const fn = !e.ctrlKey && !e.metaKey && !e.altKey ? map[e.key] : undefined
    if (fn) {
      e.preventDefault()
      fn()
    }
  }

  const { cw, ch } = contentSize(view.rot)
  const btn =
    'h-8 min-w-8 px-2 rounded-md text-sm font-medium bg-white/90 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-teal-600'

  return (
    <div className={`relative flex flex-col min-h-0 ${className}`}>
      <div
        className="flex items-center gap-1 p-1.5 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex-wrap"
        role="toolbar"
        aria-label="Form image controls"
      >
        <button
          type="button"
          className={btn}
          onClick={() => zoomAt(0.8)}
          aria-label="Zoom out"
          title="Zoom out (Alt+minus)"
        >
          −
        </button>
        <span
          className="text-xs tabular-nums w-12 text-center text-slate-600 dark:text-slate-300"
          aria-live="polite"
        >
          {Math.round(view.z * 100)}%
        </span>
        <button
          type="button"
          className={btn}
          onClick={() => zoomAt(1.25)}
          aria-label="Zoom in"
          title="Zoom in (Alt+plus)"
        >
          +
        </button>
        <button type="button" className={btn} onClick={() => fit()} title="Fit to width (Alt+W)">
          Fit width
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => fit((view.rot + 90) % 360)}
          title="Rotate 90 degrees (Alt+R)"
        >
          Rotate
        </button>
        <button type="button" className={btn} onClick={() => fit(0)} title="Reset view (Alt+0)">
          Reset
        </button>
      </div>
      <div
        ref={box}
        tabIndex={0}
        role="img"
        aria-label={`${label}. Use plus and minus to zoom, arrows to pan, R to rotate.`}
        className="relative flex-1 min-h-0 overflow-hidden bg-slate-300 dark:bg-slate-950 cursor-grab active:cursor-grabbing touch-none select-none focus-visible:outline-2 focus-visible:outline-teal-600 focus-visible:-outline-offset-2"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        onContextMenu={(e) => e.preventDefault()}
      >
        {src ? (
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{
              width: cw,
              height: ch,
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`,
            }}
          >
            <div
              className="absolute"
              style={{
                width,
                height,
                left: (cw - width) / 2,
                top: (ch - height) / 2,
                transform: `rotate(${view.rot}deg)`,
              }}
            >
              <img
                src={src}
                width={width}
                height={height}
                alt=""
                draggable={false}
                className="block pointer-events-none shadow-lg"
              />
              {highlight && (
                <div
                  className="absolute pointer-events-none rounded"
                  style={{
                    left: highlight.x - 6,
                    top: highlight.y - 6,
                    width: highlight.w + 12,
                    height: highlight.h + 12,
                    outline: `4px solid ${highlightColor}`,
                    boxShadow: `0 0 0 9999px rgba(0,0,0,0.18)`,
                  }}
                />
              )}
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 grid place-items-center text-slate-600 dark:text-slate-400 text-sm">
            Preparing form…
          </div>
        )}
      </div>
    </div>
  )
})
