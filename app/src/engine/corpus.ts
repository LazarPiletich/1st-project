import type { Lesson, Sr, Text } from '../types'
/** Every translated sentence of the loaded levels, each once. */
export function corpusOf(levels: { lessons: Lesson[]; texts: Text[] }[]): { sr: Sr; en: string; alt?: string[]; n?: number }[] {
  const m = new Map<string, { sr: Sr; en: string; alt?: string[]; n?: number }>()
  for (const { lessons, texts } of levels) {
    for (const L of lessons) { for (const i of L.items) m.set(i.sr.s, { sr: i.sr, en: i.en, alt: i.alt, n: L.n }); for (const s of L.steps) if (s.k === 'ex' && !m.has(s.sr.s)) m.set(s.sr.s, { sr: s.sr, en: s.en, n: L.n }) }
    for (const t of texts) for (const l of t.lines) if (l.sr && !m.has(l.sr.s) && !/\(|\.\.\./.test(l.en)) m.set(l.sr.s, { sr: l.sr, en: l.en, n: t.lesson })
  }
  return [...m.values()]
}
