/** Loads the prewritten content. Every file is part of the offline cache. */
import { Lexicon } from './engine/index'
import type { Lemma } from './engine/morph'
import { loadVariants } from './engine/check'
import { setCorpus, setLexicon } from './engine/drills'
import { corpusOf } from './engine/corpus'
import { LEVELS, type Lesson, type LessonInfo, type Level, type Line, type Rich, type Sr, type Text, type TextInfo } from './types'

type LevelFile = { lessons: Lesson[]; texts: Text[] }
const files = import.meta.glob('./data/*.json') as Record<string, () => Promise<{ default: unknown }>>
const cache = new Map<string, Promise<unknown>>()
const J = <T,>(f: string): Promise<T> => { if (!cache.has(f)) cache.set(f, files[`./data/${f}.json`]().then((m) => m.default)); return cache.get(f) as Promise<T> }

export let lx: Lexicon
export let index: { lessons: LessonInfo[]; texts: TextInfo[] }
export async function boot() {
  const [l, i] = await Promise.all([J<Lemma[]>('lexicon'), J<typeof index>('index')])
  lx = new Lexicon(l, false); index = i; setLexicon(lx); loadVariants(lx)
}
/** The reverse index is only needed for templates and pasted text. */
export const lxFull = () => lx.build()
export const level = (l: Level) => J<LevelFile>(`level-${l}`)
export const levelOf = (n: number) => index.lessons[n - 1].level
export const lesson = async (n: number) => (await level(levelOf(n))).lessons.find((l) => l.n === n)!
export const text = async (id: string) => { const t = index.texts.find((x) => x.id === id)!; return (await level(t.level)).texts.find((x) => x.id === id)! }
let loaded = -1
/** Sentences up to and including a level become drill material. */
export async function corpusUpTo(l: Level) {
  lxFull(); const i = LEVELS.indexOf(l)
  if (i === loaded) return
  const lv = await Promise.all(LEVELS.slice(0, i + 1).map(level)); loaded = i; setCorpus(corpusOf(lv))
}
export interface Dialogue { id: string; level: Level; sr: Sr; en: string; set: string; goal: string; nodes: Record<string, { say: (Line | { en: string; who?: undefined; sr?: undefined })[]; opt: { sr: Sr; en: string; reg: 'n' | 'f' | 's'; to: string }[] }> }
export interface GrammarPage { id: string; kind: 'case' | 'topic'; sr: string; en: string; idea: string; uses: { h: string; b: Rich; sr: Sr; en: string }[]; trap: Rich }
export interface PhraseCat { sr: string; en: string; p: [string, Sr, Sr | 0, Sr | 0][] }
export const dialogues = () => J<Dialogue[]>('dialogues')
export const grammar = () => J<GrammarPage[]>('grammar')
export const phrasebook = () => J<PhraseCat[]>('phrasebook')
