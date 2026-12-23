/**
 * Context analyser. Takes a Serbian sentence, tags every word, picks one
 * reading per word from context, and records why that reading was chosen.
 * Runs at build time for all course text; in the browser only for text the
 * learner types or pastes.
 */
import type { Case } from './morph'
import { PREPS } from './closed'
import type { Lexicon, Reading } from './index'

export interface Tok {
  w: string            // as written, punctuation is its own token
  l?: string           // lemma id
  t?: string           // tag
  e?: number           // ending length
  r?: string           // reason code
  a?: string[]         // other possible readings "lemma tag" when the analyser is unsure
  s?: 1                // no space before this token
}
export interface Sent { toks: Tok[]; pp: [number, number, Case][]; unknown: string[]; unsure: number[] }

const MOD = new Set(['vrlo', 'veoma', 'jako', 'baš', 'malo', 'mnogo', 'tako', 'previše', 'suviše', 'sasvim', 'najviše', 'više', 'manje', 'još', 'dovoljno'])
const QUANT = new Set(['mnogo', 'malo', 'puno', 'nekoliko', 'koliko', 'toliko', 'ovoliko', 'dosta', 'više', 'manje', 'previše', 'premalo', 'dovoljno', 'najviše', 'pola', 'suviše', 'bezbroj'])
const MEASURE = new Set(['kilo', 'kilogram', 'litar', 'čaša', 'šolja', 'flaša', 'parče', 'komad', 'tanjir', 'porcija', 'kutija', 'hiljada', 'milion', 'stotina', 'grupa', 'kesa', 'deo', 'broj', 'kašika', 'većina', 'polovina', 'procenat', 'red'])
const TIME = new Set(['dan', 'noć', 'večer', 'podne', 'nedelja', 'sedmica', 'mesec', 'godina', 'jutro', 'veče', 'sat', 'minut', 'zima', 'leto', 'proleće', 'jesen', 'put', 'put#2', 'vikend', 'ponedeljak', 'utorak', 'sreda', 'četvrtak', 'petak', 'subota', 'vek', 'trenutak', 'januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar', 'čas', 'vreme', 'popodne', 'praznik'])
const TIMEMOD = new Set(['svaki', 'koji', 'prošli', 'sledeći', 'ovaj', 'onaj', 'taj', 'jedan', 'ceo', 'drugi', 'naredni', 'isti', 'prvi', 'poslednji', 'treći', 'četvrti', 'peti', 'šesti', 'sedmi', 'osmi', 'deveti', 'deseti'])
const PARTITIVE = new Set(['vreme', 'novac', 'sreća', 'strpljenje', 'snaga', 'mesto', 'pravo#2', 'smisao', 'posao', 'prilika', 'šansa'])
const MASS = new Set(['voda', 'hleb', 'mleko', 'meso', 'so', 'šećer', 'kafa', 'čaj', 'sok', 'pivo', 'vino', 'rakija', 'ulje', 'hrana', 'struja', 'novac', 'zemlja', 'krv', 'med', 'brašno', 'supa', 'muzika', 'nada', 'ljubav', 'pažnja', 'snaga', 'benzin', 'piletina', 'priroda'])
const NAMED = new Set(['grad', 'reka', 'ulica', 'planina', 'selo', 'hotel', 'kafana', 'trg', 'država', 'firma', 'škola', 'manastir', 'mesec', 'restoran', 'roman', 'most', 'crkva', 'jezero', 'ime'])
const COPULA = new Set(['biti', 'postati', 'postajati', 'izgledati', 'ostati', 'zvati', 'nazvati', 'značiti'])
const GIVE = new Set(['dati', 'davati', 'reći', 'govoriti', 'pričati', 'ispričati', 'poslati', 'slati', 'kupiti', 'kupovati', 'pokazati', 'pokazivati', 'objasniti', 'objašnjavati', 'doneti', 'donositi', 'pisati', 'napisati', 'javiti', 'javljati', 'odneti', 'obećati', 'obećavati', 'vratiti', 'vraćati', 'predložiti', 'preporučiti', 'preporučivati', 'prodati', 'čitati', 'pročitati', 'otvoriti', 'skuvati', 'spremiti', 'napraviti', 'pokloniti', 'dodati', 'pozajmiti', 'zahvaliti', 'poželeti', 'želeti', 'uzeti', 'dozvoliti', 'zabraniti', 'biti', 'ići', 'doći', 'prodavati', 'ostaviti', 'platiti', 'popraviti', 'naručiti', 'služiti', 'izdati', 'dostaviti', 'priznati', 'oprostiti', 'svirati', 'pevati', 'desiti', 'dogoditi', 'trebati', 'prevesti'])
const CLAUSE = new Set(['da', 'jer', 'ako', 'ali', 'dok', 'kad', 'kada', 'pa', 'iako', 'mada', 'nego', 'čim', 'pošto', 'gde', 'zašto', 'kako', 'te', 'zar', 'zato'])
/** Everyday homographs where one reading is overwhelmingly likely. */
const PRIOR: Record<string, string> = {
  je: 'biti', su: 'biti', sam: 'biti', si: 'biti', smo: 'biti', ste: 'biti', bi: 'biti', će: 'hteti', ima: 'imati', da: 'da', i: 'i', a: 'a', to: 'taj', ta: 'taj', te: 'ti', ga: 'on',
  u: 'u', o: 'o', na: 'na', po: 'po', od: 'od', do: 'do', za: 'za', sa: 's', bez: 'bez', već: 'već', što: 'što', ono: 'onaj', ona: 'ona', one: 'oni', oni: 'oni', on: 'on', put: 'put', puta: 'put#2', radi: 'raditi', sto: 'sto', baš: 'baš',
  dana: 'dan', vrata: 'vrata', kola: 'kola', kući: 'kući', sve: 'sav', svi: 'sav', jedno: 'jedan', pravo: 'pravo', sad: 'sad', sada: 'sada', isto: 'isto', kosu: 'kosa', more: 'more', pomoću: 'pomoću', ko: 'ko', kod: 'kod', kom: 'koji', gore: 'gore', dole: 'dole',
  budi: 'biti', budite: 'biti', piti: 'piti', pila: 'piti', sela: 'selo', sedi: 'sedeti', beži: 'bežati', vodi: 'voditi', vode: 'voda', para: 'pare', pare: 'pare', dela: 'deo', stoji: 'stajati#2', stoje: 'stajati#2', stajao: 'stajati#2', stajala: 'stajati#2', stajali: 'stajati#2', staje: 'stajati',
  doma: 'dom', stane: 'stati', stan: 'stan', stani: 'stati', stari: 'star', mene: 'ja', kaže: 'reći', dobro: 'dobro', može: 'moći', srpski: 'srpski', engleski: 'engleski', oka: 'oko', kraj: 'kraj', loše: 'loše', najbolje: 'najbolje', cela: 'ceo', zna: 'znati', drugi: 'drugi', drugo: 'drugi', prvo: 'prvo',
  srećno: 'srećno', malo: 'malo', mnogo: 'mnogo', više: 'mnogo', sela_: 'selo', hvala: 'hvala', nas: 'mi', vas: 'vi', nam: 'mi', vam: 'vi', im: 'oni', ih: 'oni', joj: 'ona', mu: 'on', njih: 'oni', njega: 'on', njemu: 'on', njim: 'on', bića: 'biti', biću: 'biti', nemoj: 'nemoj', sećam: 'sećati', slaže: 'slagati#2', slažem: 'slagati#2', slažu: 'slagati#2', slažemo: 'slagati#2', bude: 'biti', budem: 'biti', budu: 'biti', budeš: 'biti', budemo: 'biti', budete: 'biti',
  ocu: 'otac', samo: 'samo', nema: 'nemati', bole: 'boleti', čisti: 'čistiti', selo: 'selo', vuče: 'Vuk', vuka: 'Vuk', pošto: 'pošto', mora: 'morati', bol: 'bol', gosti: 'gost', posle: 'posle', godine: 'godina', dugo: 'dugo', najviše: 'najviše', domaći: 'domaći', domaće: 'domaći#2', domaća: 'domaći#2', vrlo: 'vrlo', polako: 'polako', najbolji: 'dobar', bolje: 'dobro', gleda: 'gledati', čeka: 'čekati', čas: 'čas', moli: 'moliti', molim: 'moliti', sada_: 'sada', gotovo: 'gotov', peče: 'peći', tuđi: 'tuđ', pola: 'pola', milo: 'mio', znači: 'značiti', oko: 'oko',
}

const caseOf = (t: string) => t[2] as Case
const nominal = (t?: string) => !!t && 'napt'.includes(t[0]) && t[1] === ':'
const numOf = (t: string) => t[3]
const genOf = (t: string) => t[4]
const isAdjLike = (r: Reading, lx: Lexicon) => r.t[0] === 'a' || r.t[0] === 't' || (r.t[0] === 'p' && !HEADP.has(r.l) && !!lx)
const HEADP = new Set(['ja', 'ti', 'on', 'ona', 'ono', 'mi', 'vi', 'oni', 'sebe', 'ko', 'neko', 'niko', 'svako', 'iko', 'šta', 'nešto', 'ništa', 'išta'])

export function tokenize(s: string): { w: string; hint?: string; s?: 1 }[] {
  const out: { w: string; hint?: string; s?: 1 }[] = []
  const re = /((?<![\p{L}])l['’](?!\p{L})|[\p{L}\d]+(?:[-’'][\p{L}\d]+)*)(\{[^}]*\})?|([^\s\p{L}\d]+)/gu
  let m: RegExpExecArray | null, end = -1
  while ((m = re.exec(s))) {
    const glued = m.index === end ? { s: 1 as const } : {}
    if (m[1]) out.push({ w: m[1], ...(m[2] ? { hint: m[2].slice(1, -1) } : {}), ...glued })
    else out.push({ w: m[3], ...glued })
    end = re.lastIndex
  }
  return out
}

interface W extends Tok { cand: Reading[]; punct?: boolean; hint?: string; cl: number }
interface Opt { c: Case; n: string; g: string }

export function analyse(text: string, lx: Lexicon): Sent {
  let raw = tokenize(text)
  // join multiword entries
  for (const ph of lx.phrases) {
    for (let i = 0; i + ph.length <= raw.length; i++) {
      if (ph.every((p, k) => raw[i + k].w.toLowerCase() === p)) raw.splice(i, ph.length, { ...raw[i], w: raw.slice(i, i + ph.length).map((x) => x.w).join(' ') })
    }
  }
  const unknown: string[] = [], unsure: number[] = []
  const T: W[] = raw.map((x, xi) => {
    if (!/[\p{L}\d]/u.test(x.w)) return { w: x.w, s: x.s, cand: [], punct: true, cl: 0 }
    if (/^\d/.test(x.w)) {
      const last = x.w.slice(-1), teen = /1\d$/.test(x.w)
      const t = !teen && last === '1' ? 'u:1' : !teen && '234'.includes(last) ? 'u:x' : 'u:5'
      return { w: x.w, s: x.s, l: '#', t, e: 0, cand: [{ l: '#', t, e: 0 }], cl: 0 }
    }
    let cand = lx.lookup(x.w)
    if (x.hint === '?') cand = []
    else if (x.hint) {
      const h = x.hint
      const f = h.startsWith('=') ? cand.filter((c) => c.l === h.slice(1).split(' ')[0] && (!h.includes(' ') || c.t.slice(2).startsWith(h.split(' ')[1]))) : cand.filter((c) => c.t.slice(2).startsWith(h) || c.t === h)
      if (f.length) cand = f
      else unknown.push(x.w + '{' + h + '}!')
    } else {
      if (/^\p{Ll}/u.test(x.w) && cand.some((c) => /^\p{Ll}/u.test(c.l))) cand = cand.filter((c) => /^\p{Ll}/u.test(c.l))
      if (xi > 0 && !/[.!?:„"“…]/.test(raw[xi - 1].w) && /^\p{Lu}/u.test(x.w) && cand.some((c) => /^\p{Lu}/u.test(c.l))) cand = cand.filter((c) => /^\p{Lu}/u.test(c.l))
      const p = PRIOR[x.w.toLowerCase()]
      if (p) { const f = cand.filter((c) => c.l === p); if (f.length) cand = f }
    }
    if (!cand.length && x.hint !== '?') unknown.push(x.w)
    return { w: x.w, s: x.s, cand, hint: x.hint, cl: 0 }
  })

  // clause numbers
  let cl = 0
  const hasVerb = (from: number) => {
    for (let k = from; k < T.length; k++) { if (T[k].punct && !/^["„“”()]+$/.test(T[k].w)) return false; if (T[k].cand.some((c) => c.t[0] === 'v') && !T[k].cand.some((c) => c.t[0] === 'n')) return true }
    return false
  }
  let verbSeen = false, max = 0
  // "Film [koji sam gledao] bio je dug": when a relative clause already has its
  // verb, the next one belongs to the main clause we left waiting.
  let waiting = -1, st = { f: false, aux: false, lp: false }
  const open = () => { cl = ++max; verbSeen = false; st = { f: false, aux: false, lp: false } }
  T.forEach((t, i) => {
    const lw = t.w.toLowerCase()
    if (t.punct && /[.,;:!?…—–-]/.test(t.w)) { t.cl = cl; open(); waiting = -1; return }
    const rel = i > 0 && t.cand.some((c) => c.l === 'koji' || c.l === 'čiji') || (i > 0 && lw === 'gde' && T[i - 1].cand.some((c) => c.t[0] === 'n')) || (lw === 'što' && i > 0 && /^(sve|ono|to|ništa|nešto)$/i.test(T[i - 1].w))
      || (/^(koga|čega|čemu|čime|kome)$/.test(lw) && i > 0 && !T[i - 1].punct && T.slice(Math.max(0, i - 2), i).some((x) => x.cand.some((c) => c.t[0] === 'n' || c.l === 'ono')))
    if (rel && !T[i - 1].punct && !verbSeen) {
      const prep = T[i - 1].cand.some((c) => c.t === 's')
      if (T.slice(0, prep ? i - 1 : i).some((x) => x.cl === cl && !x.punct && x.cand.some((c) => /^[napt]:/.test(c.t)))) { waiting = cl; open() }
    } else if ((CLAUSE.has(lw) || t.cand.some((c) => c.l === 'što' || c.l === 'koji')) && i && verbSeen) open()
    else if ((lw === 'i' || lw === 'a' || lw === 'ili' || lw === 'ni') && verbSeen && hasVerb(i + 1)) open()
    else if (waiting >= 0 && t.cand.length && (t.cand.every((c) => c.t[0] === 'v') || lw === 'je' || lw === 'nije' || lw === 'radi') && lw !== 'da') {
      const lp = t.cand.some((c) => /^v:l/.test(c.t)), inf = t.cand.every((c) => /^v:[ngh]/.test(c.t))
      const full = st.f || (st.aux && st.lp)
      if (full && !inf) { cl = waiting; waiting = -1; verbSeen = true; st = { f: false, aux: false, lp: false } }
      else if (lp) st.lp = true
      else if (/^(sam|si|je|smo|ste|su|bih|bi|bismo|biste|nisam|nisi|nije|nismo|niste|nisu|ću|ćeš|će|ćemo|ćete)$/.test(lw)) { st.aux = true; if (T[i + 1] && T[i + 1].cand.some((c) => c.t[0] === 's' || c.t[0] === 'a' || c.t[0] === 'n') && !T.slice(i + 1, i + 5).some((x) => x.cand.some((c) => /^v:l/.test(c.t)))) st.f = true }
      else if (!inf) st.f = true
    }
    t.cl = cl
    if (t.cand.some((c) => c.t[0] === 'v')) verbSeen = true
  })

  const set = (i: number, r: Reading, why?: string) => {
    const t = T[i]
    t.l = r.l; t.t = r.t.replace('!', ''); t.e = r.e; if (why) t.r = why
  }
  const done = (i: number) => T[i].t !== undefined

  // ── verbs and closed classes first ────────────────────────────────
  const finiteElse = (i: number) => T.some((t, k) => k !== i && t.cl === T[i].cl && t.cand.some((c) => /^v:[pNbcf]/.test(c.t)) && t.cand.every((c) => c.t[0] === 'v' || c.t === 'p:Gsf!' || c.t === 'p:Asf!'))
  T.forEach((t, i) => {
    if (t.punct || done(i) || !t.cand.length) return
    const lw = t.w.toLowerCase()
    const next = T[i + 1], prev = T[i - 1]
    if (lw === 'je' && !t.hint) {
      const lp = T.some((x) => x.cl === t.cl && x.cand.some((c) => /^v:l/.test(c.t)))
      const aux = T.some((x, k) => k !== i && x.cl === t.cl && /^(sam|si|smo|ste|su|ću|ćeš|će|ćemo|ćete|bih|bi|bismo|biste|nisam|nisi|nismo|niste|nisu|neću|nećeš|neće)$/i.test(x.w))
      if (aux || (finiteElse(i) && !lp)) { const c = lx.lookup('je').find((r) => r.l === 'ona' && r.t.startsWith('p:A'))!; t.cand = [c, lx.lookup('je').find((r) => r.t.startsWith('p:G'))!]; return }
    }
    if ((lw === 'mi' || lw === 'ti') && !t.hint) {
      const first = !prev || prev.cl !== t.cl || prev.punct
      const v = T.some((x) => x.cl === t.cl && x.cand.some((c) => (lw === 'mi' ? /^v:[pNbcf]1p/ : /^v:([pNbcf]2s|i2s)/).test(c.t)))
      const clit = T.some((x) => x.cl === t.cl && /^(se|je)$/.test(x.w))
      const nom = first || /^(kao|a|nego|i)$/i.test(prev!.w) || (v && !(lw === 'ti' && clit && !T.some((x) => x.cl === t.cl && /^(si|nisi)$/i.test(x.w)))) || (next?.punct && prev && !prev.punct && prev.cand.some((c) => /^v:.2s|^p/.test(c.t)))
      const noun = lw === 'ti' && next && next.cand.some((c) => c.t.startsWith('n:Npm'))
      t.cand = t.cand.filter((c) => (noun ? c.l === 'taj' : nom ? c.l === lw && c.t.startsWith('p:N') : c.t.startsWith('p:D')))
    }
    if (lw === 'sto' && !t.hint) {
      const num = (x?: W) => !!x && x.cand.some((c) => c.t.startsWith('u:'))
      if (num(next) || num(prev) || next?.cand.some((c) => /^n:Gp/.test(c.t))) { set(i, lx.lookup('sto').find((r) => r.l === 'sto#2')!); return }
    }
    if (lw === 'sam' && !t.hint && finiteElse(i) && !T.some((x) => x.cl === t.cl && x.cand.some((c) => /^v:l/.test(c.t)))) t.cand = t.cand.filter((c) => c.l === 'sam#2')
    const kinds = new Set(t.cand.map((c) => c.t[0]))
    if (kinds.size === 1 && !kinds.has('v')) {
      if ('rscqxu'.includes([...kinds][0])) {
        let c = t.cand[0]
        if (c.t.startsWith('u:') && t.cand.length > 1) c = t.cand[0]
        set(i, c)
      }
      return
    }
    // preposition vs noun/adverb: a preposition needs something nominal after it
    if (kinds.has('s')) {
      const nom = next && !next.punct && next.cand.some((c) => 'napu'.includes(c.t[0]) || MOD.has(c.l))
      const pick = t.cand.find((c) => (nom ? c.t === 's' : c.t !== 's')) ?? t.cand[0]
      if (pick.t === 's') set(i, pick)
      else t.cand = t.cand.filter((c) => c.t !== 's')
      if (done(i) || !t.cand.length) return
    }
    // adverb vs neuter adjective: adjective only when a neuter noun follows
    if (kinds.has('r') && (kinds.has('a') || kinds.has('p'))) {
      const nn = T.slice(i + 1, i + 3).some((x) => x.cand.some((c) => c.t[0] === 'n' && c.t[4] === 'n' && /^n:[NAV]s/.test(c.t)))
      const beN = !nn && !(QUANT.has(lw) && next && !next.punct) && T.some((x) => x.cl === t.cl && /^(je|nije|jeste|bilo|biće|bude|postaje|postalo)$/i.test(x.w))
        && !T.some((x, k) => k !== i && x.cl === t.cl && x.cand.some((c) => /^v:l[mf]/.test(c.t)))
        && T.slice(0, i).some((x) => x.cl === t.cl && (x.cand.some((c) => c.t === 'n:Nsn') || /^(to|ovo|ono|sve|ništa|nešto)$/i.test(x.w)))
      if ((nn && !QUANT.has(lw)) || beN) t.cand = t.cand.filter((c) => c.t[0] === 'a' || c.t[0] === 'p')
      else { set(i, t.cand.find((c) => c.t[0] === 'r')!); return }
    }
    if (kinds.has('c') && !kinds.has('p')) { set(i, t.cand.find((c) => c.t === 'c')!); return }
    if (kinds.has('r') && kinds.has('n')) { set(i, t.cand.find((c) => c.t[0] === 'r')!); return }
    if (kinds.has('q')) { set(i, t.cand.find((c) => c.t === 'q')!); return }
    if (kinds.has('x')) { set(i, t.cand.find((c) => c.t === 'x')!); return }
    if (kinds.has('u') && kinds.has('n')) t.cand = t.cand.filter((c) => c.t[0] === 'n')
    if (kinds.has('v')) {
      const vs = t.cand.filter((c) => c.t[0] === 'v')
      const ns = t.cand.filter((c) => c.t[0] !== 'v')
      let useN = false
      if (ns.length) {
        const nx = next && !next.punct && next.cand.some((c) => c.t[0] === 'n' && ns.some((n) => 'ap'.includes(n.t[0]) && n.t.slice(2, 5) === c.t.slice(2, 5)))
        const pr = nx || prev && !prev.punct && (prev.cand.some((c) => c.t === 's') || prev.cand.some((c) => isAdjLike(c, lx) && c.l !== 'koji' && ns.some((n) => n.t.slice(2, 5) === c.t.slice(2, 5))))
        useN = !!pr || (finiteElse(i) && !vs.some((v) => /^v:[ln]/.test(v.t)))
      }
      if (prev && /^ne$/i.test(prev.w)) useN = false
      if (useN) { t.cand = ns; return }
      const bang = /!/.test(T.slice(i).find((x) => x.punct && /[.!?]/.test(x.w))?.w ?? '')
      const dep = T.slice(0, i).some((x) => x.cl === t.cl && /^(da|ako|kad|kada|čim|dok|pošto|što|koji|koja|koje|ne|nikad|se|će|ko)$/i.test(x.w))
      const subj = T.slice(0, i).some((x) => x.cl === t.cl && x.cand.some((c) => /^[np]:N/.test(c.t)))
      const rank = (r: Reading) => {
        const k = r.t.slice(2)
        const h = lx.get(r.l)!
        let s = 0
        if (k[0] === 'p' || k[0] === 'N') s = 5
        else if (k[0] === 'i') s = (bang || !!T[i].hint || (h.asp === 'p' && !dep) || (lw === 'vidi' && /^[,:]$/.test(next?.w ?? ''))) && !subj ? 7 : 2
        else if (k[0] === 'l') s = k === 'lnp' ? 5 : 6
        else if (k[0] === 'n') s = 6
        else if (k[0] === 'f' || k[0] === 'b' || k[0] === 'c') s = 5
        else if (k[0] === 'o') s = 1
        else s = 0
        if (k === 'p3p' && /^v:p3s/.test(r.t)) s -= 1
        return s - (h.rank ?? 3000) / 1e5
      }
      vs.sort((a, b) => rank(b) - rank(a))
      let v = vs[0]
      if (/^v:c[23][sp]/.test(v.t)) {
        const lpT = T.find((x) => x.cl === t.cl && x.cand.some((c) => /^v:l/.test(c.t)))
        const pl = lpT?.cand.some((c) => /^v:l[mf]p/.test(c.t))
        const you = T.some((x) => x.cl === t.cl && x.w.toLowerCase() === 'ti')
        v = vs.find((c) => c.t.startsWith(pl ? 'v:c3p' : you ? 'v:c2s' : 'v:c3s')) ?? v
      }
      if (/^v:p3[sp]!?$/.test(v.t) && (v.l === 'hteti' || v.l === 'biti') && lw === 'će') {
        const plural = T.some((x) => x.cl === t.cl && x.cand.length && x.cand.some((c) => /^[np]:Np/.test(c.t)) && !x.cand.some((c) => /^[np]:Ns/.test(c.t)))
        v = vs.find((c) => c.t.startsWith(plural ? 'v:p3p' : 'v:p3s')) ?? v
      }
      set(i, v)
    }
  })

  // ── helper: the verb that rules position i ─────────────────────────
  const lexVerb = (i: number): number => {
    let best = -1, bd = 99
    T.forEach((t, k) => {
      if (t.t?.[0] !== 'v' || t.cl !== T[i].cl) return
      const aux = (t.l === 'biti' || t.l === 'hteti') && t.w.length < 7
      const d = Math.abs(k - i) + (aux ? 40 : 0) + (k > i ? 1.5 : 0)
      if (d < bd) { bd = d; best = k }
    })
    if (best < 0) {
      for (let k = i - 1; k >= 0; k--) if (T[k].t?.[0] === 'v' && T[k].cl >= T[i].cl - 2) { best = k; break }
      if (best >= 0 && T[best].l === 'biti') for (let k = best + 1; k < i; k++) if (/^v:l/.test(T[k].t ?? '')) best = k
    }
    return best
  }
  const reflexive = (i: number) => T.some((t) => t.cl === T[i].cl && t.w.toLowerCase() === 'se')
  const used: Record<string, number> = {}   // clause+case → how many bare NPs already
  const pp: [number, number, Case][] = []
  let last: { i: number; j: number; c: Case; n: string; g: string; r: string; prep: number } | null = null

  const opts = (i: number, adjOnly = false): Opt[] => {
    const seen = new Set<string>(), o: Opt[] = []
    for (const r of T[i].cand) {
      if (!nominal(r.t) || (adjOnly && !isAdjLike(r, lx))) continue
      const x = { c: caseOf(r.t), n: numOf(r.t), g: genOf(r.t) ?? '-' }
      const k = x.c + x.n + x.g
      if (!seen.has(k)) { seen.add(k); o.push(x) }
    }
    return o
  }
  const G = (g: string, h: string) => g === h || g === '-' || h === '-' || !g || !h

  // ── noun phrases, left to right ────────────────────────────────────
  const namable = (k: number) => { const l = lx.get(T[k].l ?? ''); return !!l && (NAMED.has(l.id) || 'an' in (l.o ?? {}) || !!(l as any).field?.match(/people|profess|name/)) }
  let i = 0
  while (i < T.length) {
    if (T[i].punct || done(i) || !T[i].cand.some((c) => nominal(c.t))) { i++; continue }
    // grow the phrase: adjectives* noun
    let j = i
    let cur = opts(i, true)
    let head = -1
    const members = [i]
    const headHere = T[i].cand.some((c) => c.t[0] === 'n' || (c.t[0] === 'p' && HEADP.has(c.l)))
    const paucal = i > 0 && /^u:(m|n|f|x|Gf|Gm)$/.test(T[i - 1].t ?? '')
    if (cur.length) {
      let k = i + 1
      let mine = cur
      const mem = [i]
      while (k < T.length && !T[k].punct) {
        const lw = T[k].w.toLowerCase()
        if (T[k].t === 'r' && MOD.has(lw)) { k++; continue }
        if (T[k].t === 'c' && (lw === 'i' || lw === 'ili') && T[k + 1]?.cand.some((c) => isAdjLike(c, lx)) && !T[k + 1].cand.some((c) => c.t[0] === 'n')) { k++; continue }
        if (done(k) || !T[k].cand.some((c) => nominal(c.t))) break
        const nouns = opts(k).filter((o) => T[k].cand.some((c) => c.t[0] === 'n' && c.t.slice(2, 5) === o.c + o.n + o.g))
        let inter = nouns.filter((o) => mine.some((m) => m.c === o.c && m.n === o.n && G(m.g, o.g)))
        if (paucal && nouns.some((o) => o.c === 'G' && o.n === 's')) {
          const g = nouns.find((o) => o.c === 'G' && o.n === 's')!.g
          if (new RegExp(g === 'f' ? 'e$' : 'a$').test(T[i].w)) inter = [{ c: 'G', n: 's', g }]
        }
        if (inter.length) { head = k; cur = inter; mem.push(k); j = k; break }
        const adj = opts(k, true).filter((o) => mine.some((m) => m.c === o.c && m.n === o.n && G(m.g, o.g)))
        if (!adj.length || (T[k].cand.some((c) => c.t[0] === 'n') && !T[k].cand.some((c) => c.t[0] === 'a'))) break
        mine = adj; mem.push(k); k++
      }
      if (head >= 0) members.splice(0, members.length, ...mem)
      else if (headHere) { cur = opts(i); head = i } else {
        // adjectives on their own ("Kuća je lepa", "Volim crnu")
        head = mem[mem.length - 1]; members.splice(0, members.length, ...mem); j = head; cur = mine
      }
    } else { cur = opts(i); head = i }
    if (head !== i && headHere && members.length === 1) head = i
    const headIsAdj = !T[head].cand.some((c) => c.t[0] === 'n' || (c.t[0] === 'p' && HEADP.has(c.l)))

    // "Odlično!", "Radi odlično": a neuter adjective with nothing neuter around is an adverb
    if (headIsAdj && members.length === 1 && T[head].cand.some((c) => c.t === 'a:Nsn1') && !T[head].hint) {
      const near = T.some((x, k) => k !== head && x.cl === T[head].cl && (x.cand.some((c) => /^n:[NA]sn/.test(c.t)) || /^(to|ovo|ono|sve|ništa|nešto|šta|bilo|jedno)$/i.test(x.w)))
      if (!near && T[i - 1]?.t !== 's') { set(head, { l: T[head].cand[0].l, t: 'r', e: 0 }); i = head + 1; continue }
    }
    // context
    let p = i - 1
    while (p >= 0 && T[p].t === 'r' && MOD.has(T[p].w.toLowerCase()) && members.length > 0 && !QUANT.has(T[p].w.toLowerCase())) p--
    const before = T[p]
    const prepAt = before?.t === 's' ? p : before && /^(u|r)/.test(before.t ?? '') && T[p - 1]?.t === 's' ? p - 1 : -1
    const v = lexVerb(head)
    const vl = v >= 0 ? T[v].l! : ''
    const vlem = v >= 0 ? lx.get(vl) : undefined
    const refl = v >= 0 && reflexive(v)
    const lw = T[head].w.toLowerCase()
    const isTime = T[head].cand.some((c) => TIME.has(c.l))
    let choice: { o: Opt; s: number; r: string }[] = []
    const cand = (o: Opt, s: number, r: string) => choice.push({ o, s, r })
    const coord: number | boolean | null | undefined = last && i > 0 && last.j < i && (() => {
      const mid = T.slice(last!.j + 1, i)
      return mid.length <= 2 && mid.length > 0 && mid.every((x) => x.w === ',' || /^(i|ili|ni|niti|a|pa|te|kao|nego|već|li)$/i.test(x.w))
    })()

    for (const o of cur) {
      if (before?.t === 's') {
        const gov = PREPS[before.l!.replace(/#.*/, '')]?.g ?? {}
        if (gov[o.c]) cand(o, 20 - (o.c === 'G' && o.n === 'p' ? 0.5 : 0), `P${o.c}:${p}`)
        continue
      }
      if (before && /^u:(m|n|f|x|Gm|Gf)$/.test(before.t ?? '') && T[head].cand.some((c) => c.t[0] !== 'p')) { if (o.c === 'G' && o.n === 's') cand(o, 20, `C:${p}`); else if (o.c === 'G') cand(o, 5, `Q:${p}`); else if (prepAt < 0 && isTime === false) cand(o, 1, 'S'); continue }
      if (before && (/^u:(5|k)/.test(before.t ?? '') || (before.t?.[0] === 'r' && QUANT.has(before.w.toLowerCase()))) && o.c === 'G') { cand(o, o.n === 'p' ? (T[head].cand.some((c) => PARTITIVE.has(c.l) || MASS.has(c.l)) ? 19 : 20) : 19.5, `Q:${p}`); continue }
      if (before?.w.toLowerCase() === 'još' && o.c === 'G' && o.n === 's' && T[head].cand.some((c) => MASS.has(c.l))) { cand(o, 19, `Q:${p}`); continue }
      let s = 0, r = ''
      const n1 = `${T[head].cl}${o.c}`
      switch (o.c) {
        case 'N': {
          s = 6; r = 'S'
          if (vl) {
            const vt = T[v].t!
            const third = /^v:(p3|N3|b3|f3|o3|m3|c3)/.test(vt) || /^v:l/.test(vt)
            const auxN = T.find((x) => x.cl === T[head].cl && /^v:[pN]3/.test(x.t ?? '') && x.l === 'biti')
            const vn = vt.startsWith('v:l') && auxN ? auxN.t![4] : vt[4]
            if (third && vn === o.n) s += 1.5
            if (!third && !/^v:[ngh]/.test(vt)) s -= 4
            if (/^v:i/.test(vt)) s -= 3
            if (/^v:l/.test(vt)) {
              const auxT = T.find((x) => x.cl === T[head].cl && /^v:[pNcb][12]/.test(x.t ?? '') && (x.l === 'biti' || x.l === 'hteti'))
              if (auxT) s -= 4
              if (vn !== o.n) s -= 3
              else if (o.g !== '-' && vt[3] !== o.g) s -= 2
            }
            if (head < v) s += 1
            else if (vlem?.gov === 'A' && !refl) s -= 1
          }
          { const be = T.find((x) => x.cl === T[head].cl && x.l === 'biti' && /^v:[pNb]/.test(x.t ?? '')); if (be && (vl === 'biti' || headIsAdj) && be.t![4] !== o.n) s -= 4 }
          if ((vl === 'imati' || vl === 'nemati') && head > v) s -= 2
          if (COPULA.has(vl) || !vl) { s += 3; if (used[n1]) { r = 'B'; s += 1 } else if (head > v && v >= 0) r = 'B' }
          if (lw === 'koji' && i > 0) {
            const mine = T.filter((x) => x.cl === T[head].cl)
            const fin = mine.find((x) => /^v:[pNfbc]/.test(x.t ?? ''))
            const other = mine.some((x, k) => x !== T[head] && !x.punct && x.t?.[0] !== 'v' && x.cand.some((c) => /^[np]:N/.test(c.t)) && (!x.cand.some((c) => /^[np]:A/.test(c.t)) || k === 1))
            if (fin && fin.t![3] === '3' && fin.t![4] === o.n && !other) s += 9
          }
          if (vl === 'biti' && headIsAdj && (T[head].cand.some((c) => c.t[0] !== 'p') || used[n1])) { r = 'B'; s += 2 }
          if ((vl === 'zvati') && refl) { s += 3; r = head > v ? 'B' : 'S' }
          if (used[n1] && !COPULA.has(vl) && !coord) s -= 3
          if (T[i - 1]?.t?.startsWith('n:') && !coord) s -= 3
          break
        }
        case 'A': {
          r = v >= 0 ? `O:${v}` : 'O'
          s = 3
          if (vlem?.gov === 'A' && !refl) s += 4.5
          else if (vl && vlem?.gov && vlem.gov !== 'A') s -= 2
          if (lw === 'šta' && vlem?.gov === 'A' && vl !== 'pisati') s += 4
          if (vl === 'biti' || (vl === 'nemati' && head > v && !/^(ništa|šta)$/.test(lw))) s -= vl === 'biti' ? 3 : 1
          if ((vl === 'imati' || vl === 'nemati') && /^(šta|ništa|nešto)$/.test(lw)) s += 3
          if (head > v && v >= 0) s += 0.7
          if (used[n1] && !(coord && last?.c === 'A')) s -= 2
          if (o.n === 'p' && T[head].cand.some((c) => MASS.has(c.l) || PARTITIVE.has(c.l))) s -= 5
          if (isTime && (members.length > 1 || lw === 'dan') && T[head].cand.length) { const m0 = T[members[0]].cand.find((c) => TIMEMOD.has(c.l))?.l; if ((m0 && genOf(T[head].cand[0].t) !== 'f') || m0 === 'ceo') { s += 8; r = 'T' } }
          if (/^v:p3/.test(T[v]?.t ?? '') && (vl === 'boleti' || vl === 'zaboleti' || vl === 'zanimati')) s += 2
          break
        }
        case 'G': {
          s = 1; r = 'G'
          const pn = T[i - 1]
          const pnoun = pn && pn.t?.startsWith('n:') && !T[head].cand.some((c) => c.l === 'koji') ? i - 1 : -1
          if (pnoun >= 0) { s += 7.5; r = MEASURE.has(pn.l!) ? `Q:${pnoun}` : `GP:${pnoun}`; if (o.n === 'p') s -= 0.3; else s += 0.3 }
          if (vlem?.gov === 'G') { s += 8; r = `OG:${v}` }
          if (vl === 'nemati' && (head > v || !cur.some((x) => x.c === 'N'))) { s += o.n === 's' ? 9 : 8; r = 'NG' }
          const q = T.findIndex((x, k) => k < i - 1 && x.cl === T[head].cl && x.t === 'r' && /^(koliko|toliko|mnogo|malo|puno|previše|dosta)$/i.test(x.w) && T.slice(k + 1, i).every((y) => y.t?.[0] === 'v' || y.t === 'q' || /^p:.*/.test(y.t ?? '') || y.t === 'r'))
          const part = /^v:l([mfn])s/.exec(T[v]?.t ?? '')?.[1]
          const subj = part && vl !== 'biti' && cur.some((x) => x.c === 'N' && x.n === 's' && x.g === part && part !== 'n')
          if (q >= 0 && !subj) { s += 9; r = `Q:${q}` }
          else if (vl === 'imati' && head > v && T[head].cand.some((c) => PARTITIVE.has(c.l) || MASS.has(c.l))) { s += 8.5; r = 'IG' }
          if (o.n === 'p' && T[head].cand.some((c) => PARTITIVE.has(c.l))) s -= 2
          if (T[head].cand.some((c) => c.t.endsWith('!')) && vlem?.gov !== 'G') s -= 3
          if (isTime && members.length > 1 && o.n === 's') { if (T[members[0]].cand.some((c) => TIMEMOD.has(c.l) && c.l !== 'ceo')) { s += 11; r = 'T' } }
          if (isTime && (T[head].cand[0].l === 'dan' || /^(januar|februar|mart|april|maj|jun|jul|avgust|septembar|oktobar|novembar|decembar)$/.test(T[head].cand[0].l)) && o.n === 's') { s += 5; if (r === 'G') r = 'T' }
          break
        }
        case 'D': {
          s = 2; r = v >= 0 ? `D:${v}` : 'D'
          if (vlem?.gov === 'D') { s += 6; r = `OD:${v}` }
          else if (GIVE.has(vl)) s += 3
          if (T[head].cand.some((c) => c.t.endsWith('!'))) s += 2
          break
        }
        case 'I': {
          s = 2.5; r = 'M'
          if (vlem?.gov === 'I') { s += 6; r = `OI:${v}` }
          if (isTime) r = 'T'
          break
        }
        case 'V': {
          s = -2; r = 'V'
          const a = T[i - 1], b = T[j + 1]
          const capital = /^\p{Lu}/u.test(T[head].w) && i > 0
          const person = T[head].cand.some((c) => { const L = lx.get(c.l); return L && (('an' in (L.o ?? {})) || capital || (L as any).field?.match(/people|profess|name/)) })
          const bounded = (!a || (a.punct && /[,.!?:„"]/.test(a.w)) || a.t === 'x' || (a.t === 'q' && !/^(se|li)$/i.test(a.w))) && (!b || (b.punct && /[,.!?“"]/.test(b.w)))
          if (bounded && (a || b) && (person || !vl) && !(vl === 'biti' && !a)) s = person ? (a?.w === ',' || b?.w === ',' ? 12.5 : 9.5) : 5
          if (T.length <= 2 && !person) s = -2
          break
        }
        case 'L': continue
      }
      if (coord && last && o.c === last.c && last.r !== 'V') { s += 6; r = last.r }
      if (coord && last && last.r === 'V' && o.c === 'V') s += 3
      // apposition: "moj brat Marko", "gospodin Petrović"
      if (last && last.j === i - 1 && !headIsAdj && /^\p{Lu}/u.test(T[head].w) && namable(last.j) && o.c === last.c && o.n === last.n) { s += 10; r = `X:${last.j}` }
      cand(o, s, r)
    }
    if (before?.t === 's' && !choice.length) {
      // the preposition was really an adverb, or the phrase is elsewhere
      for (const o of cur) cand(o, o.c === 'N' ? 5 : o.c === 'A' ? 4 : 1, o.c === 'N' ? 'S' : 'G')
    }
    if (!choice.length) for (const o of cur) cand(o, o.c === 'L' ? -5 : 0, '')
    choice.sort((a, b) => b.s - a.s)
    // prefer gender that matches a neighbouring participle
    const top = choice[0]
    const same = choice.filter((c) => c.o.c === top.o.c && c.o.n === top.o.n && Math.abs(c.s - top.s) < 0.01)
    if (same.length > 1 && last) { const m = same.find((c) => c.o.g === last!.g); if (m) choice[0] = m }
    const best = choice[0]
    const rival = best.r === 'V' ? undefined : choice.find((c) => !(c.o.c === best.o.c && /^(NG|IG)$/.test(best.r)) && c.o.c !== best.o.c && best.s - c.s < 1.6)

    // write readings
    for (const m of members) {
      if (T[m].t && !nominal(T[m].t)) continue
      const isHead = m === head
      let rs = T[m].cand.filter((c) => nominal(c.t) && caseOf(c.t) === best.o.c && numOf(c.t) === best.o.n && G(genOf(c.t), best.o.g))
      if (!isHead) rs = rs.filter((c) => isAdjLike(c, lx))
      else { const n = rs.filter((c) => c.t[0] === 'n'); if (n.length && members.length > 1) rs = n; else if (n.length && rs.some((c) => c.t[0] === 'a')) rs = vl === 'biti' && best.o.c === 'N' ? rs.filter((c) => c.t[0] !== 'n') : rs }
      const pick = rs.sort((a, b) => (lx.get(a.l)!.rank ?? 9999) - (lx.get(b.l)!.rank ?? 9999))[0]
      if (pick) set(m, pick, isHead || headIsAdj ? best.r : `A:${head}`)
      else {
        // paucal adjective (dva lepa grada)
        const any = T[m].cand.find((c) => isAdjLike(c, lx)) ?? T[m].cand[0]
        set(m, { l: any.l, t: any.t[0] + ':' + best.o.c + best.o.n + best.o.g + (any.t[5] ?? ''), e: any.e }, `A:${head}`)
      }
    }
    if (rival && !T[head].hint) {
      unsure.push(head)
      T[head].a = [`${T[head].l} ${T[head].t![0]}:${rival.o.c}${rival.o.n}${rival.o.g}`]
    }
    if (before?.t === 's' && T[head].r?.startsWith('P')) pp.push([p, j, best.o.c])
    else if (prepAt >= 0) pp.push([prepAt, j, best.o.c])
    else if (coord && last && last.prep >= 0 && best.o.c === last.c) { const g = pp.find((x) => x[0] === last!.prep); if (g) g[1] = j }
    used[`${T[head].cl}${best.o.c}`] = (used[`${T[head].cl}${best.o.c}`] ?? 0) + 1
    last = { i, j, ...best.o, r: best.r, prep: before?.t === 's' ? p : coord && last ? last.prep : -1 }
    i = j + 1
  }

  // participles: agree with the subject of the clause when the form is ambiguous
  T.forEach((t, k) => {
    if (!t.t) return
    if (t.t === 'v:lfs') {
      const sub = T.find((x) => x.cl === t.cl && x.t && /^[np]:Np/.test(x.t))
      if (sub && sub.t![4] === 'n' && t.cand.some((c) => c.t === 'v:lnp')) t.t = 'v:lnp'
    }
    if (t.t[0] === 'v' || !t.cand.length) return
    void k
  })
  return {
    toks: T.map((t) => {
      const o: Tok = { w: t.w }
      if (t.s) o.s = 1
      if (t.l) { o.l = t.l; o.t = t.t; if (t.e) o.e = t.e }
      if (t.r) o.r = t.r
      if (t.a) o.a = t.a
      return o
    }),
    pp, unknown, unsure,
  }
}

/** Compact debugging view: "Idem u školu/As(PA:1)". */
export function show(s: Sent, reasons = false): string {
  return s.toks.map((t, i) => (t.s ? '' : ' ') + t.w + (t.t && 'napt'.includes(t.t[0]) && t.t[1] === ':' ? '/' + t.t.slice(2, 4) + (reasons ? `(${t.r ?? ''})` : '') + (s.unsure.includes(i) ? '?' + t.a?.[0]?.split(' ')[1]?.slice(2, 4) : '') : reasons && t.t?.[0] === 'v' ? '/' + t.t.slice(2) : '')).join('').trim()
}

/** Runtime counterpart of the build step: any Serbian text to the packed form the screens use. */
export function pack(text: string, lx: Lexicon): { s: string; k: [string][]; p?: [number, number, Case][]; unknown: string[] } {
  const a = analyse(text, lx)
  const k = a.toks.map((t) => { const x: unknown[] = [t.w, t.l ?? 0, t.t ?? 0, t.e ?? 0, t.r ?? 0, t.s ?? 0, t.a ?? 0]; while (x.length > 1 && !x[x.length - 1]) x.pop(); return x as [string] })
  return { s: text.replace(/\{[^}]*\}/g, ''), k, ...(a.pp.length ? { p: a.pp } : {}), unknown: a.unknown }
}
