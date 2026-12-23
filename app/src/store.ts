/** Settings (localStorage, so they are there before first paint) and everything learned (IndexedDB). Nothing leaves the phone. */
import Dexie, { type Table } from 'dexie'
import { useSyncExternalStore } from 'react'
import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs'
import type { Case } from './engine/morph'
import type { Level, Sr } from './types'

export interface Settings {
  lang: 'sr' | 'both' | 'en'; script: 'lat' | 'cyr' | 'both'; cases: boolean; only: Case | ''; theme: 'auto' | 'light' | 'dark'
  newPerDay: number; voice: string; rate: number; variants: boolean; lastBackup: number; autoplay: boolean; size: number; start: number
}
const DEF: Settings = { lang: 'both', script: 'lat', cases: true, only: '', theme: 'auto', newPerDay: 10, voice: '', rate: 0.95, variants: true, lastBackup: 0, autoplay: false, size: 1, start: 0 }
const read = (): Settings => { try { return { ...DEF, ...JSON.parse(localStorage.getItem('ms') ?? '{}') } } catch { return DEF } }
let S = read()
const subs = new Set<() => void>()
export const settings = () => S
export function set(p: Partial<Settings>) {
  S = { ...S, ...p }
  try { localStorage.setItem('ms', JSON.stringify(S)) } catch { /* private mode: still works until closed */ }
  applyTheme(); subs.forEach((f) => f())
}
export function applyTheme() {
  const dark = S.theme === 'dark' || (S.theme === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.documentElement.style.setProperty('--size', String(S.size))
}
export const useSettings = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, settings)

export interface Answer { id?: number; ts: number; point: string; cas?: Case; ok: 0 | 1; ms: number; kind: string; lesson?: number; err?: string; given?: string; want?: string; en?: string; ctx: string }
export interface Point { id: string; n: number; ok: number; hist: number[]; ts: number; due?: number }
export interface VCard { id: string; due: number; added: number; prio: number; fs?: Card; sent?: Sr; en?: string; intro?: number; note?: string }
export interface LessonState { n: number; step: number; done?: number; skipped?: boolean; score?: number }
export interface TestRow { id?: number; key: string; ts: number; score: number; right: number; total: number; points: Record<string, [number, number]>; items: { q: string; want: string; got: string; ok: boolean; point: string }[]; fb?: string; ms: number }
export interface Writing { id?: number; key: string; ts: number; prompt: string; text: string; fb?: string; score?: number }
export interface Recording { id?: number; key: string; level: Level | ''; ts: number; blob: Blob; model?: string; prompt: string; secs: number; rate?: number }
export interface SessionRow { id?: number; ts: number; day: string; ms: number }

class DB extends Dexie {
  answers!: Table<Answer, number>; points!: Table<Point, string>; cards!: Table<VCard, string>; lessons!: Table<LessonState, number>
  tests!: Table<TestRow, number>; writings!: Table<Writing, number>; recordings!: Table<Recording, number>; time!: Table<SessionRow, number>; kv!: Table<{ k: string; v: unknown }, string>
  constructor() {
    super('moj-srpski')
    this.version(1).stores({ answers: '++id, ts, point, cas, ok, err', points: 'id, ts', cards: 'id, due, added', lessons: 'n, done', tests: '++id, key, ts', writings: '++id, key, ts', recordings: '++id, key, level, ts', time: '++id, &day, ts', kv: 'k' })
  }
}
export const db = new DB()
export const day = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

// ───── answers and mastery
export const mastery = (p?: Point) => { if (!p?.hist.length) return 0; let s = 0, w = 0; p.hist.forEach((x, i) => { const k = 0.82 ** (p.hist.length - 1 - i); s += x * k; w += k }); return s / w }
export type Heat = 'solid' | 'shaky' | 'none'
export const heat = (p?: Point): Heat => (!p || p.n < 3 ? 'none' : mastery(p) >= 0.8 ? 'solid' : 'shaky')
async function bump(id: string, v: number) {
  const p = (await db.points.get(id)) ?? { id, n: 0, ok: 0, hist: [], ts: 0 }
  p.n++; if (v > 0) p.ok++; p.hist = [...p.hist, v].slice(-24); p.ts = Date.now()
  const m = mastery(p); p.due = Date.now() + 864e5 * (v === 0 ? 1 : m < 0.6 ? 2 : m < 0.8 ? 4 : m < 0.9 ? 9 : 21)
  await db.points.put(p)
}
/** One answer. A right answer that took very long counts as shaky, not solid. */
export async function record(a: Omit<Answer, 'ts'>) {
  await db.transaction('rw', db.answers, db.points, async () => {
    await db.answers.add({ ...a, ts: Date.now() })
    const v = a.ok ? (a.ms > 45000 && a.kind !== 'type' && a.kind !== 'listen' ? 0.6 : 1) : 0
    await bump(a.point, v)
    if (a.cas) await bump('case:' + a.cas, v)
  })
}
export const weakPoints = async (n = 5) => (await db.points.toArray()).filter((p) => !p.id.startsWith('case:') && p.n >= 3).map((p) => ({ p, m: mastery(p) })).filter((x) => x.m < 0.8).sort((a, b) => a.m - b.m).slice(0, n).map((x) => x.p)
export const duePoints = async () => (await db.points.toArray()).filter((p) => !p.id.startsWith('case:') && (p.due ?? 0) < Date.now()).sort((a, b) => mastery(a) - mastery(b))

// ───── word cards
const F = fsrs({ enable_fuzz: true, request_retention: 0.9 })
const later = new Map<string, number>()
export async function addWord(id: string, o: { sent?: Sr; en?: string; prio?: number } = {}) {
  const c = await db.cards.get(id)
  if (c) { if ((o.prio ?? 0) > c.prio || (!c.sent && o.sent)) await db.cards.put({ ...c, prio: Math.max(c.prio, o.prio ?? 0), sent: c.sent ?? o.sent, en: c.en ?? o.en }); return false }
  await db.cards.put({ id, due: 0, added: Date.now(), prio: o.prio ?? 0, sent: o.sent, en: o.en }); return true
}
export async function queue(max = 40): Promise<VCard[]> {
  const all = await db.cards.toArray(), now = Date.now(), today = day()
  const due = all.filter((c) => c.fs && c.due <= now).sort((a, b) => a.due - b.due)
  const intro = all.filter((c) => c.intro && day(c.intro) === today).length
  const fresh = all.filter((c) => !c.fs).sort((a, b) => b.prio - a.prio || a.added - b.added).slice(0, Math.max(0, S.newPerDay - intro))
  const out: VCard[] = []; let i = 0, j = 0
  while (out.length < max && (i < due.length || j < fresh.length)) { if (j < fresh.length && (i >= due.length || out.length % 4 === 3)) out.push(fresh[j++]); else out.push(due[i++]) }
  return out
}
export async function rate(c: VCard, g: 1 | 2 | 3 | 4) {
  const now = new Date(), fs = c.fs ? { ...c.fs, due: new Date(c.fs.due), last_review: c.fs.last_review ? new Date(c.fs.last_review) : undefined } : createEmptyCard(now)
  const r = F.next(fs as Card, now, g as Grade)
  await db.cards.put({ ...c, fs: r.card, due: +r.card.due, intro: c.intro ?? Date.now() })
  later.set(c.id, +r.card.due)
  return r.card
}
export const nextIn = (c: VCard, g: 1 | 2 | 3 | 4) => { const now = new Date(), fs = c.fs ? { ...c.fs, due: new Date(c.fs.due), last_review: c.fs.last_review ? new Date(c.fs.last_review) : undefined } : createEmptyCard(now); const m = (+F.next(fs as Card, now, g as Grade).card.due - +now) / 6e4; return m < 60 ? `${Math.max(1, Math.round(m))} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d` }
export { Rating }
export const known = (c: VCard) => !!c.fs && c.fs.stability >= 14

// ───── time spent: counts only while the page is visible and touched within the last minute
let touched = 0
export function clockIn() {
  const t = () => { touched = Date.now() }
  for (const e of ['pointerdown', 'keydown', 'scroll']) addEventListener(e, t, { passive: true })
  setInterval(async () => {
    if (document.hidden || Date.now() - touched > 6e4) return
    const d = day()
    await db.transaction('rw', db.time, async () => { const r = await db.time.where('day').equals(d).first(); if (r) await db.time.update(r.id!, { ms: r.ms + 15000 }); else await db.time.add({ day: d, ts: Date.now(), ms: 15000 }) }).catch(() => {})
  }, 15000)
}

// ───── where he is in the course
export interface Place { kind: 'lesson' | 'test' | 'exam' | 'weak' | 'final' | 'over'; week: number; n?: number }
export const EXAMS: Record<number, Level> = { 4: 'A0', 14: 'A1', 26: 'A2', 36: 'B1', 44: 'B2', 50: 'C1' }
export function place(ls: LessonState[], tests: TestRow[]): Place {
  const done = new Set(ls.filter((l) => l.done).map((l) => l.n)), t = new Set(tests.map((x) => x.key))
  for (let w = 1; w <= 50; w++) {
    for (const n of [2 * w - 1, 2 * w]) if (!done.has(n)) return { kind: 'lesson', week: w, n }
    const skippedBoth = ls.filter((l) => (l.n === 2 * w - 1 || l.n === 2 * w) && l.skipped).length === 2
    const key = EXAMS[w] ? `exam-${EXAMS[w]}` : `week-${w}`
    if (!t.has(key) && !skippedBoth) return { kind: EXAMS[w] ? 'exam' : 'test', week: w }
  }
  if (!t.has('weak-51')) return { kind: 'weak', week: 51 }
  if (!t.has('final')) return { kind: 'final', week: 52 }
  return { kind: 'over', week: 52 }
}

// ───── backup
const b64 = (b: Blob) => new Promise<string>((r) => { const f = new FileReader(); f.onload = () => r(String(f.result)); f.readAsDataURL(b) })
export async function backup(withAudio = true): Promise<File> {
  const o: Record<string, unknown> = { app: 'moj-srpski', v: 1, ts: Date.now(), settings: S }
  for (const t of ['answers', 'points', 'cards', 'lessons', 'tests', 'writings', 'time', 'kv'] as const) o[t] = await db.table(t).toArray()
  o.recordings = withAudio ? await Promise.all((await db.recordings.toArray()).map(async (r) => ({ ...r, blob: await b64(r.blob) }))) : []
  return new File([JSON.stringify(o)], `moj-srpski-${day()}.json`, { type: 'application/json' })
}
export async function restore(f: File): Promise<string> {
  const o = JSON.parse(await f.text())
  if (o.app !== 'moj-srpski') throw new Error('This file is not a Moj srpski backup.')
  const recs = await Promise.all((o.recordings ?? []).map(async (r: Omit<Recording, 'blob'> & { blob: string }) => ({ ...r, blob: await (await fetch(r.blob)).blob() })))
  await db.transaction('rw', db.tables, async () => {
    for (const t of ['answers', 'points', 'cards', 'lessons', 'tests', 'writings', 'time', 'kv'] as const) { await db.table(t).clear(); await db.table(t).bulkPut(o[t] ?? []) }
    await db.recordings.clear(); await db.recordings.bulkPut(recs)
  })
  set({ ...o.settings })
  return `${o.answers?.length ?? 0} answers, ${o.cards?.length ?? 0} words, ${recs.length} recordings`
}
/** Placement test answers weigh more, so the map is readable after twenty minutes. */
export const seed = async (id: string, v: number) => { for (let i = 0; i < 3; i++) await bump(id, v) }
export const dueNow = async (id: string) => { const p = await db.points.get(id); if (p) await db.points.put({ ...p, due: 0 }) }
