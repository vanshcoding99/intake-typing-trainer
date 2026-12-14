import { useEffect, useState } from 'react'
import type { FieldKey } from '../../data/fields'
import type { RenderedForm } from '../../forms/renderer'
import { getImage, useCustomSets } from './customSetStore'

export interface CustomSetForms {
  fields: FieldKey[]
  answers: Record<FieldKey, string>[]
  forms: (RenderedForm | null)[]
  ready: boolean
  error?: string
}

const EMPTY: CustomSetForms = { fields: [], answers: [], forms: [], ready: true }

/** Images and answer key of a saved custom set, ready for Exam or Practice. */
export function useCustomSetForms(id: string | null): CustomSetForms {
  const { sets, loaded, load } = useCustomSets()
  const [state, setState] = useState<CustomSetForms>(id ? { ...EMPTY, ready: false } : EMPTY)

  useEffect(() => {
    if (id && !loaded) void load()
  }, [id, loaded, load])

  const set = id ? sets.find((s) => s.id === id) : undefined
  useEffect(() => {
    if (!id) {
      setState(EMPTY)
      return
    }
    if (!loaded) return
    if (!set) {
      setState({
        ...EMPTY,
        ready: false,
        error: 'This custom set was not found in this browser. It may have been deleted.',
      })
      return
    }
    let cancelled = false
    const urls: string[] = []
    void (async () => {
      const forms = await Promise.all(
        set.forms.map(async (f) => {
          const blob = await getImage(f.imageId)
          if (!blob) return null
          const url = URL.createObjectURL(blob)
          urls.push(url)
          return {
            url,
            width: f.width,
            height: f.height,
            rects: {},
            font: 'Your upload',
          } satisfies RenderedForm
        }),
      )
      if (cancelled) return
      setState({
        fields: set.fields,
        answers: set.forms.map(
          (f) =>
            Object.fromEntries(set.fields.map((k) => [k, f.answers[k] ?? ''])) as Record<
              FieldKey,
              string
            >,
        ),
        forms,
        ready: true,
        error: forms.some((f) => !f) ? 'Some images in this set are missing.' : undefined,
      })
    })()
    return () => {
      cancelled = true
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [id, loaded, set])

  return state
}
