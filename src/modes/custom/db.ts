/** A tiny promise wrapper around IndexedDB. Everything stays in this browser. */
const DB_NAME = 'intake-trainer'
const VERSION = 1
export const STORE_SETS = 'customSets'
export const STORE_IMAGES = 'images'

let dbPromise: Promise<IDBDatabase> | null = null

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser does not support IndexedDB, so custom sets cannot be saved.'))
      return
    }
    const req = indexedDB.open(DB_NAME, VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_SETS))
        db.createObjectStore(STORE_SETS, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(STORE_IMAGES)) db.createObjectStore(STORE_IMAGES)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Could not open the local database.'))
  })
  dbPromise.catch(() => (dbPromise = null))
  return dbPromise
}

const wrap = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

export async function getAll<T>(store: string): Promise<T[]> {
  const db = await openDb()
  return wrap(db.transaction(store).objectStore(store).getAll() as IDBRequest<T[]>)
}

export async function get<T>(store: string, key: string): Promise<T | undefined> {
  const db = await openDb()
  return wrap(db.transaction(store).objectStore(store).get(key) as IDBRequest<T | undefined>)
}

/** Run several writes in one transaction. */
export async function write(stores: string[], fn: (tx: IDBTransaction) => void): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite')
    fn(tx)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () =>
      reject(tx.error ?? new Error('Saving was cancelled. The browser may be out of space.'))
  })
}
