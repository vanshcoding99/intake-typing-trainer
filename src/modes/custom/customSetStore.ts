import type { FieldKey } from '../../data/fields'

export interface CustomSetMeta {
  id: string
  name: string
  count: number
  fields: FieldKey[]
}

/** Placeholder until custom sets are added. */
export function useCustomSetList(): CustomSetMeta[] {
  return []
}
