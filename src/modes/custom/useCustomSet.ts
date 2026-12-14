import type { FieldKey } from '../../data/fields'
import type { RenderedForm } from '../../forms/renderer'

export interface CustomSetForms {
  fields: FieldKey[]
  answers: Record<FieldKey, string>[]
  forms: (RenderedForm | null)[]
  ready: boolean
  error?: string
}

/** Placeholder until custom sets are added. */
export function useCustomSetForms(id: string | null): CustomSetForms {
  return {
    fields: [],
    answers: [],
    forms: [],
    ready: !id,
    error: id ? 'Custom sets are not available yet.' : undefined,
  }
}
