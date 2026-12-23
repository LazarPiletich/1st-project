/**
 * Paradigm generator. A lexicon entry plus its declension or conjugation class
 * produces every form of the word, with the length of the ending so the UI can
 * colour the ending and leave the stem alone.
 *
 * Tags:  n:<case><num><gender>     nouns       n:Asf
 *        a:<case><num><gender><deg> adjectives  a:Gsm1   (deg 1 2 3)
 *        p:<case><num><gender>     pronouns     p:Dsm
 *        v:p1s v:i2s v:lms v:f1s v:o1s v:m3s v:n v:g v:h   verbs
 *        t:<case><num><gender>     passive participle
 *        r s c q x u               adverb, preposition, conjunction, particle, interjection, numeral
 */
export type Case = 'N' | 'G' | 'D' | 'A' | 'V' | 'I' | 'L'
export const CASES: Case[] = ['N', 'G', 'D', 'A', 'V', 'I', 'L']
export type Pos = 'n' | 'a' | 'p' | 'v' | 'r' | 's' | 'c' | 'q' | 'x' | 'u'

export interface Lemma {
  id: string            // dictionary form, with "#2" for homographs
  pos: Pos
  en: string
  g?: 'm' | 'f' | 'n'   // gender
  o?: Record<string, string>  // options (irregular stems and forms)
  asp?: 'i' | 'p' | 'b' // aspect
  pr?: string           // present, 1st person singular
  pair?: string         // aspect partner
  gov?: string          // case the verb asks for
  rank?: number
  hr?: string           // Croatian/Bosnian counterpart, recognise only
}
/** [form, tag, endingLength] */
export type Form = [string, string, number]

export const word = (id: string) => id.replace(/#.*/, '')
const SOFT = /(š|ž|č|ć|đ|j|lj|nj|dž|c)$/
const SOFT_ADJ = /(š|ž|č|ć|đ|j|lj|nj|dž)$/

export const sib = (s: string) => s.replace(/[td]k$/, 'c').replace(/k$/, 'c').replace(/g$/, 'z').replace(/h$/, 's')
export const pal = (s: string) => s.replace(/sc$/, 'šč').replace(/(k|c)$/, 'č').replace(/(g|z)$/, (m) => (m === 'g' ? 'ž' : 'z')).replace(/h$/, 'š')
export function jot(s: string): string {
  if (/št$/.test(s)) return s
  if (/st$/.test(s)) return s.replace(/st$/, 'šć')
  if (/zd$/.test(s)) return s.replace(/zd$/, 'žđ')
  if (/sl$/.test(s)) return s.replace(/sl$/, 'šlj')
  if (/zn$/.test(s)) return s.replace(/zn$/, 'žnj')
  if (/sn$/.test(s)) return s.replace(/sn$/, 'šnj')
  if (/[bpvmf]$/.test(s)) return s + 'lj'
  const m: Record<string, string> = { t: 'ć', d: 'đ', s: 'š', z: 'ž', l: 'lj', n: 'nj', k: 'č', g: 'ž', h: 'š', c: 'č' }
  if (/(lj|nj|dž)$/.test(s)) return s
  if (/r$/.test(s)) return s + 'j'
  const last = s.slice(-1)
  return m[last] ? s.slice(0, -1) + m[last] : s
}

function nounForms(l: Lemma): Form[] {
  const w = word(l.id), o = l.o ?? {}, g = l.g!
  const out: Form[] = []
  const add = (stem: string, end: string, tag: string) => out.push([stem + end, 'n:' + tag + g, end.length])
  const over = (key: string, tag: string, stem: string): boolean => {
    if (!o[key]) return false
    for (const f of o[key].split('/')) {
      let i = 0
      while (i < stem.length && i < f.length - 1 && stem[i] === f[i]) i++
      out.push([f, 'n:' + tag + g, f.length - i])
    }
    return true
  }
  const sg = !('pl' in o), pl = !('sg' in o)

  // Plural of an irregular noun may live on another gender (deca, braća): option "plg".
  if (g === 'm' && !/[a]$/.test(w) || (g === 'm' && o.st)) {
    const nomEnd = /[oe]$/.test(w) && !o.st ? w.slice(-1) : ''
    let st = o.st ?? (nomEnd ? w.slice(0, -1) : /(i|u)o$/.test(w) ? w : w)
    const inS = 'in' in o ? st.replace(/in$/, '') : ''
    const soft = SOFT.test(st)
    const an = 'an' in o
    if (sg) {
      const keepNom = o.st && w.startsWith(o.st) ? w.slice(o.st.length) : nomEnd
      out.push([w, 'n:Nsm', keepNom.length])
      over('gs', 'Gs', st) || add(st, 'a', 'Gs')
      over('ds', 'Ds', st) || add(st, 'u', 'Ds')
      if (o.as) over('as', 'As', st)
      else if (an) over('gs', 'As', st) || add(st, 'a', 'As')
      else out.push([w, 'n:Asm', keepNom.length])
      over('voc', 'Vs', st) || (nomEnd ? add(st, nomEnd, 'Vs') : (soft && !/c$/.test(st)) || (!an && /[kgh]$/.test(st)) ? add(st, 'u', 'Vs') : (/ar$/.test(st) && an && add(st, 'u', 'Vs'), add(pal(st), 'e', 'Vs')))
      over('ins', 'Is', st) || add(st, soft || nomEnd === 'e' ? 'em' : 'om', 'Is')
      over('ls', 'Ls', st) || add(st, 'u', 'Ls')
    }
    if (pl) {
      const mono = (st.match(/[aeiou]/g) ?? []).length + (/[^aeiou]r[^aeiou]/.test(st) || /^r[^aeiou]/.test(st) ? 1 : 0) <= 1
      const long = 'ov' in o || (mono && !('sh' in o) && !o.pst && !o.st || (o.st && 'ov' in o))
      const base = o.pst ?? (inS || st)
      const ps = long ? base + (SOFT.test(base) ? 'ev' : 'ov') : base
      over('np', 'Np', ps) || add(sib(ps), 'i', 'Np')
      over('np', 'Vp', ps) || add(sib(ps), 'i', 'Vp')
      over('gp', 'Gp', ps) || add(o.st && !long && !o.pst && !inS && /a[^aeiou]+$/.test(w) ? w : ps, 'a', 'Gp')
      over('ap', 'Ap', ps) || add(ps, 'e', 'Ap')
      for (const c of ['D', 'I', 'L']) over('dp', c + 'p', ps) || add(sib(ps), 'ima', c + 'p')
    }
  } else if ((/a$/.test(w) && g !== 'n') || (g === 'f' && /e$/.test(w))) {
    const st = w.slice(0, -1)
    if (sg) {
      add(st, 'a', 'Ns'); over('gs', 'Gs', st) || add(st, 'e', 'Gs')
      const d = 'ns' in o ? st : sib(st)
      over('ds', 'Ds', st) || add(d, 'i', 'Ds')
      add(st, 'u', 'As')
      over('voc', 'Vs', st) || add(st, /ic$/.test(st) && (st.match(/[aeiou]/g) ?? []).length > 1 ? 'e' : 'o', 'Vs')
      add(st, 'om', 'Is')
      over('ds', 'Ls', st) || add(d, 'i', 'Ls')
    }
    if (pl) {
      add(st, 'e', 'Np'); add(st, 'e', 'Ap'); add(st, 'e', 'Vp')
      over('gp', 'Gp', st) || add(st, 'a', 'Gp')
      for (const c of ['D', 'I', 'L']) add(st, 'ama', c + 'p')
    }
  } else if (g === 'f') {
    const st = o.st ?? w
    if (sg) {
      out.push([w, 'n:Nsf', 0]); over('as', 'As', st) || out.push([w, 'n:Asf', 0])
      for (const c of ['G', 'D', 'V', 'L']) add(st, 'i', c + 's')
      over('ins', 'Is', st) || (add(/ć$|č$|š$|ž$|đ$/.test(st) ? st : jot(st), 'u', 'Is'), add(st, 'i', 'Is'))
    }
    if (pl) {
      for (const c of ['N', 'A', 'V']) add(st, 'i', c + 'p')
      over('gp', 'Gp', st) || add(st, 'i', 'Gp')
      over('dp', 'Dp', st) || add(st, 'ima', 'Dp')
      over('dp', 'Ip', st) || add(st, 'ima', 'Ip')
      over('dp', 'Lp', st) || add(st, 'ima', 'Lp')
    }
  } else {
    // neuter: -o, -e, and the -n- / -t- extenders (ime → imena, dugme → dugmeta)
    const ext = o.ext ?? ''
    const end = /[oe]$/.test(w) || (!sg && /a$/.test(w)) ? w.slice(-1) : ''
    const st = ext ? w + ext : w.slice(0, w.length - end.length)
    const soft = SOFT.test(st) || /(št|žd)$/.test(st) || end === 'e'
    if (sg) {
      out.push([w, 'n:Nsn', ext ? 0 : end.length], [w, 'n:Asn', ext ? 0 : end.length], [w, 'n:Vsn', ext ? 0 : end.length])
      over('gs', 'Gs', st) || add(st, 'a', 'Gs'); over('ds', 'Ds', st) || add(st, 'u', 'Ds'); over('ds', 'Ls', st) || add(st, 'u', 'Ls')
      over('ins', 'Is', st) || add(st, soft && !ext ? 'em' : 'om', 'Is')
    }
    if (pl) {
      const ps = o.pst ?? st
      for (const c of ['N', 'A', 'V']) add(ps, 'a', c + 'p')
      over('gp', 'Gp', ps) || add(ps, 'a', 'Gp')
      for (const c of ['D', 'I', 'L']) add(sib(ps), 'ima', c + 'p')
    }
  }
  return out
}

/** Endings shared by adjectives, participles, ordinals and adjective-like pronouns. */
export function adjForms(lem: string, stem: string, pos: 'a' | 'p' | 't', deg: string, def: boolean, softIn?: boolean): Form[] {
  const out: Form[] = []
  const soft = softIn ?? SOFT_ADJ.test(stem)
  const o = soft ? 'e' : 'o'
  const add = (end: string, tag: string) => out.push([stem + end, `${pos}:${tag}${deg}`, end.length])
  const zero = def ? 'i' : ''
  const nom = (tag: string) => out.push([lem, `${pos}:${tag}${deg}`, zero ? 1 : 0])
  nom('Nsm')
  if (!def) add('i', 'Nsm')
  nom('Asm')
  if (!def) add('i', 'Asm')
  add(o + 'g', 'Asm'); add(o + 'ga', 'Asm')
  add('i', 'Vsm')
  for (const g of 'mn') {
    add(o + 'g', 'Gs' + g); add(o + 'ga', 'Gs' + g)
    for (const c of 'DL') { add(o + 'm', c + 's' + g); add(soft ? 'emu' : 'ome', c + 's' + g); if (!soft) add('omu', 'D' + 's' + g) }
    add('im', 'Is' + g)
  }
  for (const c of 'NAV') add(o, c + 'sn')
  add('a', 'Nsf'); add('a', 'Vsf'); add('e', 'Gsf'); add('oj', 'Dsf'); add('u', 'Asf'); add('om', 'Isf'); add('oj', 'Lsf')
  add('i', 'Npm'); add('i', 'Vpm'); add('e', 'Apm')
  add('e', 'Npf'); add('e', 'Vpf'); add('e', 'Apf')
  add('a', 'Npn'); add('a', 'Vpn'); add('a', 'Apn')
  for (const g of 'mfn') {
    add('ih', 'Gp' + g)
    for (const c of 'DIL') { add('im', c + 'p' + g); add('ima', c + 'p' + g) }
  }
  return out
}

function adjectiveForms(l: Lemma): Form[] {
  const w = word(l.id), o = l.o ?? {}
  if ('ind' in o) return ['m', 'f', 'n'].flatMap((g) => CASES.flatMap((c) => ['s', 'p'].map((n) => [w, `a:${c}${n}${g}1`, 0] as Form)))
  const def = 'def' in o
  const stem = o.st ?? (def ? w.slice(0, -1) : w)
  const out = adjForms(w, stem, 'a', '1', def, 'soft' in o ? true : undefined)
    .filter(([f, t]) => !('poss' in o && f === stem + 'i' && t[3] === 's'))
  if (!('nocmp' in o) && (!def || o.cmp)) {
    const cmp = o.cmp ?? stem + 'iji'
    for (const c of cmp.split('/')) {
      out.push(...adjForms(c, c.slice(0, -1), 'a', '2', true, true))
      out.push(...adjForms('naj' + c, 'naj' + c.slice(0, -1), 'a', '3', true, true))
    }
  }
  return out
}

export interface VerbParts { inf: string; stem: string; pres: string; p3: string; ls: string; lm: string }

function verbForms(l: Lemma): Form[] {
  const w = word(l.id), o = l.o ?? {}
  const out: Form[] = []
  const pr = l.pr!
  const push = (f: string, tag: string, e: number) => { for (const x of f.split('/')) out.push([x, 'v:' + tag, e]) }
  push(w, 'n', w.endsWith('ći') ? 2 : 2)
  // present
  const th = pr.slice(-2, -1)
  const ps = pr.slice(0, -2)
  if (/[aei]m$/.test(pr)) {
    push(pr, 'p1s', 2); push(ps + th + 'š', 'p2s', 2); push(ps + th, 'p3s', 1)
    push(ps + th + 'mo', 'p1p', 3); push(ps + th + 'te', 'p2p', 3)
  }
  const p3 = o.p3 ?? (th === 'a' ? ps + 'aju' : th === 'i' ? ps + 'e' : ps + 'u')
  push(p3, 'p3p', th === 'a' && !o.p3 ? 3 : 1)
  // imperative
  if (o.imp !== '-') {
    const p3s = p3.split('/')[0]
    const is = p3s.replace(/(ju|u|e)$/, (m) => (m === 'ju' ? 'j' : ''))
    const base = o.imp ?? (is.endsWith('j') && !/[lnd]j$/.test(is) ? is : is + 'i')
    const e = base.endsWith('i') ? 1 : 0
    push(base, 'i2s', e); push(base + 'mo', 'i1p', e + 2); push(base + 'te', 'i2p', e + 2)
  }
  // l-participle
  const inf0 = w.replace(/ti$|ći$/, '')
  const lm = o.lm ?? inf0 + 'o'
  const ls = o.ls ?? (o.lm ? o.lm.replace(/ao$/, '').replace(/o$/, '') + 'l' : inf0 + 'l')
  push(lm, 'lms', 1)
  for (const [t, e] of [['lfs', 'a'], ['lns', 'o'], ['lmp', 'i'], ['lfp', 'e'], ['lnp', 'a']]) push(ls + e, t, 1)
  // future (contracted; -ći verbs keep the infinitive whole)
  if (!w.endsWith('ći')) {
    for (const [t, e] of [['f1s', 'ću'], ['f2s', 'ćeš'], ['f3s', 'će'], ['f1p', 'ćemo'], ['f2p', 'ćete'], ['f3p', 'će']])
      push(w.slice(0, -2).replace(/s$/, 'š') + e, t, e.length)
  }
  // aorist
  if (o.aor !== '-') {
    const vst = o.aor?.endsWith('-') ? o.aor.slice(0, -1) : inf0
    const vs = (!o.aor || o.aor.endsWith('-')) && /[aeiou]$/.test(vst)
    if (vs) for (const [t, e] of [['o1s', 'h'], ['o2s', ''], ['o3s', ''], ['o1p', 'smo'], ['o2p', 'ste'], ['o3p', 'še']]) push(vst + e, t, e.length)
    else {
      const [as, a3] = (o.aor ?? ls.replace(/l$/, '')).split(',')
      push(as + 'oh', 'o1s', 2); push(a3 ?? pal(as) + 'e', 'o2s', 1); push(a3 ?? pal(as) + 'e', 'o3s', 1)
      push(as + 'osmo', 'o1p', 4); push(as + 'oste', 'o2p', 4); push(as + 'oše', 'o3p', 3)
    }
  }
  if (o.impf) for (const [t, e] of [['m1s', 'h'], ['m2s', 'še'], ['m3s', 'še'], ['m1p', 'smo'], ['m2p', 'ste'], ['m3p', 'hu']]) push(o.impf + e, t, e.length)
  // verbal adverbs
  if (l.asp !== 'p') push(p3.split('/')[0] + 'ći', 'g', 2)
  if (l.asp !== 'i') push(/[aeiou]$/.test(inf0) && !o.lm ? inf0 + 'vši' : lm.replace(/o$/, '') + 'vši', 'h', 3)
  // passive participle
  if (o.pp !== '-') {
    const inf = inf0
    const pp = o.pp ?? (/a$/.test(inf) ? inf + 'n' : /nu$/.test(inf) ? inf + 't' : /i$/.test(inf) ? jot(inf.slice(0, -1)) + 'en' : '')
    if (pp) out.push(...adjForms(pp, pp, 't', '', false))
  }
  return out
}

export function forms(l: Lemma): Form[] {
  if (l.pos === 'n') return 'nomonly' in (l.o ?? {}) ? nounForms(l).filter(([, t]) => /^n:[NAV]/.test(t)) : nounForms(l)
  if (l.pos === 'a') return adjectiveForms(l)
  if (l.pos === 'v') return l.pr ? verbForms(l) : []
  return [[word(l.id), l.pos, 0]]
}
