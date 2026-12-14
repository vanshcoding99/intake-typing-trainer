import { useEffect, useRef } from 'react'
import { drawSnippet, type SnippetOptions } from '../forms/renderer'

interface Props extends Partial<Omit<SnippetOptions, 'seed'>> {
  text: string
  seed: string
  /** Accessible description. Never the text itself, so the answer is not in the page. */
  label: string
  className?: string
}

/** Handwritten text drawn on a canvas, so it cannot be selected or searched. */
export function HandwrittenText({ text, seed, label, className = '', ...o }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const key = JSON.stringify(o)
  useEffect(() => {
    if (!ref.current) return
    void drawSnippet(ref.current, text, {
      fontPool: o.fontPool ?? 'all',
      jitter: o.jitter ?? 0.6,
      slant: o.slant ?? 0.5,
      messiness: o.messiness ?? 0.4,
      blur: o.blur ?? 0.4,
      size: o.size ?? 48,
      paper: o.paper,
      minWidth: o.minWidth,
      seed,
    })
    // Options are compared by value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, seed, key])
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      className={`max-w-full select-none ${className}`}
    />
  )
}
