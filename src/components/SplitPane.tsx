import { useRef, useState, type ReactNode } from 'react'

interface Props {
  left: ReactNode
  right: ReactNode
  initial?: number
  min?: number
  max?: number
  storageKey?: string
}

/** Two panes with a draggable, keyboard-adjustable divider. */
export function SplitPane({ left, right, initial = 45, min = 20, max = 75, storageKey }: Props) {
  const [pct, setPct] = useState(() => {
    const saved = storageKey ? Number(localStorage.getItem(storageKey)) : NaN
    return Number.isFinite(saved) && saved > 0 ? saved : initial
  })
  const box = useRef<HTMLDivElement>(null)
  const save = (v: number) => {
    const c = Math.max(min, Math.min(max, v))
    setPct(c)
    if (storageKey) localStorage.setItem(storageKey, String(Math.round(c)))
  }
  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault()
    const el = box.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const move = (ev: PointerEvent) => save(((ev.clientX - rect.left) / rect.width) * 100)
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  return (
    <div ref={box} className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-col" style={{ width: `${pct}%` }}>
        {left}
      </div>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize form and sheet"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={min}
        aria-valuemax={max}
        tabIndex={0}
        className="w-1.5 shrink-0 cursor-col-resize bg-slate-300 hover:bg-accent-500 focus-visible:bg-accent-600 dark:bg-slate-700"
        onPointerDown={onPointerDown}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') save(pct - 3)
          if (e.key === 'ArrowRight') save(pct + 3)
        }}
      />
      <div className="flex min-w-0 flex-1 flex-col">{right}</div>
    </div>
  )
}
