/** Lexicon index: every form of every word, mapped back to its readings. */
import { forms, word, type Form, type Lemma } from './morph'
import { closedClass } from './closed'

export interface Reading { l: string; t: string; e: number }
export class Lexicon {
  lemmas = new Map<string, Lemma>()
  private extra = new Map<string, Form[]>()
  private idx = new Map<string, Reading[]>()
  private cache = new Map<string, Form[]>()
  /** multi-word entries, longest first */
  phrases: string[][] = []

  constructor(open: Lemma[], index = true) {
    for (const l of open) this.lemmas.set(this.key(l), l)
    for (const { l, f } of closedClass()) { const k = this.key(l); this.lemmas.set(k, l); this.extra.set(k, f) }
    if (index) this.build()
    this.phrases = [...this.lemmas.keys()].filter((k) => word(k).includes(' ')).map((k) => word(k).toLowerCase().split(' '))
  }
  /** Fills the reverse index (every form to its readings). Slow enough to do after first paint. */
  build() { if (!this.idx.size) for (const k of this.lemmas.keys()) this.indexOne(k); return this }
  /** Two words that share a spelling but not a part of speech get distinct keys. */
  private key(l: Lemma) {
    if (l.id && !this.lemmas.has(l.id)) return l.id
    const old = this.lemmas.get(l.id)
    if (old === l) return l.id
    let n = 2
    while (this.lemmas.has(`${word(l.id)}#${n}`)) n++
    l.id = `${word(l.id)}#${n}`
    return l.id
  }
  private indexOne(k: string) {
    const seen = new Set<string>()
    for (const [f, t, e] of this.forms(k)) {
      const key = f.toLowerCase()
      if (seen.has(key + t)) continue
      seen.add(key + t)
      const a = this.idx.get(key)
      const r = { l: k, t, e }
      if (a) a.push(r); else this.idx.set(key, [r])
    }
  }
  get(id: string) { return this.lemmas.get(id) }
  forms(id: string): Form[] {
    let f = this.cache.get(id)
    if (!f) {
      const l = this.lemmas.get(id)
      if (!l) return []
      f = this.extra.get(id) ?? forms(l)
      if (l.pos === 'r' && l.o?.cmp) for (const c of l.o.cmp.split('/')) f = [...f, [c, 'r:2', 0], ['naj' + c, 'r:3', 0]]
      this.cache.set(id, f)
    }
    return f
  }
  /** A particular form of a word, e.g. form('knjiga', 'n:As'). First match wins. */
  form(id: string, tag: string): string {
    const f = this.forms(id).find(([, t]) => t.startsWith(tag))
    return f ? f[0] : ''
  }
  lookup(w: string): Reading[] { return this.idx.get(w.toLowerCase()) ?? [] }
  get size() { return this.idx.size }
}
