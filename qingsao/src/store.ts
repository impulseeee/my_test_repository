import { openDB } from 'idb'
import type { Filter, Quad } from './vision'
export type Look = { quad: Quad; turns: number; filter: Filter; brightness: number; contrast: number }
export type Page = Look & { id: string; source: Blob; auto: Quad; preview: Blob; thumbnail: string }
export type Scan = { id: string; title: string; pages: Page[]; updated: number; sample?: string }
export type Summary = Omit<Scan, 'pages'> & { count: number; cover: string }
export type Settings = {
  detect: boolean
  enhance: boolean
  examples: boolean
  paper: 'auto' | 'a4' | 'letter'
  quality: 'high' | 'normal' | 'small'
  layout: 'grid' | 'list'
}
export const defaults: Settings = {
  detect: true,
  enhance: true,
  examples: true,
  paper: 'auto',
  quality: 'high',
  layout: 'grid',
}
export const full: Quad = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
]
export const uid = () => crypto.randomUUID?.() || Date.now().toString(32) + Math.random().toString(36).slice(2)
export function asset(path: string) {
  return window.bundledImages?.[path] || './' + path
}
export const examples: Summary[] = [
  ['contract', '合作协议书'],
  ['notes', '高数课堂笔记'],
  ['mountain', '山野之间'],
  ['coffee', '咖啡小票'],
].map(([id, title], i) => ({
  id,
  title,
  cover: asset('examples/' + id + '.jpg'),
  count: 1,
  updated: -i,
  sample: id,
}))
export function newTitle() {
  const d = new Date()
  return '扫描 ' + d.toLocaleDateString('sv-SE').slice(5) + ' ' + d.toTimeString().slice(0, 5).replace(':', '.')
}
export function summary({ pages, ...doc }: Scan): Summary {
  return { ...doc, count: pages.length, cover: pages[0].thumbnail }
}
export function preference<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('miao-' + key) || 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function remember(key: string, value: unknown) {
  try {
    localStorage.setItem('miao-' + key, JSON.stringify(value))
  } catch {
    /* Private mode */
  }
}
const db = Promise.resolve()
  .then(() =>
    openDB('miaosao-local', 1, {
      upgrade(store) {
        store.createObjectStore('records')
        store.createObjectStore('covers')
      },
    }),
  )
  .catch(() => null)
const memory = new Map<string, Scan>()
export async function library(): Promise<Summary[]> {
  return (await db)?.getAll('covers') ?? []
}
export async function read(id: string): Promise<Scan | undefined> {
  return memory.get(id) || (await db)?.get('records', id)
}
export async function write(doc: Scan) {
  const base = await db
  if (base)
    try {
      const tx = base.transaction(['records', 'covers'], 'readwrite')
      await Promise.all([
        tx.objectStore('records').put(doc, doc.id),
        tx.objectStore('covers').put(summary(doc), doc.id),
        tx.done,
      ])
      memory.delete(doc.id)
      return true
    } catch {
      /* Fall back to tab storage so exports and edits are still available. */
    }
  memory.set(doc.id, doc)
  return false
}
export async function erase(id: string) {
  const base = await db
  if (base) {
    const tx = base.transaction(['records', 'covers'], 'readwrite')
    await Promise.all([tx.objectStore('records').delete(id), tx.objectStore('covers').delete(id), tx.done])
  }
  memory.delete(id)
}
export const isFile = location.protocol === 'file:' || !!window.bundledImages
declare global {
  interface Window {
    bundledImages?: Record<string, string>
    MiaoAndroid?: {
      begin: (name: string, mime: string) => boolean
      append: (chunk: string) => boolean
      finish: () => boolean
      abort?: () => void
      shareLast?: () => boolean
    }
    releases?: { android?: string; offline?: string; source?: string }
  }
}
