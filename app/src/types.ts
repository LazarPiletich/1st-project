import type { Case } from './engine/morph'
/** [word, lemma, tag, ending length, reason, glued to previous, alternative readings] */
export type Tk = [string, (string | 0)?, (string | 0)?, number?, (string | 0)?, (0 | 1)?, (string[] | 0)?]
/** An annotated Serbian sentence. */
export interface Sr { s: string; k: Tk[]; p?: [number, number, Case][] }
export type Rich = (string | Sr)[]
export type Level = 'A0' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1'
export const LEVELS: Level[] = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1']
export interface Item { id: string; d: number; en: string; sr: Sr; alt?: string[]; note?: Rich }
export type Step = { k: 'dia'; kind: string; a: string[] } | { k: 'card'; h: string; b: Rich } | { k: 'ex'; sr: Sr; en: string }
export interface Q { sr: Sr; en: string; a: Sr[] }
export interface Lesson {
  n: number; id: string; level: Level; sr: Sr; en: string; can: string; field: string; words: string[]
  steps: Step[]; items: Item[]; write: string; speak: { p: string; sr: Sr; en: string }; life: string; gen: string[]
  pairs?: { q: string; p: [string, string][] }
}
export interface Line { who?: string; sr: Sr; en: string }
export interface Text { id: string; level: Level; lesson?: number; kind?: string; sr: Sr; en: string; lines: Line[]; qs: Q[] }
export interface LessonInfo { n: number; id: string; level: Level; sr: string; en: string; can: string; field: string; items: number; words: string[]; cards: string[] }
export interface TextInfo { id: string; level: Level; lesson?: number; kind?: string; sr: string; en: string; words: number }
