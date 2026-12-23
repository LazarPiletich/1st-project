/** Reads the hand-written lexicon source files into Lemma objects. */
import fs from 'node:fs'
import path from 'node:path'
import type { Lemma, Pos } from '../src/engine/morph'

const dir = path.join(import.meta.dirname, '../content/lexicon')
const lines = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8').split('\n').map((l) => l.trimEnd()).filter((l) => l && !l.startsWith('# '))
const KEYS = new Set(['p', 'gov', 'hr'])

function opts(s = ''): { o: Record<string, string>; p?: string; gov?: string; hr?: string } {
  const o: Record<string, string> = {}, meta: Record<string, string> = {}
  const hr = s.match(/hr=(.+?)(?=\s+(?:[a-z0-9]+=|(?:sg|pl|an|sh|ov|ns|se|def|nocmp|soft)(?:\s|$))|$)/)
  if (hr) { meta.hr = hr[1].trim(); s = s.replace(hr[0], '') }
  for (const t of s.split(' ').filter(Boolean)) {
    const i = t.indexOf('=')
    const k = i < 0 ? t : t.slice(0, i), v = i < 0 ? '' : t.slice(i + 1)
    if (KEYS.has(k)) meta[k] = v
    else o[k] = v
  }
  return { o, p: meta.p, gov: meta.gov, hr: meta.hr }
}

export function readLexicon(): Lemma[] {
  const out: Lemma[] = []
  let field = ''
  for (const l of fs.readFileSync(path.join(dir, 'nouns.txt'), 'utf8').split('\n')) {
    if (l.startsWith('# ')) { field = l.slice(2); continue }
    if (!l.trim()) continue
    const [w, g, en, op] = l.split('|')
    const { o, hr } = opts(op)
    out.push({ id: w.replace(/_/g, ' '), pos: 'n', g: g as 'm', en, o, hr, ...(field ? { field } : {}) } as Lemma)
  }
  for (const l of lines('verbs.txt')) {
    const [w, pr, asp, en, op] = l.split('|')
    const { o, p, gov, hr } = opts(op)
    out.push({ id: w, pos: 'v', pr, asp: asp as 'i', en, o, pair: p, gov, hr })
  }
  for (const l of lines('adjectives.txt')) {
    const [w, st, en, op] = l.split('|')
    const { o, hr } = opts(op)
    out.push({ id: w.replace(/_/g, ' '), pos: 'a', en, o: { ...o, st }, hr })
  }
  for (const l of lines('other.txt')) {
    const [w, pos, en, cmp] = l.split('|')
    out.push({ id: w.replace(/_/g, ' '), pos: pos as Pos, en, o: cmp ? { cmp } : {} })
  }
  return out
}
