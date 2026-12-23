/**
 * Compiles content/ into JSON the app ships. Every Serbian sentence is
 * annotated here, once, so the browser never analyses course text.
 */
import fs from 'node:fs'
import path from 'node:path'
import { readLexicon } from './lex'
import { Lexicon } from '../src/engine/index'
import { analyse, show, type Sent } from '../src/engine/analyse'

const root = path.join(import.meta.dirname, '..')
const out = path.join(root, 'src/data')
fs.mkdirSync(out, { recursive: true })
const report = process.argv.includes('--report')
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7)
const read = (f: string) => fs.readFileSync(path.join(root, 'content', f), 'utf8')
const exists = (f: string) => fs.existsSync(path.join(root, 'content', f))

const open = readLexicon()
const freqFile = path.join(root, 'content/lexicon/ranks.json')
const ranks: Record<string, number> = fs.existsSync(freqFile) ? JSON.parse(fs.readFileSync(freqFile, 'utf8')) : {}
for (const l of open) if (ranks[l.id]) l.rank = ranks[l.id]
const lx = new Lexicon(open)

const problems: string[] = []
let nSent = 0, nTok = 0, nUnsure = 0
const strip = (s: string) => s.replace(/\{[^}]*\}/g, '')

/** Annotated sentence, packed: [w, lemma, tag, ending, reason, glue, alternatives] */
type Packed = { s: string; k: unknown[][]; p?: [number, number, string][] }
const cache = new Map<string, Packed>()
function ann(text: string, where: string, quiet = false): Packed {
  text = text.trim()
  const hit = cache.get(text)
  if (hit) return hit
  const a: Sent = analyse(text, lx)
  nSent++; nTok += a.toks.filter((t) => t.l).length; nUnsure += a.unsure.length
  if (a.unknown.length && !quiet) problems.push(`${where}: UNKNOWN ${a.unknown.join(', ')}  «${text}»`)
  if (report && !quiet && (!only || where.startsWith(only))) console.log(`${where} ${show(a, true)}`)
  const k = a.toks.map((t) => {
    const x: unknown[] = [t.w, t.l ?? 0, t.t ?? 0, t.e ?? 0, t.r ?? 0, t.s ?? 0, t.a ?? 0]
    while (x.length > 1 && !x[x.length - 1]) x.pop()
    return x
  })
  const r: Packed = { s: strip(text), k, ...(a.pp.length ? { p: a.pp as Packed['p'] } : {}) }
  cache.set(text, r)
  return r
}

/** Text with *Serbian* inside English: split into plain strings and annotated snippets. */
function rich(s: string, where: string): (string | Packed)[] {
  return s.split(/(\*[^*]+\*)/).filter(Boolean).map((x) => {
    if (!x.startsWith('*')) return x
    const t = x.slice(1, -1)
    if (/^-|[…+=→]/.test(t) || /^[a-zčćšžđ]$/.test(t)) return { s: t, k: t.split(' ').map((w) => [w]) }
    return ann(t, where, true)
  })
}
/** "(Ja) idem / Idem ja" → main answer and every accepted variant. */
function variants(s: string): string[] {
  const all: string[] = []
  for (const v of s.split(' / ')) {
    let list = [v.trim()]
    while (list.some((x) => /\([^)]*\)/.test(x))) {
      list = list.flatMap((x) => {
        const m = x.match(/\(([^)]*)\)\s*/)
        if (!m) return [x]
        const cap = (y: string) => y.charAt(0).toUpperCase() + y.slice(1)
        return [cap(x.replace(m[0], '').trim()), x.replace(m[0], m[1] + (m[0].endsWith(' ') ? ' ' : ''))]
      })
    }
    all.push(...list)
  }
  return [...new Set(all)]
}

// ── lessons ─────────────────────────────────────────────────────────
interface Item { id: string; d: number; en: string; sr: Packed; alt?: string[]; note?: (string | Packed)[] }
const lessons: any[] = []
const texts: any[] = []
const sentences: { sr: Packed; en: string; src: string }[] = []

for (const file of ['a0', 'a1', 'a2', 'b1', 'b2', 'c1']) {
  if (!exists(`lessons/${file}.txt`)) continue
  let L: any = null, T: any = null
  for (const [ln, line] of read(`lessons/${file}.txt`).split('\n').entries()) {
    if (!line.trim() || line.startsWith('#')) continue
    const where0 = `${file}:${ln + 1}`
    if (line.startsWith('@ ')) {
      const [n, id, level, sr, en] = line.slice(2).split('|')
      L = { n: +n, id, level, sr: ann(sr, where0, true), en, steps: [], items: [], qs: [] }
      lessons.push(L); T = null
      continue
    }
    const f = line.split('|'), k = f[0], where = `L${L.n}`
    if (k === 'can') L.can = f[1]
    else if (k === 'field') L.field = f[1]
    else if (k === 'words') {
      L.words = f[1].split(' ').map((w) => w.replace(/_/g, ' '))
      for (const w of L.words) if (!lx.get(w)) problems.push(`${where}: words: no lemma "${w}"`)
    } else if (k === 'dia') L.steps.push({ k: 'dia', kind: f[1], a: f.slice(2) })
    else if (k === 'card') {
      const plain = f[2].replace(/\*/g, '')
      if (plain.split(/\s+/).length > 62) problems.push(`${where}: card over 60 words (${plain.split(/\s+/).length}) "${f[1]}"`)
      L.steps.push({ k: 'card', h: f[1], b: rich(f[2], where) })
    } else if (k === 'ex') { const e = { sr: ann(f[1], where), en: f[2] }; L.steps.push({ k: 'ex', ...e }); sentences.push({ ...e, src: `l${L.n}` }) }
    else if (k === 'text') { T = { id: `l${L.n}`, level: L.level, lesson: L.n, sr: ann(f[1], where, true), en: f[2], lines: [], qs: [] }; texts.push(T) }
    else if (line.startsWith('>')) {
      const [who, sr, en] = line.slice(1).split('|')
      if (!en) problems.push(`${where0}: line without English: ${line}`)
      T.lines.push({ ...(who ? { who } : {}), sr: ann(sr, where), en })
      sentences.push({ sr: ann(sr, where), en, src: `l${L.n}` })
    } else if (k === 'q') T.qs.push({ sr: ann(f[1], where), en: f[2], a: f.slice(3).map((x) => ann(x, where, true)) })
    else if (k === 't') {
      const v = variants(f[3])
      const it: Item = { id: `${L.id}-${L.items.length + 1}`, d: +f[1], en: f[2], sr: ann(v[0], where) }
      if (v.length > 1) it.alt = v.slice(1).map(strip)
      for (const x of v.slice(1)) { const a = analyse(x, lx); if (a.unknown.some((u) => !/^(kaži|kazaću|par|zidaju|ajmo)$/i.test(u))) problems.push(`${where}: UNKNOWN in variant ${a.unknown.join(', ')} «${x}»`) }
      if (f[4]) it.note = rich(f[4], where)
      L.items.push(it)
      sentences.push({ sr: it.sr, en: it.en, src: `l${L.n}` })
    } else if (k === 'pairs') L.pairs = { q: f[1], p: f[2].split(';').map((x) => x.split('=').map((y) => y.trim())) }
    else if (k === 'write') L.write = f[1]
    else if (k === 'speak') L.speak = { p: f[1], sr: ann(f[2], where), en: f[3] }
    else if (k === 'life') L.life = f[1]
    else if (k === 'gen') L.gen = f[1].split(' ')
    else problems.push(`${where0}: unknown line type "${k}"`)
  }
}

for (const L of lessons) {
  for (const need of ['can', 'words', 'write', 'speak', 'life', 'gen']) if (!L[need]) problems.push(`L${L.n}: missing ${need}`)
  if (L.items.length < 6) problems.push(`L${L.n}: only ${L.items.length} items`)
  if (!texts.some((t) => t.lesson === L.n)) problems.push(`L${L.n}: no text`)
  if (L.steps[0]?.k !== 'dia') problems.push(`L${L.n}: must open with a diagram`)
}

const extra = path.join(import.meta.dirname, 'build-rest.ts')
if (fs.existsSync(extra)) await (await import('./build-rest')).default({ ann, lessons, open, out, problems, read, rich, root, texts })

console.log(`${lessons.length} lessons, ${texts.length} texts, ${nSent} sentences, ${nTok} words tagged, ${nUnsure} marked ambiguous`)
if (problems.length) { console.log(`\n${problems.length} problems:`); console.log(problems.slice(0, 900).join('\n')) }
