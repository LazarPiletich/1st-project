import { useState } from 'react'
import { grammar, index, lesson, lx } from '../data'
import { PREPS } from '../engine/closed'
import { CASE_POINTS, SPECS } from '../engine/drills'
import { CASE, CASES } from '../engine/explain'
import { word, type Case } from '../engine/morph'
import { fold } from '../engine/translit'
import { useSettings } from '../store'
import { Btn, go, Head, Icon, Sec, T, useAsync } from '../ui/bits'
import { Dia } from '../ui/Dia'
import { Pair, RichText, Sr0 } from '../ui/S'
import { Paradigm } from '../ui/WordPanel'

const TOPIC: Record<string, string[]> = { aspekt: ['aspect', 'aspect-pairs', 'aspect-past', 'aspect-future'], klitike: ['clitic', 'clitic-stack', 'clitic-je'], brojevi: ['num-mix', 'num-paucal', 'num-5'], vremena: ['past', 'future', 'conditional', 'aorist'], zamenice: ['pron-short', 'pron-long', 'svoj', 'poss'], red: ['order'], 'poređenje': ['compare'] }
const EXTRA: Record<string, [string, string[]]> = { klitike: ['train', ['Dao:0', 'li:1', 'sam:2', 'mu:3', 'ga:4', 'juče:9']], aspekt: ['time', ['pisati:line:the writing itself', 'napisati:point:done, on paper']], brojevi: ['cols', ['1:jedan brat;jedna žena', '2, 3, 4:dva brata;dve žene', '5+:pet gradova;pet žena']], red: ['chain', ['poznato', 'glagol', 'novo']] }
export function Grammar() {
  const g = useAsync(grammar, []) ?? [], [q, setQ] = useState(''), f = fold(q.trim()), s = useSettings()
  const cards = f.length > 1 ? index.lessons.filter((l) => fold(l.en + ' ' + l.sr + ' ' + l.cards.join(' ') + ' ' + l.can).includes(f)).slice(0, 12) : []
  const vis = (x: { sr: string; en: string; idea: string }) => !f || fold(x.sr + x.en + x.idea).includes(f)
  return <div><Head sr="Gramatika" en="Grammar" /><input type="search" className="in mb-4" value={q} onChange={(e) => setQ(e.target.value)} placeholder="genitive, se, numbers, koji…" aria-label="Search grammar" />
    {cards.length > 0 && <div className="rows mb-5">{cards.map((l) => <a key={l.n} className="row" href={`#/lekcija/${l.n}/ideja`}><span className="flex-1 leading-tight">{l.en}<small className="m block">Lesson {l.n}, {l.level}</small></span><Icon n="next" s={18} /></a>)}</div>}
    <div className="grid gap-2">{g.filter((x) => x.kind === 'case' && vis(x)).map((x) => <a key={x.id} href={`#/gramatika/${x.id}`} className={`c${x.id} card flex items-center gap-4 !py-3`}><b className="head w-7 text-center text-4xl" style={{ color: 'var(--c)' }}>{x.id}</b><span className="min-w-0 leading-tight"><b><T sr={x.sr} en={s.lang === 'both' ? '' : x.en} /></b> <span className="m">{CASE[x.id as Case].q}</span><small className="m block">{x.idea}</small></span></a>)}</div>
    <Sec sr="Ostalo" en="Everything else"><div className="rows">{g.filter((x) => x.kind === 'topic' && vis(x)).map((x) => <a key={x.id} className="row" href={`#/gramatika/${x.id}`}><span className="flex-1 leading-tight"><T sr={x.sr} en={x.en} /><small className="m block">{x.idea}</small></span><Icon n="next" s={18} /></a>)}
      {([['predlozi', 'Predlozi', 'Prepositions and their cases'], ['varijante', 'Varijante', 'Serbian, Croatian, Bosnian'], ['cirilica', 'Ćirilica', 'Cyrillic, printed and handwritten']] as const).map(([id, a, b]) => <a key={id} className="row" href={`#/gramatika/${id}`}><span className="flex-1"><T sr={a} en={b} /></span><Icon n="next" s={18} /></a>)}
      <a className="row" href="#/masina"><span className="flex-1"><T sr="Mašina za padeže" en="Case machine" /></span><Icon n="next" s={18} /></a></div></Sec>
    <a className="btn wide mt-4" href="#/kurs"><T sr="Po lekcijama" en="By lesson" /></a></div>
}
const MODEL: Record<string, string[]> = { m: ['grad', 'brat'], f: ['žena', 'noć'], n: ['selo', 'more'] }
export function GrammarPage({ id }: { id: string }) {
  const g = useAsync(grammar, []), [i, setI] = useState(0)
  if (id === 'predlozi') return <Preps />; if (id === 'varijante') return <Variants />
  if (id === 'cirilica') return <Cyr />
  const x = g?.find((y) => y.id === id); if (!x) return null
  const c = x.kind === 'case' ? (x.id as Case) : undefined, pts = c ? CASE_POINTS[c] : TOPIC[id] ?? [], ms = Object.values(MODEL).flat()
  const ls = index.lessons.filter((l) => pts.some((p) => SPECS[p] && fold(l.en).includes(fold(SPECS[p].en.split(/[ ,:]/)[0]))) || (c && fold(l.en).includes(CASE[c].en))).slice(0, 5)
  return <div className={c ? `c${c}` : ''}><a href="#/gramatika" className="m flex min-h-11 items-center gap-1"><Icon n="back" s={18} /><T sr="Gramatika" en="Grammar" /></a><Head sr={x.sr} en={x.en} right={c && <b className="head text-6xl leading-none" style={{ color: 'var(--c)' }}>{c}</b>} />
    <p className="mb-2 text-[1.150rem]">{x.idea}. {c && <span className="m">{CASE[c].q}</span>}</p>
    {EXTRA[id] && <Dia kind={EXTRA[id][0]} a={EXTRA[id][1]} />}
    <Btn go wide sr="Vežbaj" en="Drill it" onClick={() => go(c ? `#/vezbe/case-${c}` : `#/vezbe/${pts[0]}`)} />
    <div className="mt-5 space-y-4">{x.uses.map((u, k) => <div key={k}><h3>{u.h}</h3><p><RichText b={u.b} /></p><div className="card mt-1.5 !py-1"><Pair sr={u.sr} en={u.en} /></div></div>)}</div>
    <div className="mt-5 rounded-xl bg-ochrewash p-4"><b className="text-ochre"><T sr="Zamka" en="The trap" /></b><p><RichText b={x.trap} /></p></div>
    {c && <Sec sr="Obrasci" en="Endings"><div className="mb-2 flex flex-wrap gap-2">{ms.map((w, k) => <button key={w} className="chip" aria-pressed={k === i} onClick={() => setI(k)}><Sr0 s={w} /></button>)}</div><div className="card"><Paradigm l={lx.get(ms[i])!} hit={lx.form(ms[i], `n:${c}s`)} /></div></Sec>}
    <Sec sr="Vežbe" en="Drills"><div className="flex flex-wrap gap-2">{pts.map((p) => SPECS[p] && <a key={p} className="chip" href={`#/vezbe/${p}`}>{SPECS[p].en}</a>)}</div></Sec>
    {ls.length > 0 && <Sec sr="Lekcije" en="Lessons"><div className="rows">{ls.map((l) => <a key={l.n} className="row" href={`#/lekcija/${l.n}`}><span className="flex-1">{l.en}</span><small className="m">{l.n}</small></a>)}</div></Sec>}</div>
}
function Preps() {
  const [q, setQ] = useState(''), [c, setC] = useState<Case | ''>(''), f = fold(q)
  const list = Object.entries(PREPS).filter(([p, v]) => (!f || fold(p).startsWith(f) || v.en.includes(q.toLowerCase())) && (!c || v.g[c]))
  return <div><Head sr="Predlozi" en="Which case after which preposition" /><input type="search" className="in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="bez, under, with…" aria-label="Search prepositions" /><div className="my-3 flex gap-2">{(['G', 'D', 'A', 'I', 'L'] as Case[]).map((x) => <button key={x} aria-pressed={c === x} aria-label={CASE[x].en} onClick={() => setC(c === x ? '' : x)} className={`c${x} grid size-11 place-items-center rounded-full border-2 font-bold`} style={{ borderColor: 'var(--c)', color: c === x ? 'var(--card)' : 'var(--c)', background: c === x ? 'var(--c)' : 'transparent' }}>{x}</button>)}</div>
    <div className="rows">{list.map(([p, v]) => <div key={p} className="flex gap-3 px-4 py-2.5"><b className="w-24 shrink-0"><Sr0 s={p} /></b><div className="flex-1">{v.en}{Object.entries(v.g).map(([k, m]) => <small key={k} className={`c${k} block`}><b style={{ color: 'var(--c)' }}>{k}</b> <span className="m">{m}</span></small>)}</div></div>)}</div><Btn go wide className="mt-4" sr="Vežbaj" en="Drill prepositions" onClick={() => go('#/vezbe/preps-all')} /></div>
}
function Variants() {
  const [q, setQ] = useState(''), f = fold(q), all = [...lx.lemmas.values()].filter((l) => l.hr).sort((a, b) => (a.rank ?? 9e9) - (b.rank ?? 9e9)).filter((l) => !f || fold(l.id + l.hr).includes(f) || l.en.includes(q.toLowerCase()))
  const lex = all.filter((l) => !sameByE(word(l.id), l.hr!)), ek = all.length - lex.length
  return <div><Head sr="Varijante" en="Serbian, Croatian, Bosnian" /><p>One language area, several standards. Everyone understands everyone. In Belgrade you say the left column, and you only recognise the right one.</p>
    <div className="card my-3"><h3>Three patterns cover most of it</h3><ul className="mt-1 space-y-1"><li><b>e / ije, je</b>: mleko, mlijeko. Dete, dijete. Ovde, ovdje.</li><li><b>da + present / infinitive</b>: hoću da idem, hoću ići.</li><li><b>šta, ko / što, tko</b> in Croatian. Bosnian keeps šta and ko.</li></ul></div>
    <input type="search" className="in mb-2" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search variants" /><div className="rows">{(f ? all : lex).slice(0, 120).map((l) => <div key={l.id} className="grid grid-cols-3 gap-2 px-4 py-2"><b><Sr0 s={word(l.id)} /></b><span className="m">{l.hr}</span><small className="m">{l.en.split(/[;,(]/)[0]}</small></div>)}</div><p className="m mt-2 text-[.95rem]">Plus {ek} words that differ only by e, je and ije. Search finds them too.</p><Btn go wide className="mt-3" sr="Vežbaj" en="Drill variants" onClick={() => go('#/vezbe/variants')} /></div>
}
const sameByE = (a: string, b: string) => b.split(/[\/,]/)[0].trim().replace(/ije|je/g, 'e').replace(/lj?e/g, 'le') === a.replace(/je/g, 'e').replace(/lj?e/g, 'le')
function Cyr() {
  const [i, setI] = useState(0); const D = useAsync(async () => (await Promise.all([9, 10].map(lesson))).flatMap((l) => l.steps.filter((s) => s.k === 'dia')), [])
  void i; void setI
  return <div><Head sr="Ćirilica" en="Cyrillic" /><p>One letter, one sound, both ways. You already know every sound.</p><Dia kind="cyr" a={['a b v g d đ e ž z i j k l lj m', 'n nj o p r s t ć u f h c č dž š']} />{(D ?? []).filter((x) => x.k === 'dia' && x.kind !== 'cyr').map((x, k) => x.k === 'dia' && <Dia key={k} kind={x.kind} a={x.a} />)}<Btn go wide sr="Vežbaj" en="Drill Cyrillic" onClick={() => go('#/vezbe/cyr')} /></div>
}
