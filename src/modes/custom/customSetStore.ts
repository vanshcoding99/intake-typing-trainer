import { create } from 'zustand'
import { useEffect } from 'react'
import type { FieldKey } from '../../data/fields'
import { STORE_IMAGES, STORE_SETS, get, getAll, write } from './db'

export interface CustomSetMeta {
  id: string
  name: string
  count: number
  fields: FieldKey[]
}

export interface CustomForm {
  imageId: string
  width: number
  height: number
  answers: Partial<Record<FieldKey, string>>
}

export interface CustomSet extends CustomSetMeta {
  createdAt: string
  updatedAt: string
  forms: CustomForm[]
}

interface Store {
  sets: CustomSet[]
  loaded: boolean
  error?: string
  load(): Promise<void>
  save(
    set: Omit<CustomSet, 'count' | 'createdAt' | 'updatedAt'> & { createdAt?: string },
    newImages: Map<string, Blob>,
  ): Promise<void>
  remove(id: string): Promise<void>
}

export const useCustomSets = create<Store>((set, getState) => ({
  sets: [],
  loaded: false,
  async load() {
    try {
      const sets = await getAll<CustomSet>(STORE_SETS)
      sets.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      set({ sets, loaded: true, error: undefined })
    } catch (e) {
      set({ loaded: true, error: (e as Error).message })
    }
  },
  async save(input, newImages) {
    const now = new Date().toISOString()
    const prev = getState().sets.find((s) => s.id === input.id)
    const full: CustomSet = {
      ...input,
      count: input.forms.length,
      createdAt: input.createdAt ?? prev?.createdAt ?? now,
      updatedAt: now,
    }
    const keep = new Set(full.forms.map((f) => f.imageId))
    const dropped = (prev?.forms ?? []).map((f) => f.imageId).filter((id) => !keep.has(id))
    await write([STORE_SETS, STORE_IMAGES], (tx) => {
      const images = tx.objectStore(STORE_IMAGES)
      for (const [id, blob] of newImages) if (keep.has(id)) images.put(blob, id)
      for (const id of dropped) images.delete(id)
      tx.objectStore(STORE_SETS).put(full)
    })
    await getState().load()
  },
  async remove(id) {
    const s = getState().sets.find((x) => x.id === id)
    await write([STORE_SETS, STORE_IMAGES], (tx) => {
      for (const f of s?.forms ?? []) tx.objectStore(STORE_IMAGES).delete(f.imageId)
      tx.objectStore(STORE_SETS).delete(id)
    })
    await getState().load()
  },
}))

export function getImage(id: string): Promise<Blob | undefined> {
  return get<Blob>(STORE_IMAGES, id)
}

/** Saved custom sets, loaded from IndexedDB on first use. */
export function useCustomSetList(): CustomSetMeta[] {
  const { sets, loaded, load } = useCustomSets()
  useEffect(() => {
    if (!loaded) void load()
  }, [loaded, load])
  return sets
}
