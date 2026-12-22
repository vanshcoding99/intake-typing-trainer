import { useEffect, useState } from 'react'
import type { FieldKey } from '../data/fields'
import type { MemberRecord } from '../data/types'
import { renderForm, type RenderedForm, type RenderStyle } from './renderer'

/** Renders forms one after another so the first is ready quickly. Revokes image URLs on cleanup. */
export function useRenderedForms(
  records: MemberRecord[] | null,
  fields: readonly FieldKey[],
  style: RenderStyle,
  seed: string,
): (RenderedForm | null)[] {
  const [forms, setForms] = useState<(RenderedForm | null)[]>([])
  const styleKey = JSON.stringify(style)
  const fieldKey = fields.join(',')
  useEffect(() => {
    if (!records) return
    let cancelled = false
    const made: RenderedForm[] = []
    setForms(records.map(() => null))
    ;(async () => {
      for (let i = 0; i < records.length; i++) {
        if (cancelled) return
        const f = await renderForm(records[i], fields, style, seed)
        if (cancelled) {
          URL.revokeObjectURL(f.url)
          return
        }
        made.push(f)
        setForms((prev) => {
          const next = [...prev]
          next[i] = f
          return next
        })
      }
    })().catch((err: unknown) => console.warn('Form rendering failed', err))
    return () => {
      cancelled = true
      for (const f of made) URL.revokeObjectURL(f.url)
    }
    // style and fields are compared by value through their keys.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records, styleKey, fieldKey, seed])
  return forms
}

export function styleFrom(cfg: {
  fontPool: RenderStyle['fontPool']
  jitter: number
  slant: number
  messiness: number
  blur: number
  pageEffects: number
  paper?: RenderStyle['paper']
}): RenderStyle {
  return {
    fontPool: cfg.fontPool,
    jitter: cfg.jitter,
    slant: cfg.slant,
    messiness: cfg.messiness,
    blur: cfg.blur,
    pageEffects: cfg.pageEffects,
    paper: cfg.paper ?? 'boxed',
  }
}
