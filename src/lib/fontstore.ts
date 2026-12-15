// Fonts the user has uploaded, kept in this browser (IndexedDB) and nowhere else. They are not
// part of a design file: a design records the family name only.

export interface StoredFont {
  /** "custom:" + family. */
  id: string
  family: string
  files: { slot: 400 | 600 | 700; styleName: string; fileName: string; data: ArrayBuffer }[]
  /** The maker has marked a file as not to be embedded in documents. */
  restricted: boolean
  added: string
}

const DB = 'badgeforge'
const STORE = 'fonts'

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('This browser has no storage for fonts.'))
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Font storage could not be opened.'))
  })
}

function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode)
        const req = work(tx.objectStore(STORE))
        tx.oncomplete = () => (db.close(), resolve(req.result))
        tx.onerror = tx.onabort = () => (db.close(), reject(tx.error ?? new Error('Font storage failed.')))
      }),
  )
}

export const storedFonts = (): Promise<StoredFont[]> => run('readonly', (s) => s.getAll() as IDBRequest<StoredFont[]>).catch(() => [])
export const storeFont = (f: StoredFont): Promise<unknown> => run('readwrite', (s) => s.put(f))
export const forgetFont = (id: string): Promise<unknown> => run('readwrite', (s) => s.delete(id))
