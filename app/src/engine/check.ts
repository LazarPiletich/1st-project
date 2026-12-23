/**
 * Compares a typed Serbian answer with everything the item accepts and, when it
 * is wrong, says which single thing went wrong.
 */
import type { Lexicon } from './index'
import { word, type Case } from './morph'
import { fold, shortcuts, toLat } from './translit'
import { CASE, isNominal, reading, why } from './explain'
import type { Sr } from '../types'

export type Err = 'case' | 'clitic' | 'aspect' | 'gender' | 'number' | 'person' | 'spelling' | 'word' | 'missing' | 'extra' | 'variant' | 'order'
export interface Verdict { ok: boolean; msg?: string; err?: Err; got?: string; want?: string; case?: Case; best?: string }

const clean = (s: string) => toLat(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/[.,!?;:„“”"()…–—]/g, ' ').replace(/\s+/g, ' ').trim()
const SUBJ = /^(ja|ti|on|ona|mi|vi|oni|one)$/
const CLIT = ['li', 'sam si smo ste su ću ćeš će ćemo ćete bih bi bismo biste', 'mi ti mu joj nam vam im', 'me te ga je ju nas vas ih', 'se', 'je']
const isCl = (x: string) => CLIT.some((c) => c.split(' ').includes(x))
/** Croatian and Bosnian words he may type from habit. */
const variantMap = new Map<string, string>()
export function loadVariants(lx: Lexicon) {
  if (variantMap.size) return
  for (const l of lx.lemmas.values()) if (l.hr) for (const h of l.hr.split(/[\/,] ?/)) { const f = fold(h.replace(/\(.*\)/, '').trim()); if (f && !f.includes(' ') && f !== fold(word(l.id))) variantMap.set(f, word(l.id)) }
}

/** Every accepted answer, with subject pronouns optional. */
export function accepted(main: string, alt: string[] = []): string[] {
  const out = new Set<string>()
  for (const a of [main, ...alt]) {
    const c = clean(a); out.add(c)
    const t = c.split(' ')
    if (SUBJ.test(t[0]) && t.length > 2) { if (!isCl(t[1])) out.add(t.slice(1).join(' ')) }
    if (t.length > 1) out.add(c.replace(/^da li je l'/, "je l'"))
    if (/^da li /.test(c) && t.length > 3) { const v = t[2]; if (!isCl(v)) out.add([v, 'li', ...t.slice(3)].join(' ')) }
    if (/\bkada\b/.test(c)) out.add(c.replace(/\bkada\b/g, 'kad'))
    else if (/\bkad\b/.test(c)) out.add(c.replace(/\bkad\b/g, 'kada'))
    if (/\bnikad\b/.test(c)) out.add(c.replace(/\bnikad\b/g, 'nikada'))
    if (/\bs [^szšž]/.test(c)) out.add(c.replace(/\bs (?=[^szšž])/g, 'sa '))
    if (/\bsa [^szšžm]/.test(c)) out.add(c.replace(/\bsa (?=[^szšžm])/g, 's '))
  }
  return [...out]
}

/** Clitics together, in train order, straight after the first word or phrase. */
export function cliticsOk(t: string[], phrase = 2): { ok: boolean; why?: 'first' | 'late' | 'order' } {
  const at = t.map((x, i) => (isCl(x) ? i : -1)).filter((i) => i >= 0)
  if (!at.length) return { ok: true }
  if (at[0] === 0) return { ok: false, why: 'first' }
  const run = t.slice(at[0], at[0] + at.length)
  if (!run.every(isCl)) return { ok: false, why: 'late' }
  let car = -1
  for (const [i, x] of run.entries()) {
    const opts = CLIT.map((c, k) => (c.split(' ').includes(x) ? k : -1)).filter((k) => k >= 0)
    const next = x === 'je' && i === run.length - 1 ? opts.at(-1)! : opts.find((k) => k > car) ?? -9
    if (next <= car) return { ok: false, why: 'order' }
    car = next
  }
  if (at[0] > phrase) return { ok: false, why: 'late' }
  return { ok: true }
}

const lev = (a: string, b: string) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}
const align = (a: string[], b: string[]) => {
  const n = a.length, m = b.length, c = (x: string, y: string) => (x === y ? 0 : fold(x) === fold(y) ? 0.1 : lev(x, y) <= Math.max(1, Math.min(x.length, y.length) / 2) ? 0.6 : 1.2)
  const d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c(a[i - 1], b[j - 1]))
  const out: [string | null, string | null, number][] = []
  let i = n, j = m
  while (i || j) {
    if (i && j && Math.abs(d[i][j] - d[i - 1][j - 1] - c(a[i - 1], b[j - 1])) < 1e-6) { out.unshift([a[i - 1], b[j - 1], j - 1]); i--; j-- }
    else if (i && Math.abs(d[i][j] - d[i - 1][j] - 1) < 1e-6) { out.unshift([a[i - 1], null, j]); i-- }
    else { out.unshift([null, b[j - 1], j - 1]); j-- }
  }
  return { cost: d[n][m], out }
}

export function check(input: string, sr: Sr, alt: string[] | undefined, lx: Lexicon, opt: { strictOrder?: boolean } = {}): Verdict {
  const acc = accepted(sr.s, alt)
  const raw = clean(input), typed = clean(shortcuts(toLat(input)))
  if (!raw) return { ok: false, msg: 'Nothing written yet.' }
  if (acc.includes(raw) || acc.includes(typed)) return { ok: true }
  const f = fold(raw), f2 = fold(typed)
  const near = acc.find((a) => fold(a) === f || fold(a) === f2)
  if (near) return { ok: true, msg: `Right. Spelled with the marks: ${near}`, best: near }

  const T = typed.split(' ')
  // same words, another order
  const key = (x: string[]) => x.filter((w) => !/^(ja|mi|vi|oni)$/.test(w) || x.indexOf(w) > 1).map(fold).sort().join(' ')
  const same = acc.find((a) => key(a.split(' ')) === key(T) && !(/^(ja|mi|vi|oni) /.test(a) && T[0] !== a.split(' ')[0] && isCl(T[0])))
  if (same) {
    const c = cliticsOk(T)
    // A preposition may move as long as it keeps its own word; clauses and lists may not be reshuffled.
    const PREP = /^(od|u|na|iz|s|sa|za|o|po|kod|do|bez|zbog|pre|posle)$/, W = same.split(' ')
    const prepsKept = W.every((w, i) => !PREP.test(w) || T.some((t, j) => t === w && T[j + 1] === W[i + 1])) && !PREP.test(T.at(-1)!)
    const simple = !/[,;:]/.test(sr.s) && prepsKept && !/\b(da|koji|koja|koje|kad|ako|jer|što|a|ali|i|ne|nego)\b/.test(same)
    if (!c.ok) return { ok: false, err: 'clitic', best: same, msg: c.why === 'first' ? `"${T[0]}" cannot open a sentence. It leans on the first word.` : c.why === 'order' ? 'The right words, but the little words are out of order. Helper, dative, accusative, se, je.' : 'The right words, but the little words come too late. They stand second.' }
    if (simple && !opt.strictOrder) return { ok: true, msg: `Also correct. The most neutral order: ${sr.s}` }
    return { ok: false, err: 'order', best: same, msg: 'All the right words. The order is what differs.' }
  }
  // Croatian or Bosnian word
  for (const x of T) { const v = variantMap.get(fold(x)); if (v && !acc.some((a) => a.split(' ').includes(x))) return { ok: false, err: 'variant', got: x, want: v, msg: `"${x}" is Croatian or Bosnian. In Serbian it is ${v}. Everyone will understand you, but it stands out in Belgrade.` } }

  let best = acc[0], ba = align(T, acc[0].split(' '))
  for (const a of acc.slice(1)) { const x = align(T, a.split(' ')); if (x.cost < ba.cost) { ba = x; best = a } }
  const diffs = ba.out.filter(([a, b]) => a !== b && !(a && b && fold(a) === fold(b)))
  const base: Verdict = { ok: false, best }
  if (!diffs.length) return { ok: true }
  const subs = diffs.filter(([a, b]) => a && b)
  const main = sr.k.filter((k) => /[\p{L}\d]/u.test(k[0]))
  const tokFor = (b: string) => { const i = main.findIndex((k) => k[0].toLowerCase() === b); return i < 0 ? -1 : sr.k.indexOf(main[i]) }
  // starog/staroga, svom/svojem: the same form in two lengths
  const twin = (a: string, b: string) => { const k = sr.k[tokFor(b)]; if (!k?.[1] || !k[2] || /^a:[NA]sm/.test(k[2] as string)) return false; return lx.forms(k[1] as string).some((x) => x[1] === k[2] && fold(x[0]) === fold(a)) }
  if (diffs.every(([a, b]) => a && b && twin(a, b))) return { ok: true }
  if (diffs.length > 2 && diffs.length > best.split(' ').length * 0.6) return { ...base, err: 'word', msg: 'Far off this time. Compare the two, word by word.' }
  for (const [a, b] of subs) {
    const i = tokFor(b!)
    const k = i >= 0 ? sr.k[i] : undefined
    const l = k?.[1] ? lx.get(k[1] as string) : undefined
    if (k && l && k[2]) {
      const hit = lx.forms(l.id).filter((x) => fold(x[0]) === fold(a!))
      if (hit.length) {
        const want = k[2] as string
        if (isNominal(want)) {
          const h = hit.find((x) => x[1][3] === want[3] && x[1][2] === 'N') ?? hit.find((x) => x[1][3] === want[3]) ?? hit[0]
          const c = want[2] as Case
          if (h[1][2] !== c) return { ...base, err: 'case', case: c, got: a!, want: k[0], msg: `"${a}" is ${CASE[h[1][2] as Case].en}. Here you need the ${CASE[c].en}. ${why(sr, i, lx)?.why ?? ''}` }
          if (h[1][3] !== want[3]) return { ...base, err: 'number', case: c, got: a!, want: k[0], msg: `Right case, wrong number: "${a}" is ${h[1][3] === 's' ? 'singular' : 'plural'}.` }
          return { ...base, err: 'gender', case: c, got: a!, want: k[0], msg: `"${a}" does not match the gender of the word it belongs to.` }
        }
        const hv = hit[0][1]
        if (/^v:l/.test(hv) && /^v:l/.test(want)) return { ...base, err: 'gender', got: a!, want: k[0], msg: want === 'v:lms' && hv === 'v:lfs' ? `"${a}" is what a woman says about herself. As a man, end it in -o.` : `The past form must match who did it. "${a}" is ${reading(hv)}.` }
        return { ...base, err: 'person', got: a!, want: k[0], msg: `Right verb, wrong form. "${a}" is ${reading(hv, l)}.` }
      }
      if (l.pos === 'v' && l.pair) {
        const pr = lx.get(l.pair) ?? lx.get(word(l.pair))
        if (pr && lx.forms(pr.id).some((x) => fold(x[0]) === fold(a!))) return { ...base, err: 'aspect', got: a!, want: k[0], msg: `"${a}" is from ${word(pr.id)}, the ${pr.asp === 'p' ? 'perfective: a finished result' : 'imperfective: a process or habit'}. Here you need the ${l.asp === 'p' ? 'perfective' : 'imperfective'}.` }
      }
    }
    if (lev(fold(a!), fold(b!)) <= 1 && b!.length > 3) return { ...base, err: 'spelling', got: a!, want: b!, msg: `Nearly. One letter off: ${b}` }
  }
  if (subs.length) { const [a, b] = subs[0]; return { ...base, err: 'word', got: a!, want: b!, msg: `"${a}" is not the word here. Look at "${b}".` } }
  const ex = diffs.find(([a, b]) => a && !b), mi = diffs.find(([a, b]) => b && !a)
  if (mi) return { ...base, err: isCl(mi[1]!) ? 'clitic' : 'missing', want: mi[1]!, msg: isCl(mi[1]!) ? `The little word "${mi[1]}" is missing.` : `Something is missing: "${mi[1]}".` }
  return { ...base, err: 'extra', got: ex![0]!, msg: `"${ex![0]}" is not needed here.` }
}
