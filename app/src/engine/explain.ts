/** Turns tags and reason codes into plain English. Used by the word panel and by the worked steps after every drill. */
import type { Lexicon } from './index'
import { CASES, word, type Case, type Lemma } from './morph'
import { PREPS } from './closed'
import type { Sr, Tk } from '../types'

export const CASE: Record<Case, { sr: string; en: string; q: string; qen: string }> = {
  N: { sr: 'nominativ', en: 'nominative', q: 'ko? šta?', qen: 'who? what?' },
  G: { sr: 'genitiv', en: 'genitive', q: 'koga? čega?', qen: 'of whom? of what?' },
  D: { sr: 'dativ', en: 'dative', q: 'kome? čemu?', qen: 'to whom? to what?' },
  A: { sr: 'akuzativ', en: 'accusative', q: 'koga? šta?', qen: 'whom? what?' },
  V: { sr: 'vokativ', en: 'vocative', q: 'oslovljavanje', qen: 'calling someone' },
  I: { sr: 'instrumental', en: 'instrumental', q: 's kim? čim?', qen: 'with whom? by what?' },
  L: { sr: 'lokativ', en: 'locative', q: 'o kome? o čemu?', qen: 'about whom? where?' },
}
export { CASES }
const G: Record<string, string> = { m: 'masculine', f: 'feminine', n: 'neuter' }
const N: Record<string, string> = { s: 'singular', p: 'plural' }
const P: Record<string, string> = { '1s': 'I', '2s': 'you', '3s': 'he, she, it', '1p': 'we', '2p': 'you (plural or polite)', '3p': 'they' }

export const isNominal = (t?: string | 0) => !!t && /^[napt]:/.test(t)
export const caseOf = (t?: string | 0): Case | undefined => (isNominal(t) ? ((t as string)[2] as Case) : undefined)
export const numOf = (t: string) => t[3] as 's' | 'p'
export const genOf = (t: string) => t[4] as 'm' | 'f' | 'n'
export const isClitic = (w: string, t?: string | 0) => !!t && (/^(sam|si|je|smo|ste|su|ću|ćeš|će|ćemo|ćete|bih|bi|bismo|biste|se|li|me|te|ga|mi|ti|mu|joj|nam|vam|im|ih|nas|vas|ju)$/i.test(w)) && !(/^(mi|vi|nas|vas|ti)$/i.test(w) && /^p:N/.test(t as string))

/** "genitive plural, feminine noun" or "past form, he" */
/** Kažem lends reći its present, and serves both aspects. */
const says = (id: string, t: string) => id === 'reći' && t.startsWith('v:p')
export function reading(t: string, l?: Lemma): string {
  if (isNominal(t)) {
    const c = CASE[t[2] as Case], g = G[t[4]], d = t[5]
    const kind = { n: 'noun', a: 'adjective', p: 'pronoun', t: 'participle' }[t[0] as 'n']
    return `${c.en} ${N[t[3]] ?? ''}${g ? `, ${g}` : ''} ${kind}${d === '2' ? ', comparative' : d === '3' ? ', superlative' : ''}`
  }
  const k = t.slice(2), a = l && says(l.id, t) ? 'both aspects' : l?.asp === 'i' ? 'imperfective' : l?.asp === 'p' ? 'perfective' : l?.asp === 'b' ? 'both aspects' : ''
  const as = a ? `, ${a}` : ''
  if (t.startsWith('v:')) {
    const who = P[k.slice(1)] ?? ''
    if (k[0] === 'p') return `present, ${who}${as}`
    if (k[0] === 'N') return `negative present, ${who}`
    if (k[0] === 'f') return `future, ${who}${as}`
    if (k[0] === 'b') return `"will be" form after if and when, ${who}`
    if (k[0] === 'c') return `conditional helper, ${who}`
    if (k[0] === 'i') return `command, ${who}${as}`
    if (k[0] === 'o') return `aorist, ${k === 'o2s' || k === 'o3s' ? 'he, she (or you)' : who}${as}`
    if (k[0] === 'm') return `imperfect, ${who}`
    if (k[0] === 'l') return `past form, ${G[k[1]]} ${N[k[2]]}${as}`
    if (k === 'n') return `infinitive${as}`
    if (k === 'g') return 'verbal adverb: while doing'
    if (k === 'h') return 'verbal adverb: having done'
  }
  if (t.startsWith('u:')) return 'number'
  return { r: 'adverb', s: 'preposition', c: 'connecting word', q: 'small word', x: 'set word' }[t[0] as 'r'] ?? ''
}
export function dictLine(l: Lemma): string {
  if (l.pos === 'n') return `${G[l.g!]} noun`
  if (l.pos === 'v') return `verb, ${l.asp === 'i' ? 'imperfective' : l.asp === 'p' ? 'perfective' : 'both aspects'}${l.pr ? `, ${l.pr}` : ''}`
  return { a: 'adjective', p: 'pronoun', r: 'adverb', s: 'preposition', c: 'connecting word', q: 'small word', x: 'set word', u: 'number' }[l.pos as 'a'] ?? ''
}

const w = (k?: Tk) => (k ? k[0].toLowerCase() : '')
const gloss = (l?: Lemma) => (l?.en ?? '').split(/[;,(]/)[0].trim()

/** Same word, another case. */
export function inCase(lx: Lexicon, k: Tk, c: Case): string {
  const t = k[2] as string
  const f = lx.forms(k[1] as string)
  const hit = f.find((x) => x[1].startsWith(t[0] + ':' + c + t.slice(3))) ?? f.find((x) => x[1].startsWith(t[0] + ':' + c + t.slice(3, 5))) ?? f.find((x) => x[1].startsWith(t[0] + ':' + c + t[3]))
  return hit?.[0] ?? ''
}

/** Why this word has this form, and which form it is not. */
export function why(s: Sr, i: number, lx: Lexicon): { why: string; not?: string } | undefined {
  const k = s.k[i], t = k[2]
  if (!t) return
  const l = lx.get(k[1] as string)
  if (isNominal(t) && isClitic(k[0], t)) {
    const c = t[2] as Case
    return { why: `Short form, ${CASE[c].en}: ${c === 'D' ? 'the one who gets it or feels it' : c === 'G' ? 'after a word that asks for the genitive' : 'the one the action hits'}. It has no stress, so it stands second.` }
  }
  if (isNominal(t)) {
    const c = t[2] as Case, r = String(k[4] || ''), [code, arg] = r.split(':')
    const at = arg !== undefined && arg !== '' ? s.k[+arg] : undefined
    const al = at?.[1] ? lx.get(at[1] as string) : undefined
    const verb = at ? `"${w(at)}"` : 'the verb'
    const alt = (x: Case) => inCase(lx, k, x)
    const no = (x: Case, because: string) => { const f = alt(x); return f && f.toLowerCase() !== w(k) ? `Not "${f}": ${because}` : undefined }
    if (code === 'A') return { why: `It describes "${at?.[0]}", so it copies its gender, number and case: ${CASE[c].en}.`, not: no('N', 'an adjective never stays in the dictionary form when its noun moves.') }
    if (code === 'X') return { why: `It names the same person or thing as "${at?.[0]}", so it takes the same case.` }
    if (code[0] === 'P' && code.length === 2) {
      const g = PREPS[word(String(at?.[1] ?? w(at)))]?.g ?? {}
      const other = (Object.keys(g) as Case[]).find((x) => x !== c)
      const not = other ? no(other, `after "${w(at)}" that would mean ${g[other]}.`) : no('N', 'after a preposition the dictionary form is not possible.')
      return { why: `After "${w(at)}" the ${CASE[c].en} means ${g[c] ?? 'this relation'}${other ? '' : `. This preposition always asks for the ${CASE[c].en}`}.`, not }
    }
    switch (code) {
      case 'S': return { why: 'It is the subject: the one doing it. The verb agrees with it.', not: no('A', 'accusative would make it the thing the action hits.') }
      case 'B': return { why: 'It stands on the other side of "to be" and says what the subject is, so it stays in the nominative.', not: no('A', 'nothing is being done to it.') }
      case 'O': return { why: `${at ? `${verb[0] === '"' ? verb : 'The verb'} acts directly on it` : 'It is what the action hits'}: koga? šta?`, not: no('N', 'the dictionary form would make it the one doing the action.') }
      case 'D': return { why: 'It is the one who receives it or feels it: kome? čemu?', not: word(l?.id ?? '') === 'koji' ? undefined : no('A', 'accusative would make this person the object itself.') }
      case 'OD': return { why: `${verb} asks for the dative in Serbian, whatever English does.`, not: no('A', `"${gloss(al)}" takes a plain object in English, but not in Serbian.`) }
      case 'OG': return { why: `${verb} asks for the genitive.`, not: no('A', 'this verb does not take a plain object.') }
      case 'OI': return { why: `${verb} asks for the instrumental.`, not: no('A', 'this verb does not take a plain object.') }
      case 'C': return { why: `After ${w(at)} the noun takes the counting form, which looks like genitive singular.`, not: (() => { const f = lx.form(k[1] as string, `n:Gp`); return f && f !== w(k) ? `Not "${f}": that comes after five and up.` : undefined })() }
      case 'Q': return { why: `After a quantity word ("${w(at)}") comes the genitive${t[3] === 'p' ? ' plural' : ''}: some of a larger whole.`, not: no('N', 'the number or amount runs the phrase, and the noun bends.') }
      case 'GP': return { why: `It answers "whose?" or "of what?" for "${at?.[0]}".`, not: no('N', 'two nominatives in a row would name two separate things.') }
      case 'NG': return { why: 'After "nema" the missing thing goes into the genitive: none of it.', not: no('A', 'you cannot act on something that is not there.') }
      case 'IG': return { why: 'An unmeasured amount of something: some of it. That is a genitive.', not: no('A', 'accusative would mean all of it.') }
      case 'T': return { why: c === 'A' ? 'A time expression: which day, or how long. Bare accusative.' : c === 'I' ? 'Repeated time: bare instrumental.' : 'A time expression: which month, year or week. Bare genitive.' }
      case 'M': return { why: 'It is the tool or the way it is done, so bare instrumental, without "sa".', not: 'With "sa" it would become a companion instead of a tool.' }
      case 'V': return { why: 'Someone is being called or addressed.', not: no('N', 'the dictionary form talks about a person, the vocative talks to them.') }
      default: return { why: `${CASE[c].en[0].toUpperCase() + CASE[c].en.slice(1)}: ${CASE[c].q} (${CASE[c].qen})` }
    }
  }
  if (t.startsWith('v:') && l) {
    const f = t.slice(2), pair = l.pair ? word(l.pair) : ''
    if (isClitic(k[0], t)) return { why: 'A helper with no stress of its own. It stands second in its clause.' }
    const asp = says(l.id, t) ? ' Kažem is both the line and the dot: I say, I am saying.' : !pair ? '' : l.asp === 'i' ? ` It is the line: a process or habit. The finished partner is "${pair}".` : l.asp === 'p' ? ` It is the dot: one finished whole. The process partner is "${pair}".` : ''
    if (f[0] === 'l') return { why: `The past form agrees with whoever did it: ${G[f[1]]} ${N[f[2]]}.${asp}` }
    if (f[0] === 'i') return { why: l.asp === 'p' ? 'A command for one finished act, so the perfective.' : 'A general or repeated instruction, or a "don\'t", so the imperfective.' }
    if (f[0] === 'p' || f[0] === 'N') return { why: `The ending says who: ${P[f.slice(1)]}.${asp}` }
    if (f[0] === 'f') return { why: `Future glued to the verb: ${P[f.slice(1)]}.${asp}` }
    if (f[0] === 'o') return { why: `Aorist: one quick past event, ${f === 'o2s' ? 'he, she (or you)' : P[f.slice(1)]}.${asp}` }
    return asp ? { why: asp.trim() } : undefined
  }
  if (/^(se|li)$/.test(w(k))) return { why: w(k) === 'se' ? 'Belongs to the verb. It is a clitic, so it stands near the front, not next to the verb.' : 'Turns the sentence into a yes or no question. First car of the clitic train.' }
  if (t === 's') { const g = PREPS[word(String(k[1]))]?.g; if (g) return { why: Object.entries(g).map(([c, m]) => `${CASE[c as Case].en}: ${m}`).join('. ') + '.' } }
}

/** Numbered worked steps for a drill about one word. */
export function work(s: Sr, i: number, lx: Lexicon): string[] {
  const k = s.k[i], t = k[2], l = lx.get(k[1] as string), out: string[] = []
  if (!t || !l) return out
  const y = why(s, i, lx)
  if (isNominal(t)) {
    const c = t[2] as Case
    if (y) out.push(y.why)
    const base = word(l.id)
    out.push(`So the question is ${CASE[c].q} That is the ${CASE[c].en}${t[3] === 'p' ? ' plural' : ''}.`)
    if (base.toLowerCase() !== w(k)) out.push(`Dictionary form: ${base}${l.g ? `, ${G[l.g]}` : ''}. In this case it becomes ${k[0].toLowerCase()}.`)
    else out.push(`Dictionary form: ${base}. Here the form looks the same.`)
    if (y?.not) out.push(y.not)
  } else if (y) { out.push(`${word(l.id)} means "${l.en}".`, y.why); if (y.not) out.push(y.not) }
  return out
}

/** Steps for a whole translated sentence: only the words that carry the grammar. */
export function workAll(s: Sr, lx: Lexicon, max = 4): string[] {
  const scored = s.k.map((k, i) => {
    const t = k[2], r = String(k[4] || '')
    let v = 0
    if (isNominal(t) && isClitic(k[0], t)) v = 0
    else if (isNominal(t)) v = /^(S|B)$/.test(r) ? 1 : r.startsWith('A:') ? 2 : 5
    else if (t && t.startsWith('v:l')) v = 1.5
    else if (t && t.startsWith('v:') && !isClitic(k[0], t) && lx.get(String(k[1]))?.pair) v = 1.2
    return { i, v }
  }).filter((x) => x.v > 1).sort((a, b) => b.v - a.v).slice(0, max).sort((a, b) => a.i - b.i)
  const out = scored.map(({ i }) => { const y = why(s, i, lx); return y ? `${s.k[i][0]}: ${y.why}` : '' }).filter(Boolean)
  let cl: string[] = [], run: string[] = []
  for (const k of [...s.k, ['.'] as Tk]) { if (isClitic(k[0], k[2])) run.push(k[0].toLowerCase()); else { if (run.length > cl.length) cl = run; run = [] } }
  if (cl.length > 1) out.push(`Little words in order: ${cl.join(' ')}. Helper, dative, accusative, se, je.`)
  const best = scored.map(({ i }) => why(s, i, lx)?.not).filter(Boolean).at(-1)
  if (best) out.push(best)
  return out
}
