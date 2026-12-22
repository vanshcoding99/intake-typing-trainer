import { useMemo } from 'react'
import { genOptionsFor } from '../../data/difficulty'
import type { FieldKey } from '../../data/fields'
import { generateRecords } from '../../data/generator'
import type { MemberRecord } from '../../data/types'
import type { RenderedForm } from '../../forms/renderer'
import { styleFrom, useRenderedForms } from '../../forms/useRenderedForms'
import type { ExamSession } from '../../store/exam'
import { useCustomSetForms } from '../custom/useCustomSet'

export interface ExamSource {
  fields: FieldKey[]
  answers: Record<FieldKey, string>[]
  forms: (RenderedForm | null)[]
  records: MemberRecord[] | null
  ready: boolean
  error?: string
}

type SourceInput = Pick<ExamSession, 'seed' | 'config' | 'fields' | 'genExtra' | 'customSetId'> & {
  tricks?: { lateFile: number | null }
}

/** Answer key and form images for a session, from the generator or a custom set. */
export function useExamSource(s: SourceInput | null): ExamSource {
  // A late file from the manager is one extra record at the end.
  const extra = s?.tricks && s.tricks.lateFile !== null ? 1 : 0
  const stableKey = s
    ? JSON.stringify([s.seed, s.config, s.fields, s.genExtra ?? null, s.customSetId ?? null, extra])
    : ''
  const records = useMemo(() => {
    if (!s || s.customSetId) return null
    return generateRecords(
      genOptionsFor({ ...s.config, fields: s.fields }, s.seed, {
        ...s.genExtra,
        count: s.config.fileCount + extra,
      }),
    )
    // Regenerate only when the inputs change, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stableKey])
  const generated = useRenderedForms(
    records,
    s?.fields ?? [],
    styleFrom(
      s?.config ?? { fontPool: 'neat', jitter: 0, slant: 0, messiness: 0, blur: 0, pageEffects: 0 },
    ),
    s?.seed ?? '',
  )
  const custom = useCustomSetForms(s?.customSetId ?? null)
  if (s?.customSetId) {
    return {
      fields: custom.fields,
      answers: custom.answers,
      forms: custom.forms,
      records: null,
      ready: custom.ready,
      error: custom.error,
    }
  }
  return {
    fields: s?.fields ?? [],
    answers: records?.map((r) => r.answers) ?? [],
    forms: generated,
    records,
    ready: !!records,
  }
}
