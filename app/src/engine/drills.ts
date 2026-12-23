/**
 * Endless practice. Two sources feed every grammar point:
 *  - every tagged sentence in the course, filtered to the ones that show the point
 *  - templates that put new words into the same pattern, tagged on the spot
 * One sentence plus one target word can become any activity type.
 */
import { pack } from './analyse'
import type { Lexicon } from './index'
import { word, type Case } from './morph'
import { clock, num, numClass } from './numbers'
import { toCyr } from './translit'
import { CASE, inCase, isClitic, isNominal, why, work, workAll } from './explain'
import { cliticsOk } from './check'
import type { Lesson, Sr, Tk } from '../types'

export type Kind = 'swap' | 'fill' | 'type' | 'build' | 'hunt' | 'listen' | 'aspect' | 'choice' | 'script' | 'words'
export interface Drill {
  kind: Kind; point: string; cas?: Case; d: 1 | 2 | 3 | 4; ask: string
  sr?: Sr; en?: string; at?: number; opts?: string[]; ans: string; alt?: string[]; work: string[]; big?: string; note?: string; id: string
}
export interface Src { sr: Sr; en: string; alt?: string[]; n?: number }
type Pick = (t: string, r: string, k: Tk, s: Sr, i: number) => boolean
interface Spec { sr: string; en: string; cas?: Case; pick?: Pick; tpl?: (() => [string, string, string[]?])[]; kinds?: Kind[]; from?: number[]; own?: () => Drill }

const R = Math.random
export const any = <T,>(a: readonly T[]): T => a[Math.floor(R() * a.length)]
export const shuffle = <T,>(a: readonly T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1));[b[i], b[j]] = [b[j], b[i]] } return b }

let lx: Lexicon
let sound = true
/** Without a usable voice there is nothing to listen to, so those drills are left out. */
export function setSound(on: boolean) { sound = on }
export function setLexicon(l: Lexicon) { lx = l }

// ───── word pools: "lemma=English", "~" marks an uncountable
type W = { id: string; en: string; mass: boolean; g: string }
const pool = (s: string) => { let c: W[] | undefined; return () => (c ??= s.split(' ').map((x) => { const [a, e] = x.split('='); const id = a.replace(/_/g, ' '); const l = lx.get(id); return { id, en: (e ?? l?.en ?? '').replace('~', '').replace(/_/g, ' '), mass: !!e?.startsWith('~'), g: l?.g ?? 'm' } })) }
const FOOD = pool('kafa=~coffee čaj=~tea sok=~juice hleb=~bread sir=~cheese salata=salad riba=~fish meso=~meat voda=~water pivo=~beer mleko=~milk burek=burek pita=pie supa=~soup čokolada=~chocolate jabuka=apple')
const DRINK = pool('kafa=~coffee čaj=~tea sok=~juice voda=~water pivo=~beer mleko=~milk')
const THING = pool('knjiga=book telefon=phone ključ=key torba=bag jakna=jacket kapa=hat lampa=lamp olovka=pencil računar=computer kišobran=umbrella poklon=present stolica=chair karta=ticket pismo=letter')
const PERS = pool('brat=brother sestra=sister drug=friend drugarica=friend_(f) komšija=neighbour učitelj=teacher sin=son ćerka=daughter deda=grandfather baka=grandmother majka=mother otac=father')
const PERSM = pool('brat=brother drug=friend komšija=neighbour učitelj=teacher sin=son lekar=doctor profesor=professor konobar=waiter')
const IN = pool('grad=town škola=school park=park bioskop=cinema pozorište=theatre restoran=restaurant prodavnica=shop bolnica=hospital crkva=church kancelarija=office muzej=museum apoteka=pharmacy selo=village kafana=kafana')
const ON = pool('posao=work pijaca=market trg=square stanica=station reka=river more=seaside planina=mountain fakultet=university')
const CITY = pool('Beograd=Belgrade Niš=Niš Srbija=Serbia Amerika=America Nemačka=Germany London=London Pariz=Paris Sombor=Sombor Subotica=Subotica')
const RIDE = pool('autobus=bus voz=train tramvaj=tram taksi=taxi bicikl=bike avion=plane')
const TOOL = pool('nož=knife viljuška=fork kašika=spoon olovka=pencil ruka=hand')
const ADJ = pool('nov=new star=old velik=big mali=small dobar=good crven=red plav=blue crn=black skup=expensive jeftin=cheap lep=beautiful')
const FURN = pool('sto=table stolica=chair torba=bag knjiga=book kutija=box računar=computer')
const DAY = pool('ponedeljak=Monday utorak=Tuesday sreda=Wednesday četvrtak=Thursday petak=Friday subota=Saturday nedelja=Sunday')
const MONTH = pool('januar=January februar=February mart=March april=April maj=May jun=June jul=July avgust=August septembar=September oktobar=October novembar=November decembar=December')
const COUNT = pool('knjiga=book telefon=phone ključ=key torba=bag jabuka=apple olovka=pencil karta=ticket pismo=letter sestra=sister drug=friend grad=town selo=village žena=woman mačka=cat pas=dog stolica=chair sto=table')
const BODY = pool('glava=head zub=tooth grlo=throat noga=leg stomak=stomach ruka=arm')
const f = (w: W, c: string) => lx.form(w.id, `n:${c.length === 1 ? c + 's' : c}`)
const af = (w: W, n: W, c: string) => { const cc = c.length === 1 ? c + 's' : c; let g = n.g; if (c === 'A' || c === 'As') { if (g === 'm') return lx.forms(w.id).find(([x, t]) => t.startsWith('a:Asm') && (lx.get(n.id)?.o?.an !== undefined ? /g(a)?$/.test(x) : !/ga?$/.test(x)))?.[0] ?? '' } return lx.form(w.id, `a:${cc}${g}`) }
const my = (n: W, c: string, id = 'moj'): string => { const cc = c.length === 1 ? c + 's' : c; const st = { moj: 'mo', tvoj: 'tvo', svoj: 'svo' }[id]; if (st && n.g !== 'f' && /^[GDL]s$/.test(cc)) return st + (cc === 'Gs' ? 'g' : 'm'); if (st && cc === 'As' && n.g === 'm' && lx.get(n.id)?.o?.an !== undefined) return st + 'g'; if (cc === 'As' && n.g === 'm') return lx.get(n.id)?.o?.an !== undefined ? lx.form(id, 'p:Gsm') : lx.form(id, 'p:Nsm'); return lx.form(id, `p:${cc}${n.g}`) }
/** Masculine nouns in -a (deda, komšija) agree like masculines. */
const a = (w: W, adj?: string) => (w.mass ? `${adj ? adj + ' ' : ''}${w.en}` : /^[aeiou]/.test(adj ?? w.en) ? `an ${adj ? adj + ' ' : ''}${w.en}` : `a ${adj ? adj + ' ' : ''}${w.en}`)
const pl = (e: string) => (/ \(f\)$/.test(e) ? e.replace(' (f)', 's (f)') : ({ woman: 'women', tooth: 'teeth', child: 'children', man: 'men' }[e] ?? e.replace(/([^aeiou])y$/, '$1ie') + 's'))
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/** A sentence about one of my people. With or without "my" both count. */
const who = (sr: (x: string) => string, en: (x: string) => string, c: string, own = true) => (): [string, string, string[]] => { const n = any(PERS()); return [sr(f(n, c)), en('my ' + n.en), [sr(`${my(n, c)} ${f(n, c)}`), ...(own ? [sr(`${my(n, c, 'svoj')} ${f(n, c)}`)] : [])]] }

const nounIs = (c: Case, n?: 's' | 'p', r?: RegExp): Pick => (t, reason, k) => /^[nap]:/.test(t) && t[2] === c && (!n || t[3] === n) && (!r || r.test(reason)) && !isClitic(k[0], t)
const PRON = /^(ja|ti|on|ona|ono|mi|vi|oni|sebe)$/
const verbEnd = (re: RegExp): Pick => (t, _r, k) => /^v:p[123]/.test(t) && !isClitic(k[0], t) && re.test(lx.get(String(k[1]))?.pr ?? '') && !/^(moći|hteti|biti|jesam)$/.test(word(String(k[1])))
const lemmaIs = (re: RegExp): Pick => (t, _r, k) => !!t && re.test(word(String(k[1])))
const aspPair: Pick = (t, _r, k) => { const l = lx.get(String(k[1])); return !!l && l.pos === 'v' && !!l.pair && l.asp !== 'b' && !!t && !isClitic(k[0], t) }
const AP: Kind[] = ['aspect', 'aspect', 'fill', 'type', 'listen']
const CL: Kind[] = ['build', 'build', 'type', 'listen']
const VB: Kind[] = ['swap', 'fill', 'type', 'listen', 'build']

const T = {
  buy: () => { const n = any(FOOD()); return [`Kupujem ${f(n, 'A')}.`, `I'm buying ${a(n)}.`] },
  want: () => { const n = any(FOOD()); return [`Hoću ${f(n, 'A')}.`, `I want ${a(n)}.`] },
  look: () => { const n = any(THING()); return [`Tražim ${f(n, 'A')}.`, `I'm looking for ${a(n)}.`] },
  have: () => { const n = any(THING()), x = any(ADJ()); return [`Imam ${af(x, n, 'A')} ${f(n, 'A')}.`, `I have ${a(n, x.en)}.`] },
  drink: () => { const n = any(DRINK()); return [`Pijem ${f(n, 'A')}.`, `I'm drinking ${n.en}.`] },
  see: () => { const n = any(PERSM()); return [`Vidim ${f(n, 'A')}.`, `I see the ${n.en}.`] },
  call: who((x) => `Zovem ${x}.`, (e) => `I'm calling ${e}.`, 'A'),
} satisfies Record<string, () => [string, string, string[]?]>

const choice = (o: Partial<Drill> & { ask: string; ans: string; opts: string[]; point: string }): Drill => ({ kind: 'choice', d: 1, work: [], id: `${o.point}:${o.ask}:${o.big ?? o.ans}`, ...o, opts: shuffle([...new Set(o.opts)]) })
const words = (o: Partial<Drill> & { ask: string; ans: string; point: string }): Drill => ({ kind: 'words', d: 2, work: [], id: `${o.point}:${o.big ?? o.ans}`, ...o })
const nounsWith = (test: (l: any) => boolean, max = 1600) => { const c: string[] = []; for (const [k, l] of lx.lemmas) if (l.pos === 'n' && (l.rank ?? 9e9) < max * 10 && !/^\p{Lu}/u.test(k) && test(l)) c.push(k); return c }
let nounCache: Record<string, string[]> = {}
const nouns = (key: string, test: (l: any) => boolean) => (nounCache[key] ??= nounsWith(test))
const plG = (id: string) => lx.form(id, 'n:Gp')

export const SPECS: Record<string, Spec> = {
  spell: { sr: 'Slova sa kvačicom', en: 'č ć dž đ š ž', kinds: ['listen'], own: () => { const w0 = any(['kuća', 'čaša', 'škola', 'žena', 'đak', 'džemper', 'ljubav', 'knjiga', 'noć', 'čovek', 'ključ', 'voće', 'cveće', 'duša', 'kiša', 'mačka', 'ćerka', 'žaba', 'rođak', 'čaj', 'muž', 'šećer', 'džep', 'svež', 'čokolada', 'pošta', 'veče', 'kašika', 'đubre', 'odjednom', 'više', 'sreća', 'priča', 'plaža'].filter((x) => lx.lookup(x).length)); const bad = (x: string) => { const m: Record<string, string[]> = { č: ['ć'], ć: ['č'], đ: ['dž', 'dj'], š: ['s'], ž: ['z'] }; const i = [...x].findIndex((c) => m[c]); return i < 0 ? [x.replace('lj', 'l'), x.replace('nj', 'n')] : m[x[i]].map((c) => x.slice(0, i) + c + x.slice(i + 1)) }; const b = bad(w0).filter((x) => x !== w0); return choice({ point: 'spell', ask: 'Which spelling is right?', big: lx.get(lx.lookup(w0)[0].l)?.en ?? '', ans: w0, opts: [w0, ...b], note: 'say', work: [`Correct: ${w0}.`, /[čć]/.test(w0) ? 'Č is hard, like the start of "chocolate". Ć is softer, close to the t in British "tune".' : 'One sound, one letter. If you can say it, you can spell it.'] }) } },
  tivi: { sr: 'Ti ili vi', en: 'ti or vi', own: () => { const [who, v] = any([['your friend Marko', 0], ['a doctor you have just met', 1], ['your grandmother', 0], ['the lady at the bank', 1], ['a six-year-old', 0], ['your girlfriend\'s father, first meeting', 1], ['two of your friends together', 1], ['a policeman', 1], ['your cousin', 0]] as const); const [t, w0] = any([['Kako si?', 'Kako ste?'], ['Odakle si?', 'Odakle ste?'], ['Kako se zoveš?', 'Kako se zovete?'], ['Izvini!', 'Izvinite!'], ['Šta radiš?', 'Šta radite?']]); return choice({ point: 'tivi', ask: 'Who are you talking to?', big: who, ans: v ? w0 : t, opts: [t, w0], work: [v ? 'Strangers, older people, officials, and any group of people: vi.' : 'Family, friends and children: ti.', v ? `"${t}" would sound cheeky, or wrong for more than one person.` : `"${w0}" would put distance between you.`] }) } },
  greet: { sr: 'Pozdravi', en: 'Greetings', own: () => { const [q, x, ...o] = any([['07:30, at the bakery', 'Dobro jutro', 'Dobro veče', 'Laku noć'], ['13:00, entering an office', 'Dobar dan', 'Laku noć', 'Ćao'], ['20:00, arriving at a restaurant', 'Dobro veče', 'Laku noć', 'Dobro jutro'], ['23:30, going to bed', 'Laku noć', 'Dobro veče', 'Dobar dan'], ['Leaving the bank', 'Do viđenja', 'Laku noć', 'Dobar dan'], ['Leaving your friends', 'Ćao', 'Do viđenja', 'Dobar dan'], ['A guest sits down to eat', 'Prijatno', 'Živeli', 'Srećno'], ['Glasses in the air', 'Živeli', 'Prijatno', 'Srećno']]); return choice({ point: 'greet', ask: 'What do you say?', big: q, ans: x, opts: [x, ...o], work: ['Laku noć is only for parting at night, never for arriving.'] }) } },
  biti: { sr: 'Glagol biti', en: 'to be', pick: (t, _r, k) => word(String(k[1])) === 'biti' && /^v:[pN]/.test(t), kinds: ['swap', 'swap', 'type', 'listen'] },
  gender: { sr: 'Rod', en: 'Noun gender', own: () => { const id = any(nouns('gender', (l) => !('pl' in (l.o ?? {})) && (l.rank ?? 0) > 0)); const l = lx.get(id)!, g = { m: 'muški (taj)', f: 'ženski (ta)', n: 'srednji (to)' }; const e = word(id).slice(-1); return choice({ point: 'gender', ask: 'Taj, ta or to?', big: word(id), en: l.en, ans: g[l.g!], opts: Object.values(g), work: [e === 'a' && l.g === 'm' ? 'Ends in -a but names a man, so it is masculine.' : e === 'a' ? 'Ends in -a: feminine.' : /[oe]/.test(e) ? (l.g === 'n' ? 'Ends in -o or -e: neuter.' : 'Looks neuter but is masculine. Learn this one.') : l.g === 'm' ? 'Ends in a consonant: masculine.' : 'Ends in a consonant but is feminine, like noć, stvar and ljubav. Learn it with "ta".'], d: l.g === 'f' && e !== 'a' ? 3 : 1 }) } },
  'nom-sg': { sr: 'Nominativ', en: 'Nominative', cas: 'N', pick: nounIs('N', 's'), kinds: ['hunt', 'type', 'build', 'listen'], tpl: [() => { const n = any(THING()), x = any(ADJ()); return [`To je ${lx.form(x.id, `a:Ns${n.g}`)} ${n.id}.`, `That is ${a(n, x.en)}.`] }] },
  'adj-nom': { sr: 'Pridevi u nominativu', en: 'Adjective agreement', cas: 'N', pick: (t, r) => /^a:N/.test(t) && /^(A|B)/.test(r), kinds: ['swap', 'fill', 'type'], tpl: [() => { const n = any(THING()), x = any(ADJ()); return [`${cap(my(n, 'N'))} ${n.id} je ${lx.form(x.id, `a:Ns${n.g}`)}.`, `My ${n.en} is ${x.en}.`] }] },
  voc: { sr: 'Vokativ', en: 'Vocative', cas: 'V', pick: nounIs('V'), kinds: ['swap', 'fill', 'type'], tpl: [() => { const [x, v, e] = any([['brat', 'Brate', 'Brother'], ['sin', 'Sine', 'Son'], ['deda', 'Deda', 'Grandpa'], ['baka', 'Bako', 'Grandma'], ['prijatelj', 'Prijatelju', 'Friend'], ['doktor', 'Doktore', 'Doctor'], ['gospodin', 'Gospodine', 'Sir'], ['gospođa', 'Gospođo', "Ma'am"], ['čovek', 'Čoveče', 'Man'], ['žena', 'Ženo', 'Woman'], ['drug', 'Druže', 'Friend (m)'], ['učitelj', 'Učitelju', 'Teacher']]); void x; const [q, qe] = any([['gde si', 'where are you'], ['dođi', 'come here'], ['šta radiš', 'what are you doing']]); return [`${v}, ${q}${/dođi/.test(q) ? '!' : '?'}`, `${e}, ${qe}${/come/.test(qe) ? '!' : '?'}`] }] },
  num: { sr: 'Brojevi', en: 'Numbers', own: () => { const n = any([() => 1 + Math.floor(R() * 20), () => 20 + Math.floor(R() * 80), () => 100 + Math.floor(R() * 900)])(); return words({ point: 'num', ask: 'Write the number in words', big: String(n), ans: num(n), work: [`${n}: ${num(n)}.`, n > 20 && n % 10 ? 'No "i" in between: dvadeset pet.' : n > 10 && n < 20 ? 'The teens end in -naest.' : 'Say it out loud once.'], d: n > 100 ? 3 : n > 20 ? 2 : 1 }) } },
  clock: { sr: 'Koliko je sati?', en: 'Telling time', own: () => { const h = 1 + Math.floor(R() * 12), m = any([0, 0, 30, 30, 15, 45, 10, 20, 50, 55, 5]); const c = clock(h, m); return words({ point: 'clock', ask: 'What time is it?', big: `${h}:${String(m).padStart(2, '0')}`, ans: c[0], alt: c.slice(1), note: 'clock', work: [m === 30 ? `"Pola ${c[0].split(' ')[1]}" is half way to that hour, so it is one less than the English ear expects.` : m > 30 ? `Past the half you count what is missing to the next hour: ${c[0]}.` : `${c[0]}.`, m === 0 ? 'Sat after 1, sata after 2 to 4, sati from 5.' : ''].filter(Boolean), d: m === 30 ? 3 : 2 }) } },
  imati: { sr: 'Imati i nemati', en: 'to have', pick: lemmaIs(/^(imati|nemati)$/), kinds: VB, tpl: [T.have] },
  'acc-sg': { sr: 'Akuzativ', en: 'Accusative', cas: 'A', pick: nounIs('A', 's', /^O/), tpl: [T.buy, T.want, T.look, T.have, T.drink] },
  cyr: { sr: 'Ćirilica', en: 'Cyrillic', own: () => { const id = any(nouns('cyr', (l) => word(l.id).length > 3 && word(l.id).length < 9 && !l.id.includes(' '))); const w0 = word(id), c = toCyr(w0), back = R() < 0.5; return { kind: 'script', point: 'cyr', d: w0.length > 6 ? 2 : 1, ask: back ? 'Read it. Type it in Latin letters.' : 'Write it in Cyrillic', big: back ? c : w0, en: lx.get(id)!.en, ans: back ? w0 : c, work: [`${w0} = ${c}.`, /lj|nj|dž/.test(w0) ? 'Lj, nj and dž are one letter each in Cyrillic: љ, њ, џ.' : 'Watch the look-alikes: в is v, н is n, р is r, с is s, у is u, х is h.'], id: `cyr:${w0}` } } },
  'pres-am': { sr: 'Prezent na -am', en: 'Present in -am', pick: verbEnd(/am$/), kinds: VB },
  'pres-im': { sr: 'Prezent na -im', en: 'Present in -im', pick: verbEnd(/im$/), kinds: VB },
  'pres-em': { sr: 'Prezent na -em', en: 'Present in -em', pick: verbEnd(/em$/), kinds: VB },
  hteti: { sr: 'Hteti i ne hteti', en: 'to want', pick: (t, _r, k) => word(String(k[1])) === 'hteti' && !isClitic(k[0], t), kinds: VB, tpl: [T.want] },
  'acc-an': { sr: 'Akuzativ: živo i neživo', en: 'Accusative: living things', cas: 'A', pick: (t, r, k) => nounIs('A', 's', /^O/)(t, r, k, null as never, 0) && lx.get(String(k[1]))?.o?.an !== undefined, tpl: [T.see, T.call] },
  motion: { sr: 'Kuda? Akuzativ', en: 'Where to?', cas: 'A', pick: (t, r, k, s) => t[2] === 'A' && /^PA/.test(r) && /^(u|na)$/i.test(s.k[+r.split(':')[1]]?.[0] ?? '') && !isClitic(k[0], t), tpl: [() => { const n = any(IN()); return [`Idem u ${f(n, 'A')}.`, `I'm going to the ${n.en}.`] }, () => { const n = any(ON()); return [`Idem na ${f(n, 'A')}.`, `I'm going to ${n.en === 'work' ? 'work' : 'the ' + n.en}.`] }, () => { const n = any(CITY()); return [`Putujem u ${f(n, 'A')}.`, `I'm travelling to ${n.en}.`] }] },
  'prep-A': { sr: 'Predlozi sa akuzativom', en: 'Prepositions + accusative', cas: 'A', pick: (t, r, k) => t[2] === 'A' && /^PA/.test(r) && !isClitic(k[0], t), tpl: [who((x) => `Ovo je za ${x}.`, (e) => `This is for ${e}.`, 'A', false), () => { const n = any(IN()); return [`Idemo kroz ${f(n, 'A')}.`, `We're going through the ${n.en}.`] }] },
  'nom-pl': { sr: 'Množina: nominativ', en: 'Nominative plural', cas: 'N', pick: nounIs('N', 'p', /^(S|B|A)/), kinds: ['fill', 'swap', 'type', 'words' as Kind].filter((x) => x !== 'words') as Kind[], tpl: [() => { const n = any(COUNT()); return [`Ovo su ${my(n, 'Np', 'moj')} ${f(n, 'Np')}.`, `These are my ${pl(n.en)}.`] }] },
  'acc-pl': { sr: 'Množina: akuzativ', en: 'Accusative plural', cas: 'A', pick: nounIs('A', 'p', /^(O|A|P)/), tpl: [() => { const n = any(COUNT()); return [`Vidim ${f(n, 'Ap')}.`, `I see the ${pl(n.en)}.`] }] },
  'adj-acc': { sr: 'Pridevi u akuzativu', en: 'Adjectives, accusative', cas: 'A', pick: (t) => /^a:A/.test(t), tpl: [T.have, () => { const n = any(PERSM()), x = any([ADJ()[6 - 2], ADJ()[1], ADJ()[0]]); return [`Vidim ${af(x, n, 'A')} ${f(n, 'A')}.`, `I see the ${x.en} ${n.en}.`] }] },
  loc: { sr: 'Lokativ', en: 'Locative', cas: 'L', pick: nounIs('L', undefined, /^(P|A)/), tpl: [() => { const n = any(IN()); return [`Ja sam u ${f(n, 'L')}.`, `I'm in the ${n.en}.`] }, () => { const n = any(CITY()); return [`Živim u ${f(n, 'L')}.`, `I live in ${n.en}.`] }, () => { const n = any(FURN()), m = any(THING().slice(1, 4)); return [`${cap(m.id)} je na ${f(n, 'L')}.`, `The ${m.en} is on the ${n.en}.`] }] },
  about: { sr: 'O kome? O čemu?', en: 'About', cas: 'L', pick: (t, r, k, s) => /^PL/.test(r) && /^o$/i.test(s.k[+r.split(':')[1]]?.[0] ?? '') && !!k && t[2] === 'L', tpl: [who((x) => `Pričam o ${x}.`, (e) => `I'm talking about ${e}.`, 'L'), () => { const n = any(THING()); return [`Mislim o ${f(n, 'L')}.`, `I'm thinking about the ${n.en}.`] }] },
  'motion-loc': { sr: 'Gde ili kuda?', en: 'At school or to school', cas: 'L', pick: (t, r, k, s) => /^P[AL]/.test(r) && /^(u|na)$/i.test(s.k[+r.split(':')[1]]?.[0] ?? '') && /^[nap]:/.test(t) && !!k, kinds: ['swap', 'fill', 'type'], tpl: [() => { const n = any(IN()); return R() < 0.5 ? [`Idem u ${f(n, 'A')}.`, `I'm going to the ${n.en}.`] : [`Ja sam u ${f(n, 'L')}.`, `I'm in the ${n.en}.`] }, () => { const n = any(CITY()); return R() < 0.5 ? [`Putujemo u ${f(n, 'A')}.`, `We're travelling to ${n.en}.`] : [`Živimo u ${f(n, 'L')}.`, `We live in ${n.en}.`] }] },
  'gen-sg': { sr: 'Genitiv', en: 'Genitive', cas: 'G', pick: nounIs('G', 's'), tpl: [() => { const n = any(CITY()); return [`Ja sam iz ${f(n, 'G')}.`, `I'm from ${n.en}.`] }, () => { const n = any(FOOD()); return [`Nema ${f(n, 'G')}.`, `There is no ${n.en}.`] }] },
  'poss-gen': { sr: 'Čije je?', en: 'Genitive of possession', cas: 'G', pick: nounIs('G', undefined, /^GP/), tpl: [() => { const n = any(PERS()), t0 = any(THING()); return [`To je ${t0.id} ${my(n, 'G')} ${f(n, 'G')}.`, `That is my ${n.en}'s ${t0.en}.`] }] },
  'gen-prep': { sr: 'Predlozi sa genitivom', en: 'Prepositions + genitive', cas: 'G', pick: nounIs('G', undefined, /^PG/), tpl: [() => { const n = any(IN()), [p, e] = any([['ispred', 'in front of'], ['iza', 'behind'], ['pored', 'next to'], ['blizu', 'near']]); return [`Čekam te ${p} ${f(n, 'G')}.`, `I'm waiting for you ${e} the ${n.en}.`] }, () => { const n = any(FOOD()); return [`Ne mogu bez ${f(n, 'G')}.`, `I can't do without ${n.mass ? n.en : 'a ' + n.en}.`] }, who((x) => `Dolazim od ${x}.`, (e) => `I'm coming from ${e}'s.`, 'G')] },
  'gen-qty': { sr: 'Genitiv količine', en: 'Genitive of quantity', cas: 'G', pick: nounIs('G', undefined, /^(Q|NG|IG|GP)/), tpl: [() => { const n = any(DRINK()); return [`Molim čašu ${f(n, 'G')}.`, `A glass of ${n.en}, please.`] }, () => { const n = any(FOOD().filter((x) => x.mass)); return [`Imamo malo ${f(n, 'G')}.`, `We have a little ${n.en}.`] }, () => { const n = any(FOOD()); return [`Nemam ${f(n, 'G')}.`, `I don't have any ${n.mass ? n.en : pl(n.en)}.`, [`Nemam ${f(n, 'A')}.`]] }] },
  past: { sr: 'Prošlo vreme', en: 'Past tense', pick: (t) => /^v:l/.test(t), kinds: VB },
  'past-me': { sr: 'Ja, muškarac', en: 'Past tense about yourself', pick: (t, _r, _k, s) => t === 'v:lms' && s.k.some((x) => /^(sam|nisam)$/i.test(x[0])), kinds: ['fill', 'type', 'swap'], tpl: [() => { const [v, e] = any([['radio', 'worked'], ['spavao', 'slept'], ['čitao', 'read'], ['učio', 'studied'], ['kuvao', 'cooked'], ['pisao', 'wrote'], ['gledao film', 'watched a film']]); const [w0, we] = any([['Juče', 'yesterday'], ['Sinoć', 'last night'], ['Danas', 'today']]); return [`${w0} sam ${v}.`, `I ${e} ${we}.`, [`${cap(v.split(' ')[0])} sam ${[...v.split(' ').slice(1), w0.toLowerCase()].join(' ')}.`]] }] },
  neg: { sr: 'Odričan oblik', en: 'Negation', pick: (t, _r, k, s, i) => /^v:N/.test(t) || (/^v:p/.test(t) && s.k[i - 1]?.[0].toLowerCase() === 'ne') || /^(niko|ništa|nikad|nigde)$/.test(word(String(k[1]))), kinds: ['type', 'build', 'fill', 'listen'] },
  'pron-short': { sr: 'Kratke zamenice', en: 'Short pronouns', pick: (t, _r, k) => /^p:[GDA]/.test(t) && isClitic(k[0], t), kinds: ['swap', 'fill', 'type', 'build'], tpl: [() => { const [c, e] = any([['ga', 'him'], ['je', 'her'], ['ih', 'them'], ['te', 'you'], ['vas', 'you (plural)']]); const [v, ve] = any([['Vidim', 'I see'], ['Volim', 'I love'], ['Čekam', "I'm waiting for"], ['Zovem', "I'm calling"]]); return [`${v} ${c}.`, `${ve} ${e}.`] }] },
  'pron-long': { sr: 'Duge zamenice', en: 'Long pronouns', pick: (t, _r, k) => /^p:[GDAIL]/.test(t) && PRON.test(word(String(k[1]))) && !isClitic(k[0], t), kinds: ['swap', 'fill', 'type'], tpl: [() => { const [c, e] = any([['mene', 'me'], ['tebe', 'you'], ['njega', 'him'], ['nju', 'her'], ['nas', 'us'], ['njih', 'them']]); return [`Ovo je za ${c}.`, `This is for ${e}.`, c === 'tebe' ? ['Ovo je za vas.'] : []] }] },
  qwords: { sr: 'Upitne reči', en: 'Question words', own: () => { const [q, w0, ...o] = any([['___ si? — Ja sam Marko.', 'Ko', 'Šta', 'Gde'], ['___ radiš? — Kuvam ručak.', 'Šta', 'Ko', 'Kad'], ['___ živiš? — U Beogradu.', 'Gde', 'Kuda', 'Kad'], ['___ ideš? — U školu.', 'Kuda', 'Gde', 'Ko'], ['___ dolaziš? — U petak.', 'Kad', 'Kako', 'Gde'], ['___ kasniš? — Zato što spavam.', 'Zašto', 'Kako', 'Kad'], ['___ si? — Dobro, hvala.', 'Kako', 'Ko', 'Gde'], ['___ je ovo torba? — Moja.', 'Čija', 'Koja', 'Čiji'], ['___ košta? — Sto dinara.', 'Koliko', 'Kako', 'Šta'], ['___ film gledaš? — Stari.', 'Koji', 'Čiji', 'Ko'], ['___ čekaš? — Brata.', 'Koga', 'Ko', 'Kome'], ['___ pišeš? — Sestri.', 'Kome', 'Koga', 'Ko'], ['Od ___ je supa? — Od mesa.', 'čega', 'šta', 'čemu'], ['Sa ___ ideš? — Sa Anom.', 'kim', 'ko', 'koga'], ['___ je sat? — Moj.', 'Čiji', 'Čija', 'Koji']]); return choice({ point: 'qwords', ask: 'Which question word?', big: q, ans: w0, opts: [w0, ...o], d: 2, work: ['Read the answer first: it tells you what was asked.', w0 === 'Kuda' ? 'Kuda asks for direction, gde for place. In everyday Belgrade speech "gde ideš" is common too.' : `The answer fits "${w0.toLowerCase()}".`] }) } },
  poss: { sr: 'Moj, tvoj, njegov', en: 'Possessives', pick: (t, _r, k) => /^p:/.test(t) && /^(moj|tvoj|naš|vaš|njegov|njen|njihov)$/.test(word(String(k[1]))), kinds: ['swap', 'fill', 'type'], tpl: [() => { const n = any(PERS()); const [p, e] = any([['moj', 'my'], ['tvoj', 'your'], ['njegov', 'his'], ['njen', 'her'], ['naš', 'our']]); return [`Vidim ${my(n, 'A', p)} ${f(n, 'A')}.`, `I see ${e} ${n.en}.`, p === 'tvoj' ? [`Vidim ${my(n, 'A', 'vaš')} ${f(n, 'A')}.`] : []] }] },
  svoj: { sr: 'Svoj', en: "One's own", pick: lemmaIs(/^(svoj|sebe)$/), kinds: ['swap', 'fill', 'type'], tpl: [() => { const n = any(PERS()); return [`Marko zove ${my(n, 'A', 'svoj')} ${f(n, 'A')}.`, `Marko is calling his (own) ${n.en}.`] }] },
  days: { sr: 'Dani', en: 'Days', cas: 'A', pick: (t, _r, k) => /^(ponedeljak|utorak|sreda|četvrtak|petak|subota|nedelja)$/.test(word(String(k[1]))) && !!t, tpl: [() => { const n = any(DAY()); const [v, e] = any([['Dolazim', "I'm coming"], ['Radim', 'I work'], ['Učim', 'I study']]); return [`${v} u ${f(n, 'A')}.`, `${e} on ${n.en}.`] }] },
  dates: { sr: 'Datumi', en: 'Dates', cas: 'G', pick: (t, _r, k) => /^(januar|februar|mart|april|maj|jun|jul|avgust|septembar|oktobar|novembar|decembar)$/.test(word(String(k[1]))) && !!t, tpl: [() => { const n = any(MONTH()); const [o, e] = any([['prvog', 'first'], ['petog', 'fifth'], ['desetog', 'tenth'], ['dvadesetog', 'twentieth'], ['trećeg', 'third']]); return [`Putujem ${o} ${f(n, 'G')}.`, `I'm travelling on the ${e} of ${n.en}.`] }] },
  'time-acc': { sr: 'Vreme u akuzativu', en: 'Time in the accusative', cas: 'A', pick: (t, r, _k, s) => t[2] === 'A' && (r === 'T' || (/^PA/.test(r) && /^(u|za)$/i.test(s.k[+r.split(':')[1]]?.[0] ?? ''))), tpl: [() => { const n = any(DAY()); return [`Vidimo se u ${f(n, 'A')}.`, `See you on ${n.en}.`] }, () => { const [x, e] = any([['sat vremena', 'an hour'], ['nedelju dana', 'a week'], ['godinu dana', 'a year'], ['mesec dana', 'a month']]); return [`Dolazim za ${x}.`, `I'm coming in ${e}.`] }] },
  food: { sr: 'Hrana i kupovina', en: 'Food and shopping', cas: 'A', pick: nounIs('A', 's', /^O/), tpl: [T.buy, T.want, () => { const n = any(FOOD()), m = any(FOOD().filter((x) => x.id !== n.id)); return [`Molim vas, ${f(n, 'A')} i ${f(m, 'A')}.`, `${cap(a(n))} and ${a(m)}, please.`, [`${cap(f(n, 'A'))} i ${f(m, 'A')}, molim vas.`, `${cap(f(n, 'A'))} i ${f(m, 'A')}, molim.`, `Molim ${f(n, 'A')} i ${f(m, 'A')}.`]] }] },
  dat: { sr: 'Dativ', en: 'Dative', cas: 'D', pick: nounIs('D'), tpl: [() => { const t0 = any(THING()), o = f(t0, 'A'); return who((x) => `Dajem ${x} ${o}.`, (e) => `I'm giving ${e} ${a(t0)}.`, 'D')() }, who((x) => `Pišem ${x}.`, (e) => `I'm writing to ${e}.`, 'D')] },
  'dat-verbs': { sr: 'Glagoli sa dativom', en: 'Verbs that take the dative', cas: 'D', pick: (t, r) => t[2] === 'D' && /^(OD|D)/.test(r), tpl: [() => { const [v, e] = any([['Pomažem', "I'm helping"], ['Verujem', 'I believe'], ['Zahvaljujem', "I'm thanking"]]); return who((x) => `${v} ${x}.`, (y) => `${e} ${y}.`, 'D')() }, () => { const n = any(THING()); const [c, e] = any([['mi', 'I like'], ['mu', 'He likes'], ['joj', 'She likes'], ['nam', 'We like']]); return [`Sviđa ${c} se ${my(n, 'N', 'tvoj')} ${n.id}.`, `${e} your ${n.en}.`] }] },
  boleti: { sr: 'Boli me', en: 'It hurts', pick: lemmaIs(/^boleti$/), kinds: VB, tpl: [() => { const n = any(BODY()); const [c, e] = any([['me', 'My'], ['ga', 'His'], ['je', 'Her'], ['te', 'Your']]); return [`Boli ${c} ${n.id}.`, `${e} ${n.en} hurts.`] }] },
  'ins-means': { sr: 'Čime? Instrumental', en: 'Instrumental: means', cas: 'I', pick: nounIs('I', undefined, /^(M|A|OI|T)/), tpl: [() => { const n = any(RIDE()); return [`Idem ${f(n, 'I')}.`, `I'm going by ${n.en}.`] }, () => { const n = any(TOOL()); return n.id === 'olovka' ? ['Pišem olovkom.', "I'm writing with a pencil."] : [`Jedem ${f(n, 'I')}.`, `I'm eating with ${n.id === 'ruka' ? 'my hand' : a(n)}.`] }] },
  'ins-sa': { sr: 'S kim? Sa + instrumental', en: 'With whom', cas: 'I', pick: (t, r, k, s) => /^PI/.test(r) && /^sa?$/i.test(s.k[+r.split(':')[1]]?.[0] ?? '') && t[2] === 'I' && !!k, tpl: [who((x) => `Idem u grad ${/^[sšzž]/.test(x) ? 'sa' : 's'} ${x}.`, (e) => `I'm going to town with ${e}.`, 'I'), who((x) => `Živim sa ${x}.`, (e) => `I live with ${e}.`, 'I'), () => { const n = any(FOOD().slice(4, 7)); return [`Volim hleb sa ${f(n, 'I')}.`, `I like bread with ${n.en}.`] }] },
  'ins-pos': { sr: 'Pod, nad, pred, za', en: 'Position with instrumental', cas: 'I', pick: (t, r, k, s) => /^PI/.test(r) && !/^sa?$/i.test(s.k[+r.split(':')[1]]?.[0] ?? '') && !!k && t[2] === 'I', tpl: [() => { const n = any(FURN()), [w0, e] = any([['Mačka', 'cat'], ['Pas', 'dog'], ['Ključ', 'key']]); return [`${w0} je pod ${f(n, 'I')}.`, `The ${e} is under the ${n.en}.`, [`${w0} je ispod ${f(n, 'G')}.`]] }, () => { const n = any(IN()); return [`Auto je pred ${f(n, 'I')}.`, `The car is in front of the ${n.en}.`, [`Auto je ispred ${f(n, 'G')}.`]] }] },
  ...genPl('gen-pl-a', 'Genitiv množine na -a', 'Genitive plural in -a', (id, g) => g.endsWith('a') && plain(id, g)),
  ...genPl('gen-pl-ins', 'Genitiv množine: umetnuto a', 'Genitive plural: the inserted a', (id, g) => g.endsWith('a') && !plain(id, g)),
  ...genPl('gen-pl-i', 'Genitiv množine na -i', 'Genitive plural in -i and odd ones', (_id, g) => /(i|ju|gu|ku)$/.test(g)),
  'fem-cons': { sr: 'Noć, stvar, ljubav', en: 'Feminine nouns in a consonant', pick: (t, _r, k) => /^n:/.test(t) && lx.get(String(k[1]))?.g === 'f' && !/a$/.test(word(String(k[1]))), kinds: ['swap', 'fill', 'type', 'listen'] },
  'num-paucal': { sr: 'Dva, tri, četiri', en: '2, 3, 4 with nouns', cas: 'G', pick: (_t, r) => /^C/.test(r), tpl: [() => { const n = any(COUNT()), k = 2 + Math.floor(R() * 3); return [`Imam ${num(k, n.g as 'm')} ${n.g === 'f' ? f(n, 'Np') : f(n, 'G')}.`, `I have ${['two', 'three', 'four'][k - 2]} ${pl(n.en)}.`] }] },
  'num-5': { sr: 'Pet i više', en: 'Five and up', cas: 'G', pick: (t, r) => /^Q/.test(r) && t[3] === 'p', tpl: [() => { const n = any(COUNT()), k = 5 + Math.floor(R() * 6); return [`Imam ${num(k)} ${f(n, 'Gp')}.`, `I have ${['five', 'six', 'seven', 'eight', 'nine', 'ten'][k - 5]} ${pl(n.en)}.`] }] },
  'num-mix': { sr: 'Broj plus imenica', en: 'Any number plus noun', own: () => { const n = any(COUNT()), k = any([1, 2, 3, 4, 5, 7, 11, 12, 21, 22, 24, 25, 31, 100, 101, 103]); const c = numClass(k), form = c === 's' ? n.id : c === 'c' ? (n.g === 'f' ? f(n, 'Np') : f(n, 'G')) : f(n, 'Gp'); return choice({ point: 'num-mix', cas: 'G', ask: 'Which form after this number?', big: `${k} ___`, en: k === 1 ? n.en : pl(n.en), ans: form, opts: [n.id, f(n, 'Np'), f(n, 'G'), f(n, 'Gp'), form], d: 3, work: [k > 20 && c !== 'p' ? `Only the last digit counts: ${k} works like ${k % 10}.` : k > 10 && k < 15 ? 'Eleven to fourteen always behave like five and up.' : `${k} is in the group ${c === 's' ? '"one"' : c === 'c' ? '"two, three, four"' : '"five and up"'}.`, c === 's' ? 'So the noun is singular.' : c === 'c' ? 'So it takes the counting form, which looks like genitive singular.' : 'So it takes the genitive plural.', `${num(k, n.g as 'm')} ${form}.`] }) } },
  deca: { sr: 'Deca, braća, dvoje', en: 'Children and mixed groups', pick: lemmaIs(/^(deca|braća|dvoje|troje|četvoro|petoro|dete)$/), kinds: ['swap', 'fill', 'type'] },
  aspect: { sr: 'Glagolski vid', en: 'Verb aspect', pick: aspPair, kinds: AP },
  'aspect-pairs': { sr: 'Vidski parovi', en: 'Aspect pairs', own: () => { const c = nounCache['asp'] ??= [...lx.lemmas].filter(([, l]) => l.pos === 'v' && l.asp === 'i' && l.pair && (l.rank ?? 9e9) < 9000 && lx.get(l.pair)).map(([k]) => k); const id = any(c), l = lx.get(id)!, p = lx.get(l.pair!)!; const back = R() < 0.5, [q, x] = back ? [p, l] : [l, p]; const o = shuffle(c).slice(0, 40).map((z) => (back ? z : word(lx.get(z)!.pair!))).filter((z) => z !== x.id && z[0] === x.id[0]).slice(0, 2); while (o.length < 3) { const z = any(c); o.push(back ? word(z) : word(lx.get(z)!.pair!)) } return choice({ point: 'aspect-pairs', ask: back ? 'What is its imperfective partner?' : 'What is its perfective partner?', big: word(q.id), en: q.en, ans: word(x.id), opts: [word(x.id), ...o], d: 2, work: [`${word(l.id)} is the line: ${l.en}, as a process or habit.`, `${word(p.id)} is the dot: ${p.en}, done.`] }) } },
  'aspect-past': { sr: 'Vid u prošlosti', en: 'Aspect in the past', pick: (t, r, k, s, i) => /^v:l/.test(t) && aspPair(t, r, k, s, i), kinds: AP },
  'aspect-future': { sr: 'Vid u budućnosti', en: 'Aspect in the future', pick: (t, r, k, s, i) => /^v:(f|n|p)/.test(t) && aspPair(t, r, k, s, i) && s.k.some((x) => /^v:f/.test(String(x[2])) || /^(ću|ćeš|će|ćemo|ćete|kad|ako|čim|dok)$/i.test(x[0])), kinds: AP },
  future: { sr: 'Buduće vreme', en: 'Future tense', pick: (t, _r, k, s, i) => /^v:f/.test(t) || (t === 'v:n' && /^(ću|ćeš|će|ćemo|ćete)$/i.test(s.k[i + 1]?.[0] ?? '')) || (/^(ću|ćeš|će|ćemo|ćete)$/i.test(k[0])), kinds: VB, tpl: [() => { const [v, e] = any([['raditi', 'work'], ['spavati', 'sleep'], ['učiti', 'study'], ['kuvati', 'cook'], ['putovati', 'travel']]); const [c, w0] = any([['ću', 'I'], ['ćeš', 'You'], ['ćemo', 'We'], ['će', 'He']]); return [`Sutra ${c} ${v}.`, `${w0} will ${e} tomorrow.`, [`${cap(v.slice(0, -2))}${c} sutra.`, ...(c === 'će' ? [`On će sutra ${v}.`, `On će ${v} sutra.`] : c === 'ćeš' ? [`Sutra ćete ${v}.`] : [])]] }] },
  imperative: { sr: 'Imperativ', en: 'Commands', pick: (t) => /^v:i/.test(t), kinds: ['fill', 'type', 'swap', 'listen'] },
  se: { sr: 'Povratno se', en: 'Se', pick: (_t, _r, k) => /^se$/i.test(k[0]), kinds: CL },
  modals: { sr: 'Moći, morati, trebati', en: 'Can, must, need', pick: lemmaIs(/^(moći|morati|trebati|smeti|umeti|želeti)$/), kinds: VB },
  'motion-verbs': { sr: 'Glagoli kretanja', en: 'Motion verbs', pick: lemmaIs(/^(ići|doći|dolaziti|otići|odlaziti|poći|krenuti|putovati|voziti|stići|stizati)$/), kinds: VB },
  'motion-prefix': { sr: 'Prefiksi kretanja', en: 'Motion prefixes', pick: lemmaIs(/^(ući|izaći|preći|proći|prići|naići|sići|obići|doći|otići|ulaziti|izlaziti|prelaziti|prolaziti|silaziti)$/), kinds: ['aspect', 'fill', 'type', 'build'] },
  compare: { sr: 'Poređenje', en: 'Comparison', pick: (t) => /^a:....[23]/.test(t) || /^r:/.test(t), kinds: ['fill', 'type', 'swap'], own: () => { const c = nounCache['cmp'] ??= [...lx.lemmas].filter(([k, l]) => l.pos === 'a' && (l.rank ?? 9e9) < 6000 && lx.form(k, 'a:Nsm2')).map(([k]) => k); const id = any(c), s = R() < 0.35; const ans = lx.form(id, s ? 'a:Nsm3' : 'a:Nsm2'); return words({ point: 'compare', ask: s ? 'Say "the most …"' : 'Say "more …"', big: word(id), en: lx.get(id)!.en, ans, alt: lx.forms(id).filter(([, t]) => t.startsWith(s ? 'a:Nsm3' : 'a:Nsm2')).map((x) => x[0]), work: [`${word(id)} → ${lx.form(id, 'a:Nsm2')} → ${lx.form(id, 'a:Nsm3')}.`, /iji$/.test(ans) ? 'The regular ending is -iji.' : 'A short, common adjective: -ji fuses with the last sound, or it is one of the four rebels.'] }) } },
  'poss-adj': { sr: 'Prisvojni pridevi', en: "Marko's, Mum's", own: () => { const [b, m, f0, n, e] = any([['Marko', 'Markov', 'Markova', 'Markovo', "Marko's"], ['Ana', 'Anin', 'Anina', 'Anino', "Ana's"], ['brat', 'bratov', 'bratova', 'bratovo', "brother's"], ['sestra', 'sestrin', 'sestrina', 'sestrino', "sister's"], ['mama', 'mamin', 'mamina', 'mamino', "mum's"], ['tata', 'tatin', 'tatina', 'tatino', "dad's"], ['Milan', 'Milanov', 'Milanova', 'Milanovo', "Milan's"], ['Jelena', 'Jelenin', 'Jelenina', 'Jelenino', "Jelena's"]]); const t0 = any(THING()); const ans = { m, f: f0, n }[t0.g as 'm']; return choice({ point: 'poss-adj', ask: `Whose? (${b})`, big: `___ ${t0.id}`, en: `${e} ${t0.en}`, ans, opts: [m, f0, n], d: 2, work: [/a$/.test(b) ? 'From a name in -a: -in.' : 'From a name in a consonant or -o: -ov.', `${t0.id} is ${{ m: 'masculine', f: 'feminine', n: 'neuter' }[t0.g as 'm']}, so: ${ans}.`, 'With a single plain owner this is more natural than the genitive.'] }) } },
  clitic: { sr: 'Enklitike na drugom mestu', en: 'Clitics stand second', pick: (t, _r, k) => isClitic(k[0], t), kinds: CL },
  'clitic-stack': { sr: 'Red enklitika', en: 'Clitic order', pick: (t, _r, k, s) => isClitic(k[0], t) && s.k.filter((x) => isClitic(x[0], x[2])).length > 1, kinds: CL, tpl: [() => { const [d, de] = any([['ti', 'to you'], ['mu', 'to him'], ['joj', 'to her'], ['im', 'to them']]); const [c, ce] = any([['ga', 'it (m)'], ['ih', 'them']]); const [h, w0] = any([['sam', 'I'], ['smo', 'We']]); if (R() < 0.3) return [`Dao si mi ${c}.`, `You gave ${ce} to me.`, [`Dala si mi ${c}.`, `Dali ste mi ${c}.`]]; return [`${h === 'sam' ? 'Dao' : 'Dali'} ${h} ${d} ${c}.`, `${w0} gave ${ce} ${de}.`] }] },
  'clitic-je': { sr: 'Se i je', en: 'Je goes last', pick: (t, _r, k) => /^je$/i.test(k[0]) && isClitic(k[0], t), kinds: CL },
  koji: { sr: 'Koji', en: 'Who, which', pick: lemmaIs(/^koji$/), kinds: ['swap', 'fill', 'type', 'build'] },
  'koji-gd': { sr: 'Od kojeg, kojem', en: 'Whom: genitive and dative', pick: (t, _r, k) => /^koj/i.test(k[0]) && /^p:[GD]/.test(t), kinds: ['swap', 'fill', 'type'] },
  'koji-il': { sr: 'S kojim, u kojem', en: 'Whom: instrumental and locative', pick: (t, _r, k) => /^koj/i.test(k[0]) && /^p:[IL]/.test(t), kinds: ['swap', 'fill', 'type'] },
  sto: { sr: 'Što i gde', en: 'Clauses with što and gde', pick: (_t, _r, k) => /^(što|gde)$/i.test(k[0]), kinds: ['type', 'build', 'listen'] },
  conditional: { sr: 'Potencijal', en: 'Conditional', pick: (_t, _r, k) => /^(bih|bi|bismo|biste)$/i.test(k[0]), kinds: ['swap', 'fill', 'type', 'build'], tpl: [() => { const [h, w0, x] = any([['bih', 'I', 'o'], ['bismo', 'We', 'li']]); const [v, e] = any([['radi', 'work'], ['spava', 'sleep'], ['putova', 'travel'], ['osta', 'stay']]); return [`${cap(v + x)} ${h}.`, `${w0} would ${e}.`, w0 === 'I' ? [`Ja bih ${v + x}.`] : [`Mi bismo ${v + x}.`]] }] },
  if: { sr: 'Ako, da i kad bi', en: 'Real and unreal ifs', pick: (_t, _r, k) => /^(ako|kad)$/i.test(k[0]), kinds: ['type', 'build', 'listen'] },
  'da-pres': { sr: 'Da + prezent', en: 'Da-clauses', pick: (_t, _r, k, s, i) => /^da$/i.test(k[0]) && i > 0 && /^v:/.test(String(s.k.slice(i + 1).find((x) => /^v:p/.test(String(x[2])))?.[2])), kinds: CL },
  reported: { sr: 'Neupravni govor', en: 'Reported speech', pick: (_t, _r, k, s) => /^(da|li|gde|kad|zašto)$/i.test(k[0]) && s.k.some((x) => /^(reći|kazati|pitati|misliti|znati|tvrditi|odgovoriti)$/.test(word(String(x[1])))), kinds: CL },
  'imperative-neg': { sr: 'Nemoj, ne', en: "Don'ts", pick: (t, _r, k, s, i) => /^(nemoj|nemojte|nemojmo)$/i.test(k[0]) || (/^v:i/.test(t) && s.k[i - 1]?.[0].toLowerCase() === 'ne'), kinds: ['type', 'build', 'fill'], tpl: [() => { const [i, i2, e] = any([['pušiti', 'puši', 'smoke'], ['zaboraviti', 'zaboravi', 'forget'], ['otvarati prozor', 'otvaraj prozor', 'open the window'], ['čekati', 'čekaj', 'wait'], ['gledati dole', 'gledaj dole', 'look down']]); return [`Ne ${i2}!`, `Don't ${e}!`, [`Nemoj ${i}!`]] }] },
  'when-clauses': { sr: 'Kad, dok, čim', en: 'When, while, as soon as', pick: (t, r, k, s, i) => aspPair(t, r, k, s, i) && s.k.some((x) => /^(kad|dok|čim|pošto|kada|otkad)$/i.test(x[0])), kinds: AP },
  passive: { sr: 'Trpni pridev', en: 'Passive', pick: (t) => /^t:/.test(t), kinds: ['swap', 'fill', 'type', 'listen'] },
  vadv: { sr: 'Radeći, uradivši', en: 'Verbal adverbs', pick: (t) => /^v:[gh]$/.test(t), kinds: ['fill', 'type', 'build', 'listen'] },
  collective: { sr: 'Zbirne imenice', en: 'Collectives', pick: lemmaIs(/^(deca|braća|gospoda|vlastela|lišće|cveće|kamenje|granje|drveće|vrata|leđa|kola|pantalone|makaze|naočare|novine)$/), kinds: ['swap', 'fill', 'type', 'listen'] },
  'neg-pron': { sr: 'Niko, ni od koga', en: 'Nobody, with prepositions', pick: lemmaIs(/^(niko|ništa|neko|nešto|iko|išta|nikakav|nijedan)$/), kinds: ['swap', 'fill', 'type'] },
  dimin: { sr: 'Deminutivi', en: 'Diminutives', own: () => { const [b, d, e] = any([['kuća', 'kućica', 'little house'], ['ruka', 'ručica', 'little hand'], ['sto', 'stočić', 'little table'], ['grad', 'gradić', 'little town'], ['selo', 'seoce', 'little village'], ['pismo', 'pisamce', 'little letter'], ['pas', 'psić', 'puppy'], ['mačka', 'mače', 'kitten'], ['noga', 'nožica', 'little leg'], ['knjiga', 'knjižica', 'booklet'], ['ključ', 'ključić', 'little key'], ['brat', 'brata', 'bro (dear)'], ['kafa', 'kafica', 'a nice little coffee']]); const o = shuffle([b + 'ica', b + 'ić', b.replace(/[aeo]$/, '') + 'ica', b.replace(/[aeo]$/, '') + 'ić', b.replace(/[aeo]$/, '') + 'če']).filter((x) => x !== d).slice(0, 3); return choice({ point: 'dimin', ask: 'Make it small or dear', big: b, en: e, ans: d, opts: [d, ...o], d: 2, work: [`${b} → ${d}.`, 'Feminine: -ica. Masculine: -ić. Neuter: -ce, -ence. K, g, h soften in front.'] }) } },
  order: { sr: 'Red reči', en: 'Word order', pick: (t) => /^v:/.test(t), kinds: ['build', 'build', 'listen'] },
  'formulas-work': { sr: 'Poslovne formule', en: 'Set phrases for work', from: [70, 84, 98], pick: (_t, _r, _k, _s, i) => i === 0, kinds: ['type', 'build', 'listen'] },
  'formulas-office': { sr: 'Šalter', en: 'Set phrases for offices', from: [71, 86], pick: (_t, _r, _k, _s, i) => i === 0, kinds: ['type', 'build', 'listen'] },
  'formulas-doctor': { sr: 'Kod lekara', en: 'Set phrases for the doctor', from: [72, 85], pick: (_t, _r, _k, _s, i) => i === 0, kinds: ['type', 'build', 'listen'] },
  vnoun: { sr: 'Glagolske imenice', en: 'Verbal nouns', pick: (t, _r, k) => /^n:/.test(t) && /(nje|će)$/.test(word(String(k[1]))) && !/^(cveće|voće|povrće|granje|kamenje|lišće|drveće|pitanje|imanje)$/.test(word(String(k[1]))), kinds: ['swap', 'fill', 'type'] },
  aorist: { sr: 'Aorist', en: 'Aorist', pick: (t) => /^v:o/.test(t), kinds: ['fill', 'type', 'listen', 'swap'] },
  imperfect: { sr: 'Imperfekat', en: 'Imperfect', pick: (t) => /^v:m/.test(t), kinds: ['listen', 'swap'] },
  'preps-all': { sr: 'Svi predlozi', en: 'Every preposition', pick: (t, r, k) => /^P[GDAIL]/.test(r) && /^[nap]:/.test(t) && !isClitic(k[0], t), kinds: ['swap', 'swap', 'fill', 'type'] },
  register: { sr: 'Registar', en: 'Register', own: () => { const [a0, b, c] = any([['Ćao, šta ima?', 'to a friend', 'to a judge'], ['Poštovani, obraćam vam se povodom oglasa.', 'a job application', 'a text to your brother'], ['Molim vas da mi dostavite račun.', 'a letter to a company', 'a chat with a waiter'], ['Ma, nemam pojma.', 'to a friend', 'at a job interview'], ['Da li biste bili ljubazni da sačekate?', 'a receptionist', 'a football fan'], ['Ajde, bre, požuri!', 'to a friend who is late', 'to your boss'], ['Zahvaljujem na ukazanom poverenju.', 'a formal speech', 'thanks for passing the salt'], ['Smorio sam se.', 'to a friend', 'in a report']]); return choice({ point: 'register', ask: 'Where does this belong?', big: a0, ans: b, opts: [b, c], d: 2, work: ['Vi-forms, long verbs and nouns made from verbs are formal.', 'Bre, ma, ajde and shortened words are for friends.'] }) } },
  variants: { sr: 'Varijante', en: 'Variants', own: () => { const c = nounCache['hr'] ??= [...lx.lemmas].filter(([, l]) => l.hr && !/[ij]e/.test(l.hr) && !l.hr.includes(' ') && (l.rank ?? 9e9) < 15000).map(([k]) => k); const id = any(c), l = lx.get(id)!, h = l.hr!.split('/')[0]; return choice({ point: 'variants', ask: 'Which one is Serbian?', en: l.en, big: `${l.en.split(/[;,]/)[0]}`, ans: word(id), opts: [word(id), h], d: 2, work: [`Serbian: ${word(id)}. Croatian or Bosnian: ${h}.`, 'Understand both. Say the Serbian one in Belgrade.'] }) } },
  'case-all': { sr: 'Svi padeži', en: 'All cases', pick: (t, r, k) => /^[nap]:[GDAIL]/.test(t) && !!r && !isClitic(k[0], t), kinds: ['swap', 'fill', 'type'] },
}
function plain(id: string, g: string) { const p = lx.form(id, 'n:Np'); const st = word(id).replace(/[aeo]$/, ''); return g === st + 'a' || g === p.replace(/[aeiou]$/, '') + 'a' }
function genPl(key: string, sr: string, en: string, test: (id: string, g: string) => boolean): Record<string, Spec> {
  return { [key]: { sr, en, cas: 'G', pick: (t, _r, k) => /^n:Gp/.test(t) && test(String(k[1]), plG(String(k[1]))), own: () => {
    const c = nounCache[key] ??= nounsWith((l) => l.rank && !('sg' in (l.o ?? {})) && !('pl' in (l.o ?? {})) && plG(l.id) !== '' && test(l.id, plG(l.id)), 700)
    const id = any(c), l = lx.get(id)!, g = plG(id)
    return words({ point: key, cas: 'G', ask: 'After "mnogo"', big: `${word(id)} → mnogo ___`, en: l.en.split(';')[0], ans: g, alt: lx.forms(id).filter(([, t]) => t.startsWith('n:Gp')).map((x) => x[0]), d: 3, work: [`Mnogo asks for the genitive plural.`, /ju|gu|ku$/.test(g) ? 'Old pairs of the body keep a special -u.' : g.endsWith('i') ? 'This noun takes -i.' : plain(id, g) ? 'Regular: the stem plus -a.' : 'Two consonants meet at the end of the stem, so an extra a slips in between before the ending -a.', `${word(id)}, mnogo ${g}.`] })
  } } }
}

// ───── from a sentence to an activity
const cased = (s: string, like: string) => (s && like[0] !== like[0].toLowerCase() ? cap(s) : s)
const dOf = (kind: Kind, n: number): 1 | 2 | 3 | 4 => (kind === 'swap' || kind === 'aspect' || kind === 'hunt' ? (n > 9 ? 2 : 1) : kind === 'type' ? (n > 7 ? 4 : n > 4 ? 3 : 2) : n > 8 ? 3 : 2)
export const wordsIn = (s: Sr) => s.k.filter((k) => /[\p{L}\d]/u.test(k[0]))

function options(k: Tk): string[] {
  const t = k[2] as string, id = String(k[1]), fs = lx.forms(id), w0 = k[0].toLowerCase()
  let c: string[]
  if (isNominal(t)) {
    if (/^(ja|ti|on|ona|ono|mi|vi|oni|sebe)$/.test(word(id))) c = isClitic(k[0], t) ? ['me', 'te', 'ga', 'je', 'mi', 'ti', 'mu', 'joj', 'ih', 'im', 'nas', 'nam', 'vas', 'vam'] : fs.filter((x) => !x[1].endsWith('!') && !/V|b/.test(x[1])).map((x) => x[0])
    else { const same = fs.filter((x) => x[1][0] === t[0] && (x[1][4] === t[4] || t[4] === '-') && (x[1][5] ?? '1') === (t[5] ?? '1')); c = [...same.filter((x) => x[1][3] === t[3]), ...same.filter((x) => x[1][3] !== t[3])].map((x) => x[0]); if (/^[apt]/.test(t)) c = [...c.slice(0, 5), ...fs.filter((x) => x[1][0] === t[0] && x[1][2] === t[2] && x[1][3] === t[3]).map((x) => x[0]), ...c.slice(5)] }
  } else if (/^v:l/.test(t)) c = fs.filter((x) => /^v:l/.test(x[1])).map((x) => x[0])
  else if (/^(sam|si|je|smo|ste|su)$/.test(w0)) c = ['sam', 'si', 'je', 'smo', 'ste', 'su']
  else if (/^(bih|bi|bismo|biste)$/.test(w0)) c = ['bih', 'bi', 'bismo', 'biste']
  else if (/^(ću|ćeš|će|ćemo|ćete)$/.test(w0)) c = ['ću', 'ćeš', 'će', 'ćemo', 'ćete']
  else c = fs.filter((x) => x[1].slice(0, 3) === t.slice(0, 3) && x[1].length === t.length).map((x) => x[0])
  if (c.length < 3 && /^v:/.test(t)) c = [...c, ...fs.filter((x) => /^v:(p|i|l|n)/.test(x[1])).map((x) => x[0])]
  const eq = new Set(fs.filter((x) => x[1].slice(0, 6) === t.slice(0, 6)).map((x) => x[0].toLowerCase()))
  return [w0, ...shuffle([...new Set(c.map((x) => x.toLowerCase()))].filter((x) => x && !eq.has(x) && x !== w0)).slice(0, 6)].map((x) => cased(x, k[0]))
}
const otherAspect = (k: Tk): string => {
  const l = lx.get(String(k[1])), p = l?.pair ? lx.get(l.pair) : undefined
  if (!p) return ''
  const f = lx.form(p.id, String(k[2])) // some partners have no such form: aorist, adverbs
  return f ? cased(f, k[0]) : ''
}
const neighbourSame = (s: Sr, i: number) => s.k.some((k, j) => j !== i && k[0].toLowerCase() === s.k[i][0].toLowerCase())

export function make(kind: Kind, src: Src, i: number, point: string, cas?: Case): Drill | undefined {
  const { sr, en, alt } = src, k = sr.k[i], n = wordsIn(sr).length
  if (/type|listen|build/.test(kind) && /[.?!:…]\s/.test(sr.s)) return
  const base = { point, cas: cas ?? (isNominal(k?.[2]) ? (k[2] as string)[2] as Case : undefined), sr, en, d: dOf(kind, n), id: `${point}:${kind}:${sr.s}` }
  switch (kind) {
    case 'swap': { if (!k?.[2]) return; const o = options(k); if (o.length < 3) return; return { ...base, kind, at: i, ask: 'Which form fits?', opts: shuffle(o), ans: k[0], work: work(sr, i, lx) } }
    case 'fill': { const l = lx.get(String(k?.[1])); if (!l || !k[2] || word(l.id).toLowerCase() === k[0].toLowerCase() && isNominal(k[2])) return; const show = /^(ja|ti|on|ona|mi|vi|oni|biti|hteti)$/.test(word(l.id)) && isClitic(k[0], k[2]) ? '' : word(l.id); if (!show) return; return { ...base, kind, at: i, ask: 'Write the right form', big: show, ans: k[0], alt: lx.forms(l.id).filter((x) => x[1] === k[2]).map((x) => x[0]), work: work(sr, i, lx) } }
    case 'type': return n > 14 ? undefined : { ...base, kind, ask: 'Say it in Serbian', ans: sr.s, alt, work: workAll(sr, lx) }
    case 'listen': return !sound || n > 12 ? undefined : { ...base, kind, ask: 'Listen and write', ans: sr.s, work: workAll(sr, lx, 3) }
    case 'build': { if (n < 3 || n > 11 || /[„“"]/.test(sr.s)) return; return { ...base, kind, ask: 'Put the sentence together', ans: sr.s, alt, opts: shuffle(wordsIn(sr).map((x) => (x[0][0] !== x[0][0].toLowerCase() && !/^\p{Lu}/u.test(String(x[1] || 'x')) ? x[0][0].toLowerCase() + x[0].slice(1) : x[0]))), work: workAll(sr, lx, 3) } }
    case 'aspect': { if (!k || /^kaž/i.test(k[0])) return; // kažem serves both halves
      const o = otherAspect(k); if (!o || o.toLowerCase() === k[0].toLowerCase()) return; const y = why(sr, i, lx); return { ...base, kind, at: i, ask: 'The line or the dot?', opts: shuffle([k[0], o]), ans: k[0], work: [y?.why ?? '', aspectClue(sr, i), `Not "${o}": that is the other half of the pair.`].filter(Boolean) } }
    case 'hunt': { const c = base.cas; if (!c) return; const hit = sr.k.map((x, j) => (isNominal(x[2]) && (x[2] as string)[2] === c ? j : -1)).filter((j) => j >= 0); if (!hit.length || n < 3) return; return { ...base, kind, ask: `Tap every word in the ${CASE[c].en}`, ans: hit.join(','), work: hit.slice(0, 4).map((j) => `${sr.k[j][0]}: ${why(sr, j, lx)?.why ?? ''}`) } }
  }
}
function aspectClue(s: Sr, i: number): string {
  const l = lx.get(String(s.k[i][1])), t = String(s.k[i][2]), W = s.k.map((k) => k[0].toLowerCase())
  if (l?.asp === 'i') {
    if (/^v:p/.test(t) && !W.includes('da') && !W.some((x) => /^(kad|ako|čim)$/.test(x))) return 'A plain present is always the line.'
    if (/^v:i/.test(t) && W[i - 1] === 'ne') return 'A "don\'t" takes the line.'
    const c = W.find((x) => /^(uvek|često|svaki|svakog|stalno|obično|dugo|ceo|celo|celu|dok|nikad|ponekad|svake|svakodnevno)$/.test(x)); if (c) return `"${c}" points to duration or habit.`
    return 'We look at the activity, not at a finished result.'
  }
  const c = W.find((x) => /^(odmah|već|konačno|najzad|čim|kad|ako|iznenada|odjednom|jednom)$/.test(x)); if (c) return `"${c}" points to one finished event.`
  return 'One event, done, with a result.'
}

let corpus: Src[] = []
let byPoint: Record<string, [Src, number][]> = {}
export function setCorpus(c: Src[]) { corpus = c; byPoint = {} }
export const corpusSize = () => corpus.length
const seenLately: string[] = []

/** Examples of a grammar point among the course sentences. */
export function examples(point: string): [Src, number][] {
  const sp = SPECS[point]; if (!sp?.pick) return []
  return (byPoint[point] ??= corpus.flatMap((s) => { if (sp.from && !sp.from.includes(s.n ?? 0)) return []; const n = wordsIn(s.sr).length; if (n < 2 || n > 13) return []; return s.sr.k.flatMap((k, i): [Src, number][] => (sp.pick!(String(k[2] || ''), String(k[4] || ''), k, s.sr, i) && !neighbourSame(s.sr, i) ? [[s, i]] : [])) }))
}
const DEF: Kind[] = ['swap', 'fill', 'type', 'build', 'hunt', 'listen']

export function fromPairs(L: Pick2<Lesson, 'pairs' | 'id'>): Drill | undefined {
  if (!L.pairs) return
  const { q, p } = L.pairs, i = Math.floor(R() * p.length), back = R() < 0.35 && new Set(p.map((x) => x[1])).size === p.length, [l, r] = back ? [p[i][1], p[i][0]] : p[i]
  const o = [...new Set(p.map((x) => x[back ? 0 : 1]))].filter((x) => x !== r)
  return choice({ point: `pairs:${L.id}`, ask: q, big: l, ans: r, opts: [r, ...shuffle(o).slice(0, 3)], d: 2, work: [`${p[i][0]}: ${p[i][1]}`] })
}
type Pick2<T, K extends keyof T> = { [P in K]: T[P] }

/** One fresh drill for a grammar point. */
export function gen(point: string, want?: Kind[], L?: Lesson): Drill | undefined {
  if (point === 'pairs' || point.startsWith('pairs:')) return L ? fromPairs(L) : undefined
  const sp = SPECS[point]; if (!sp) return
  const kinds = ((want ? (sp.kinds ?? DEF).filter((k) => want.includes(k)) : sp.kinds) ?? DEF).filter((k) => sound || k !== 'listen')
  for (let tries = 0; tries < 30; tries++) {
    let d: Drill | undefined
    if (sp.own && (!sp.pick || R() < 0.45)) d = sp.own()
    else if (sp.tpl && (R() < 0.4 || !examples(point).length)) {
      const [s, en, alt] = any(sp.tpl)(); const sr = pack(s, lx) as unknown as Sr
      const hits = sr.k.map((k, i) => (sp.pick!(String(k[2] || ''), String(k[4] || ''), k, sr, i) ? i : -1)).filter((i) => i >= 0)
      if (hits.length && kinds.length) d = make(any(kinds), { sr, en, alt }, any(hits), point, sp.cas)
    } else { const ex = examples(point); if (ex.length && kinds.length) { const [s, i] = any(ex); d = make(any(kinds), s, i, point, sp.cas) } }
    if (d?.ans && !seenLately.slice(tries < 12 ? 0 : -4).includes(d.id)) { seenLately.push(d.id); if (seenLately.length > 60) seenLately.shift(); return d }
  }
}
/** Drills for one case, for the weak-spot list and the case practice. */
export const CASE_POINTS: Record<Case, string[]> = { N: ['nom-sg', 'nom-pl', 'adj-nom'], G: ['gen-sg', 'gen-prep', 'gen-qty', 'poss-gen', 'gen-pl-a', 'gen-pl-ins', 'num-5'], D: ['dat', 'dat-verbs'], A: ['acc-sg', 'acc-an', 'motion', 'acc-pl', 'adj-acc', 'prep-A'], V: ['voc'], I: ['ins-means', 'ins-sa', 'ins-pos'], L: ['loc', 'about', 'motion-loc'] }

/** Is a tile order good? Any order that keeps the little words second and phrases together. */
export function orderOk(tiles: string[], d: Drill): { ok: boolean; neutral: boolean; why?: string } {
  const norm = (s: string) => s.toLowerCase().replace(/[.,!?;:…–—]/g, ' ').replace(/\s+/g, ' ').trim()
  const t = norm(tiles.join(' '))
  if ([d.ans, ...(d.alt ?? [])].some((x) => norm(x) === t)) return { ok: true, neutral: true }
  const sr = d.sr!, W = tiles.map((x) => x.toLowerCase())
  const c = cliticsOk(W)
  if (!c.ok) return { ok: false, neutral: false, why: c.why === 'first' ? `"${tiles[0]}" cannot stand first. It leans on the word before it.` : c.why === 'order' ? 'The little words are in the wrong order: helper, dative, accusative, se, je.' : 'The little words must stand second.' }
  if (/[,;:]/.test(sr.s.slice(0, -1)) || sr.k.some((k) => /^(da|koji|koja|koje|kad|ako|jer|što|li|ne|i|a|ali|nego|dok|čim)$/i.test(k[0]))) return { ok: false, neutral: false, why: 'Possible words, but this order does not hold together.' }
  // keep noun phrases and preposition phrases in one piece
  const toks = wordsIn(sr), full = sr.k
  const pos = (w: string) => W.indexOf(w.toLowerCase())
  for (const k of toks) {
    const r = String(k[4] || ''), m = /^(A|GP|C|Q|P[GDAIL]):(\d+)$/.exec(r); if (!m) continue
    const h = full[+m[2]]; const a0 = pos(k[0]), b = pos(h[0]); if (a0 < 0 || b < 0) continue
    const gap = W.slice(Math.min(a0, b) + 1, Math.max(a0, b)).filter((x) => !isClitic(x, 'v')).length
    const orig = Math.abs(toks.indexOf(k) - toks.indexOf(h)) - 1
    if (gap > Math.max(0, orig)) return { ok: false, neutral: false, why: `"${k[0]}" and "${h[0]}" belong together.` }
    if (m[1] !== 'A' && a0 < b) return { ok: false, neutral: false, why: `"${h[0]}" comes before "${k[0]}".` }
    if (m[1] === 'A' && a0 > b) return { ok: false, neutral: false, why: `"${k[0]}" goes in front of "${h[0]}" in normal speech.` }
  }
  return { ok: true, neutral: false }
}
void inCase
