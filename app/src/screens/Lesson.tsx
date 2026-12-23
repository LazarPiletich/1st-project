import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { corpusUpTo, index, lesson as load, lx, text as loadText } from '../data'
import { gen, make, type Drill, type Kind } from '../engine/drills'
import { word } from '../engine/morph'
import { workAll } from '../engine/explain'
import { addWord, db, heat, useSettings } from '../store'
import { Btn, go, Head, Icon, Meter, Sec, T, toast, useAsync } from '../ui/bits'
import { Dia } from '../ui/Dia'
import { DrillRun, itemDrill, type Outcome } from '../ui/DrillView'
import { Pair, RichText, S } from '../ui/S'
import { SpeakTask, WriteTask } from '../ui/Tasks'
import { openLemma } from '../ui/WordPanel'
import type { Lesson as L, Step } from '../types'
import { TextBody } from './Reader'

export const PARTS = [['ideja', 'Ideja', 'The idea', 2], ['tekst', 'Priča', 'The story', 3], ['vezba', 'Vežba', 'Coached practice', 5], ['ti', 'Tvoj red', 'Your turn', 3], ['provera', 'Provera', 'Check', 2]] as const
export const partsDone = (step = 0) => PARTS.map((_, i) => !!(step & (1 << i)))
const markPart = async (n: number, i: number) => { const s = (await db.lessons.get(n)) ?? { n, step: 0 }; const step = s.step | (1 << i); await db.lessons.put({ ...s, step, done: s.done ?? (step === 31 ? Date.now() : undefined) }) }
const learnWords = async (l: L) => { for (const w of l.words) { const x = l.items.find((i) => i.sr.k.some((k) => k[1] === w)); await addWord(w, { prio: 2, sent: x?.sr, en: x?.en }) } }

export function LessonPage({ n, part }: { n: number; part?: string }) {
  const l = useAsync(async () => { const x = await load(n); await corpusUpTo(x.level); return x }, [n]), st = useLiveQuery(() => db.lessons.get(n), [n])
  if (!l) return <div className="card h-60 animate-pulse" />
  const i = PARTS.findIndex((p) => p[0] === part)
  if (part === 'znam') return <TestOut l={l} />
  if (i >= 0) return <PartView key={`${part}${n}`} l={l} i={i} />
  const d = partsDone(st?.step), nx = d.indexOf(false)
  return <div>
    <p className="m mb-1"><span className="tag">{l.level}</span> <T sr={`Lekcija ${n}`} en={`Lesson ${n}`} /></p>
    <Head sr={l.sr.s} en={l.en} />
    <p className="-mt-2 mb-4 text-[1.1rem]">{l.can}</p>
    <Btn go wide sr={nx < 0 ? 'Ponovi vežbu' : nx === 0 ? 'Počni' : 'Nastavi'} en={nx < 0 ? 'Practise again' : nx === 0 ? 'Start' : 'Continue'} onClick={() => go(`#/lekcija/${n}/${PARTS[nx < 0 ? 2 : nx][0]}`)} />
    <div className="rows mt-4">{PARTS.map(([id, sr, en, min], k) => <a key={id} href={`#/lekcija/${n}/${id}`} className="row"><span className={`grid size-8 place-items-center rounded-full ${d[k] ? 'bg-navy text-on' : 'bg-sunk text-mute'}`}>{d[k] ? <Icon n="check" s={18} /> : k + 1}</span><span className="flex-1"><T sr={sr} en={en} /></span><small className="m">{min} min</small></a>)}</div>
    {!st?.done && <Btn plain wide className="mt-2" sr="Već znam ovo" en="I know this: test me out" onClick={() => go(`#/lekcija/${n}/znam`)} />}
    <Sec sr="Nove reči" en="New words"><div className="flex flex-wrap gap-2">{l.words.map((w) => <button key={w} className="chip" onClick={() => openLemma(w)}><b lang="sr">{word(w)}</b><span className="m">{lx.get(w)?.en.split(/[;,(]/)[0]}</span></button>)}</div></Sec>
    <Sec sr="Domaći" en="Homework"><div className="rows">
      <a className="row" href={`#/lekcija/${n}/domaci`} onClick={(e) => { e.preventDefault(); go(`#/domaci/${n}`) }}><Icon n="pen" /><span className="flex-1">{l.items.length} sentences to translate, one text, one recording</span><Icon n="next" s={18} /></a></div></Sec>
    <Sec sr="Uradi ovo uživo" en="Do this in real life"><p className="card">{l.life}</p></Sec>
    <div className="mt-6 flex justify-between">{n > 1 ? <a className="btn plain" href={`#/lekcija/${n - 1}`}><Icon n="back" s={18} />{n - 1}</a> : <i />}{n < 100 && <a className="btn plain" href={`#/lekcija/${n + 1}`}>{n + 1}<Icon n="next" s={18} /></a>}</div>
  </div>
}

function PartView({ l, i }: { l: L; i: number }) {
  const [id, sr] = PARTS[i]
  const end = async () => { await markPart(l.n, i); if (i === 1) await learnWords(l); scrollTo(0, 0); go(i < 4 ? `#/lekcija/${l.n}/${PARTS[i + 1][0]}` : `#/lekcija/${l.n}`) }
  return <div><div className="mb-4 flex items-center justify-between gap-2"><a href={`#/lekcija/${l.n}`} className="m flex min-h-11 items-center gap-1"><Icon n="back" s={18} />{l.n}. {l.en}</a><small className="m shrink-0"><T sr={sr} en="" /></small></div>
    {id === 'ideja' && <Learn l={l} end={end} />}{id === 'tekst' && <Story l={l} end={end} />}{id === 'vezba' && <Practice l={l} end={end} />}
    {id === 'ti' && <Turn l={l} end={end} />}{id === 'provera' && <Check l={l} end={end} />}
  </div>
}

/** One card at a time: picture, idea, examples. */
function Learn({ l, end }: { l: L; end: () => void }) {
  const pages = useMemo(() => { const p: Step[][] = []; for (const s of l.steps) { const c = p.at(-1); if (!c || (s.k === 'card' && c.some((x) => x.k !== 'dia')) || (s.k === 'dia' && c.some((x) => x.k !== 'dia'))) p.push([s]); else c.push(s) } return p }, [l])
  const [i, setI] = useState(0)
  return <div><Meter v={(i + 1) / pages.length} /><div className="mt-4 space-y-3">{pages[i].map((s, k) => s.k === 'dia' ? <Dia key={k} kind={s.kind} a={s.a} /> : s.k === 'card' ? <div key={k}><h2 className="mb-1">{s.h}</h2><p className="text-[1.08rem]"><RichText b={s.b} /></p></div> : <div key={k} className="card !py-1"><Pair sr={s.sr} en={s.en} /></div>)}</div>
    <div className="mt-6 flex gap-2">{i > 0 && <Btn sr="Nazad" en="Back" onClick={() => { setI(i - 1); scrollTo(0, 0) }} />}<Btn go wide sr="Dalje" en="Next" onClick={() => { if (i + 1 < pages.length) { setI(i + 1); scrollTo(0, 0) } else end() }} /></div></div>
}
function Story({ l, end }: { l: L; end: () => void }) {
  const t = useAsync(async () => { const id = index.texts.find((x) => x.lesson === l.n)!.id; return loadText(id) }, [l.n])
  if (!t) return null
  return <div><TextBody t={t} /><Btn go wide className="mt-5" sr="Na vežbu" en="On to practice" onClick={end} /></div>
}

const MIX: Kind[][] = [['swap', 'choice', 'aspect', 'script', 'words'], ['hunt', 'choice', 'listen', 'words'], ['build', 'choice', 'script'], ['fill', 'words', 'choice', 'swap'], ['listen', 'script', 'choice'], ['type', 'words', 'choice', 'script']]
export function lessonDrill(l: L, i: number, used: Set<string>): Drill | undefined {
  const gens = l.gen.filter((g) => g !== 'pairs' || l.pairs), g = gens[i % gens.length]
  for (let k = 0; k < 14; k++) {
    let d: Drill | undefined
    const own = l.items[Math.floor(Math.random() * l.items.length)]
    if (k % 2 === 1 || i === 5) { const want = i === 2 ? 'build' : i === 4 ? 'listen' : 'type'; if (own.sr.k.length < 15) d = i === 2 || i === 4 ? make(want as Kind, { sr: own.sr, en: own.en, alt: own.alt }, 0, g === 'pairs' ? `pairs:${l.id}` : g) : itemDrill(own, g === 'pairs' ? `pairs:${l.id}` : g, workAll(own.sr, lx)) }
    else d = gen(g, k < 8 ? MIX[i % 6] : undefined, l) ?? gen(gens[(i + 1) % gens.length], MIX[i % 6], l)
    if (d && !used.has(d.id) && !used.has(d.ans)) { used.add(d.id); used.add(d.ans); return d }
  }
}
function Practice({ l, end }: { l: L; end: () => void }) {
  const used = useMemo(() => new Set<string>(), [l]), [r, setR] = useState<Outcome[]>()
  if (r) return <Result r={r} again={() => location.reload()} next={end} />
  return <DrillRun n={6} ctx={`lesson-${l.n}`} lesson={l.n} make={(i) => lessonDrill(l, i, used)} onEnd={setR} />
}
export function Result({ r, next, nextLabel = ['Dalje', 'Next'] }: { r: Outcome[]; again?: () => void; next: () => void; nextLabel?: [string, string] }) {
  const ok = r.filter((x) => x.ok).length, miss = r.filter((x) => !x.ok)
  return <div className="text-center"><p className="head text-[4rem]">{ok} / {r.length}</p><p className="m mb-4">{miss.length ? 'What slipped comes back in your reviews.' : 'Clean run.'}</p>
    {miss.length > 0 && <div className="rows mb-4 text-left">{miss.slice(0, 6).map((x, i) => <div key={i} className="px-4 py-2">{x.d.sr ? <S sr={x.d.sr} en={x.d.en} /> : <b>{x.d.big} → {x.d.ans}</b>}<p className="m text-[.95rem]">{x.d.en}</p></div>)}</div>}
    <Btn go wide sr={nextLabel[0]} en={nextLabel[1]} onClick={next} /></div>
}
function Turn({ l, end }: { l: L; end: () => void }) {
  return <div className="space-y-4"><WriteTask id={`l${l.n}`} prompt={l.write} level={l.level} /><SpeakTask id={`l${l.n}`} prompt={l.speak.p} model={l.speak.sr} en={l.speak.en} level={l.level} /><Btn go wide sr="Dalje" en="Next" onClick={end} /></div>
}
function Check({ l, end }: { l: L; end: () => void }) {
  const its = useMemo(() => [...l.items].sort(() => Math.random() - 0.5).slice(0, 5), [l]), [r, setR] = useState<Outcome[]>()
  if (r) return <Result r={r} next={async () => { await db.lessons.update(l.n, { score: r.filter((x) => x.ok).length / r.length }); await end(); toast('Lesson done. Its words are in your queue.') }} nextLabel={['Završi lekciju', 'Finish lesson']} />
  return <DrillRun n={5} again={false} ctx={`check-${l.n}`} lesson={l.n} make={(i) => itemDrill(its[i], l.gen[0] === 'pairs' ? `pairs:${l.id}` : l.gen[i % l.gen.length] === 'pairs' ? `pairs:${l.id}` : l.gen[i % l.gen.length], workAll(its[i].sr, lx))} onEnd={setR} />
}
function TestOut({ l }: { l: L }) {
  const its = useMemo(() => [...l.items].filter((x) => x.d >= 2).sort(() => Math.random() - 0.5).slice(0, 6), [l]), [r, setR] = useState<Outcome[]>()
  const pass = r && r.filter((x) => x.ok).length >= 5
  useEffect(() => { if (pass) void (async () => { await db.lessons.put({ n: l.n, step: 31, done: Date.now(), skipped: true, score: r!.filter((x) => x.ok).length / 6 }); await learnWords(l) })() }, [pass]) // eslint-disable-line
  if (r) return <div>{pass ? <h2 className="mb-2">You know it. Lesson {l.n} is ticked off.</h2> : <h2 className="mb-2">Not quite. Do the lesson, it is short.</h2>}<Result r={r} next={() => go(pass && l.n < 100 ? `#/lekcija/${l.n + 1}` : `#/lekcija/${l.n}`)} nextLabel={pass ? ['Sledeća lekcija', 'Next lesson'] : ['Na lekciju', 'To the lesson']} /></div>
  return <div><p className="m mb-3">Six sentences. Five right and you skip the lesson. Wrong answers are shown at the end.</p><DrillRun quiet n={its.length} ctx={`out-${l.n}`} lesson={l.n} make={(i) => itemDrill(its[i], l.gen.find((g) => g !== 'pairs') ?? `pairs:${l.id}`, workAll(its[i].sr, lx))} onEnd={setR} /></div>
}

export function Homework({ n }: { n: number }) {
  const l = useAsync(async () => { const x = await load(n); await corpusUpTo(x.level); return x }, [n]), [run, setRun] = useState(false), [r, setR] = useState<Outcome[]>()
  if (!l) return null
  if (r) return <Result r={r} next={() => { setR(undefined); setRun(false) }} nextLabel={['Na domaći', 'Back to homework']} />
  if (run) return <DrillRun n={l.items.length} ctx={`hw-${n}`} lesson={n} make={(i) => itemDrill(l.items[i], l.gen.filter((g) => g !== 'pairs')[i % Math.max(1, l.gen.filter((g) => g !== 'pairs').length)] ?? `pairs:${l.id}`, workAll(l.items[i].sr, lx))} onEnd={setR} />
  return <div className="space-y-4"><Head sr="Domaći" en={`Homework, lesson ${n}`} /><div className="card"><h3><T sr="Prevedi" en="Translate" /></h3><p className="my-2">{l.items.length} sentences from this lesson, with working after each one.</p><Btn go wide sr="Počni" en="Start" onClick={() => setRun(true)} /></div><WriteTask id={`l${n}`} prompt={l.write} level={l.level} /><SpeakTask id={`l${n}`} prompt={l.speak.p} model={l.speak.sr} en={l.speak.en} level={l.level} /><a className="btn wide" href={`#/lekcija/${n}`}><T sr="Na lekciju" en="To the lesson" /></a></div>
}
/** The whole course, all 100 lessons, all open. */
export function Course() {
  const ls = useLiveQuery(() => db.lessons.toArray(), []) ?? [], by = new Map(ls.map((x) => [x.n, x])), pts = useLiveQuery(() => db.points.toArray(), []) ?? []
  const [lv, setLv] = useState<string>(''); const s = useSettings(); void s; void pts; void heat
  const cur = lv || index.lessons.find((l) => !by.get(l.n)?.done)?.level || 'A0'
  return <div><Head sr="Kurs" en="Course" /><div className="mb-3 flex flex-wrap gap-2">{['A0', 'A1', 'A2', 'B1', 'B2', 'C1'].map((x) => <button key={x} className="chip" aria-pressed={x === cur} onClick={() => setLv(x)}>{x}</button>)}</div>
    <div className="rows">{index.lessons.filter((l) => l.level === cur).map((l) => <a key={l.n} href={`#/lekcija/${l.n}`} className="row"><span className={`grid size-8 shrink-0 place-items-center rounded-full text-[.9rem] ${by.get(l.n)?.done ? 'bg-navy text-on' : 'bg-sunk text-mute'}`}>{by.get(l.n)?.done ? <Icon n="check" s={17} /> : l.n}</span><span className="min-w-0 flex-1 leading-tight">{l.en}<small className="m block" lang="sr">{l.sr}</small></span><small className="m shrink-0">{l.n % 2 ? 'uto' : 'čet'}, {Math.ceil(l.n / 2)}</small></a>)}</div>
    <p className="m mt-3 text-[.95rem]">Everything is open. Go wherever you like, the course remembers where you were.</p></div>
}
