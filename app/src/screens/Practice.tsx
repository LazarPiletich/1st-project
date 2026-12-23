import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { corpusUpTo, index, lesson, lx, lxFull } from '../data'
import { any, CASE_POINTS, examples, gen, shuffle, SPECS, type Drill, type Kind } from '../engine/drills'
import { CASE, CASES } from '../engine/explain'
import { word, type Case } from '../engine/morph'
import { pack } from '../engine/analyse'
import { check } from '../engine/check'
import { num, numClass } from '../engine/numbers'
import { db, duePoints, heat, mastery, weakPoints } from '../store'
import { hush, say, voice } from '../audio'
import { Btn, go, Head, Icon, Sec, T, useAsync } from '../ui/bits'
import { DrillRun, type Outcome } from '../ui/DrillView'
import { S, Say, Sr0 } from '../ui/S'
import { Result } from './Lesson'
import type { Level, Sr } from '../types'

const reached = async (): Promise<Level> => { const d = (await db.lessons.toArray()).filter((x) => x.done || x.step).map((x) => x.n); return index.lessons[Math.min(99, Math.max(12, ...d, 1))].level }
const KINDS: [Kind, string, string, string][] = [['swap', 'Zameni završetak', 'Ending swap', 'One right form, six wrong'], ['hunt', 'Lov na padeže', 'Case hunt', 'Tap every word in one case'], ['aspect', 'Linija ili tačka', 'Aspect choice', 'Process or result'], ['build', 'Složi rečenicu', 'Build the sentence', 'Clitics in the right place'], ['listen', 'Slušaj i piši', 'Listen and write', 'By ear only'], ['type', 'Prevedi', 'English to Serbian', 'The one that teaches most'], ['fill', 'Dopuni', 'Write the form', 'From the dictionary form'], ['words', 'Brojevi i oblici', 'Numbers and forms', 'Numbers, clock, plurals']]
export function Practice() {
  const pts = useLiveQuery(() => db.points.toArray(), []) ?? [], by = new Map(pts.map((p) => [p.id, p])), weak = useLiveQuery(() => weakPoints(5), []) ?? [], [q, setQ] = useState('')
  const f = q.toLowerCase(), list = Object.entries(SPECS).filter(([, s]) => !f || s.en.toLowerCase().includes(f) || s.sr.toLowerCase().includes(f))
  return <div><Head sr="Vežbe" en="Drills" />
    <Btn go wide sr="Mešana vežba" en="Mixed, weak spots first" onClick={() => go('#/vezbe/mix')} />
    {weak.length > 0 && <Sec sr="Slaba mesta" en="Weak spots"><div className="rows">{weak.filter((p) => SPECS[p.id]).map((p) => <a key={p.id} className="row" href={`#/vezbe/${p.id}`}><span className="flex-1">{SPECS[p.id].en}</span><span className="m tabular-nums">{Math.round(mastery(p) * 100)}%</span></a>)}</div></Sec>}
    <Sec sr="Po padežu" en="By case"><div className="grid grid-cols-2 gap-2">{CASES.map((c) => <a key={c} href={`#/vezbe/case-${c}`} className={`c${c} card flex min-h-16 items-center gap-3 !p-3`}><b className="head text-3xl" style={{ color: 'var(--c)' }}>{c}</b><span className="min-w-0 leading-tight"><T sr={CASE[c].sr} en="" /><small className="m block">{CASE[c].q}</small></span></a>)}<a href="#/masina" className="card flex min-h-16 items-center gap-3 !p-3 text-navy"><Icon n="table" /><span className="leading-tight"><T sr="Mašina za padeže" en="Case machine" block /></span></a></div></Sec>
    <Sec sr="Po vrsti" en="By activity"><div className="rows">{KINDS.map(([k, a, b, d]) => <a key={k} className="row" href={`#/vezbe/kind-${k}`}><span className="flex-1 leading-tight"><T sr={a} en={b} /><small className="m block">{d}</small></span><Icon n="next" s={18} /></a>)}<a className="row" href="#/vezbe/fix"><span className="flex-1 leading-tight"><T sr="Popravi grešku" en="Fix the error" /><small className="m block">Your own past mistakes</small></span><Icon n="next" s={18} /></a><a className="row" href="#/vezbe/scene"><span className="flex-1 leading-tight"><T sr="Slika u rečenicu" en="Picture to sentence" /><small className="m block">See it, say it</small></span><Icon n="next" s={18} /></a><a className="row" href="#/u-hodu"><span className="flex-1 leading-tight"><T sr="U hodu" en="Hands-free, by ear" /><small className="m block">Walking, driving, washing up</small></span><Icon n="next" s={18} /></a></div></Sec>
    <Sec sr="Sve teme" en="Every topic"><input type="search" className="in mb-2" placeholder="clitics, numbers, koji…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search topics" /><div className="rows">{list.map(([id, s]) => { const h = heat(by.get(id)); return <a key={id} className="row" href={`#/vezbe/${id}`}><span className="flex-1 leading-tight"><T sr={s.sr} en={s.en} /></span>{h !== 'none' && <span className={`tag ${h === 'shaky' ? 'o' : ''}`}>{h}</span>}</a> })}</div></Sec></div>
}

const SCENES: [string, string, string[]][] = [['Mačka je pod stolom.', 'cat-under', ['Mačka je ispod stola.']], ['Mačka je na stolu.', 'cat-on', []], ['Mačka je ispred kuće.', 'cat-front', ['Mačka je pred kućom.']], ['Knjiga je u torbi.', 'book-in', []], ['Čovek ide u kuću.', 'man-to', ['Čovek ide kući.']], ['Čovek je u kući.', 'man-in', []], ['Žena daje čoveku knjigu.', 'give', ['Žena daje knjigu čoveku.']], ['Čovek pije kafu.', 'coffee', []], ['Dve mačke spavaju.', 'cats2', ['Spavaju dve mačke.']], ['Pet mačaka spava.', 'cats5', ['Spava pet mačaka.']], ['Čovek ide autobusom.', 'bus', ['Čovek putuje autobusom.', 'Čovek se vozi autobusom.']], ['Pada kiša.', 'rain', ['Kiša pada.']]]
export function DrillPage({ id }: { id: string }) {
  const [r, setR] = useState<Outcome[]>(), [round, setRound] = useState(0)
  const plan = useAsync(async (): Promise<{ make: (i: number) => Drill | undefined; n: number; title: [string, string] }> => {
    const lv = await reached(); await corpusUpTo(lv)
    if (id === 'mix') { const w = (await weakPoints(5)).map((p) => p.id), d = (await duePoints()).map((p) => p.id); const done = (await db.lessons.toArray()).filter((l) => l.done).map((l) => index.lessons[l.n - 1]); const recent = (await Promise.all(done.slice(-6).map((l) => lesson(l.n)))).flatMap((l) => l.gen); const pool = [...new Set([...w, ...d.slice(0, 8), ...recent])].filter((p) => SPECS[p]); const p = pool.length ? pool : ['acc-sg', 'loc', 'gen-sg', 'past-me', 'pron-short', 'motion-loc']; const o = shuffle(p).sort((a, b) => +w.includes(b) - +w.includes(a)); return { make: (i) => gen(o[i % Math.min(o.length, 8)]), n: 12, title: ['Mešana vežba', 'Mixed drills'] } }
    if (id.startsWith('case-')) { const c = id.slice(5) as Case; return { make: (i) => gen(CASE_POINTS[c][i % CASE_POINTS[c].length]), n: 10, title: [CASE[c].sr, CASE[c].en] } }
    if (id.startsWith('kind-')) { const k = id.slice(5) as Kind; const p = shuffle(Object.keys(SPECS).filter((x) => (k === 'words' ? ['num', 'clock', 'compare', 'gen-pl-a', 'gen-pl-ins', 'gen-pl-i'].includes(x) : (SPECS[x].kinds?.includes(k) || (SPECS[x].pick && !SPECS[x].kinds)) && examples(x).length > 4 && !(k === 'hunt' && !SPECS[x].cas)))); const n = KINDS.find((x) => x[0] === k)!; return { make: (i) => gen(p[i % p.length], [k]), n: 10, title: [n[1], n[2]] } }
    if (id === 'scene') { lxFull(); const o = shuffle(SCENES).slice(0, 8); return { make: (i) => { const [s, g, alt] = o[i]; const sr = pack(s, lx) as unknown as Sr; return { kind: 'type', point: 'picture', d: 2, ask: 'What is happening? Say it in one sentence', en: '', sr, ans: s, alt, work: [], id: s, big: undefined, note: 'pic:' + g } as Drill }, n: 8, title: ['Slika u rečenicu', 'Picture to sentence'] } }
    return { make: () => gen(id), n: 10, title: SPECS[id] ? [SPECS[id].sr, SPECS[id].en] : ['Vežba', 'Practice'] }
  }, [id, round])
  if (id === 'fix') return <Fix />
  if (!plan) return <div className="card h-60 animate-pulse" />
  if (r) return <Result r={r} next={() => { setR(undefined); setRound(round + 1); scrollTo(0, 0) }} nextLabel={['Još jednom', 'Another round']} />
  return <div><div className="mb-3 flex items-center gap-1"><a href="#/vezbe" className="grid size-11 place-items-center" aria-label="All drills"><Icon n="back" /></a><h2><T sr={plan.title[0]} en={plan.title[1]} /></h2></div><DrillRun key={round} n={plan.n} make={plan.make} ctx={`drill-${id}`} onEnd={setR} /></div>
}
/** His own wrong sentences, one at a time. */
function Fix() {
  const rows = useAsync(async () => { const a = await db.answers.orderBy('ts').reverse().filter((x) => !x.ok && /type|build|listen/.test(x.kind) && !!x.given && !!x.want).limit(60).toArray(); lxFull(); return shuffle([...new Map(a.map((x) => [x.want, x])).values()]).slice(0, 8) }, [])
  const [i, setI] = useState(0), [v, setV] = useState<string>(), [res, setRes] = useState<ReturnType<typeof check>>()
  if (!rows) return null
  if (i >= rows.length) return <div className="pt-8 text-center"><p className="head text-3xl">{rows.length ? 'All fixed.' : 'No mistakes to fix yet'}</p><p className="m my-3">{rows.length ? 'New ones will turn up. That is how it works.' : 'Sentences you get wrong in drills and tests land here.'}</p><a className="btn go" href="#/vezbe/mix"><T sr="Mešana vežba" en="Mixed drills" /></a></div>
  const a = rows[i], want = a.kind === 'build' ? a.want!.replace(/ \(.*/, '') : a.kind === 'listen' ? a.want!.replace(/ \(.*/, '') : a.want!, sr = pack(want, lx) as unknown as Sr, val = v ?? a.given!
  return <div><Head sr="Popravi grešku" en="Fix the error" /><p className="m">You wrote this {new Date(a.ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}. What is wrong?</p><p className="my-3 text-[1.300rem]">{a.en}</p><input className="in" lang="sr" value={val} disabled={!!res?.ok} onChange={(e) => { setV(e.target.value); setRes(undefined) }} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="Fix the sentence" />
    {res && <div className={`mt-3 rounded-xl p-4 ${res.ok ? 'bg-wash' : 'bg-ochrewash'}`}>{res.ok ? <><b className="text-navy">Fixed.</b> <S sr={sr} en={a.en} /></> : res.msg}</div>}
    <div className="mt-4 flex gap-2">{res?.ok ? <Btn go wide sr="Dalje" en="Next" onClick={() => { setI(i + 1); setV(undefined); setRes(undefined) }} /> : <><Btn go wide sr="Proveri" en="Check" onClick={() => setRes(check(val, sr, [], lx))} /><Btn plain sr="Ne znam" en="Show" onClick={() => { setV(want); setRes({ ok: true }) }} /></>}</div></div>
}

const NOUNS = ['kuća', 'grad', 'brat', 'sestra', 'selo', 'knjiga', 'prijatelj', 'reka', 'dete', 'noć', 'stan', 'baka', 'more', 'ključ', 'pas', 'žena', 'otac', 'majka', 'kafa', 'pismo']
const ADJS = ['', 'nov', 'star', 'dobar', 'velik', 'mali', 'lep']
/** Pick a noun, an adjective and a number, and watch all seven cases move at once. */
export function CaseMachine() {
  const [n, setN] = useState('kuća'), [a, setA] = useState('star'), [m, setM] = useState(false), [num1, setNum] = useState(1), [own, setOwn] = useState('')
  lxFull(); const l = lx.get(n)!, g = l.g!, anim = l.o?.an !== undefined, N = m ? 'p' : 's'
  const nf = (c: Case) => lx.forms(n).find((x) => x[1].startsWith(`n:${c}${N}`))
  const af = (c: Case) => { if (!a) return ''; if (c === 'A' && g === 'm' && !m) return lx.form(a, anim ? 'a:Gsm1' : 'a:Nsm1'); return lx.form(a, `a:${c}${N}${g}1`) }
  const F: [Case, string, string, string][] = [['N', 'Ovo je', '.', 'This is…'], ['G', 'Nema', '.', 'There is no…'], ['D', 'Prilazim', '.', "I'm walking up to…"], ['A', 'Vidim', '.', 'I see…'], ['V', 'O,', '!', 'O…!'], ['I', 'Ponosim se', '.', "I'm proud of…"], ['L', 'Pričam o', '.', "I'm talking about…"]]
  const pickN = () => { const r = lx.lookup(own.trim()).find((x) => x.t.startsWith('n:')); if (r) { setN(r.l); setOwn('') } else setOwn('?') }
  const c = numClass(num1), nn = c === 's' ? word(n) : c === 'c' ? lx.form(n, g === 'f' ? 'n:Np' : 'n:Gs') : lx.form(n, 'n:Gp')
  return <div><Head sr="Mašina za padeže" en="Case machine" /><div className="flex flex-wrap gap-2">{NOUNS.map((x) => <button key={x} className="chip" aria-pressed={x === n} onClick={() => setN(x)}><Sr0 s={x} /></button>)}</div>
    <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); pickN() }}><input className="in" value={own === '?' ? '' : own} onChange={(e) => setOwn(e.target.value)} placeholder={own === '?' ? 'Not in the dictionary, try another' : 'or any noun'} autoCapitalize="none" autoCorrect="off" aria-label="Any noun" /><button className="btn">OK</button></form>
    <div className="mt-3 flex flex-wrap gap-2">{ADJS.map((x) => <button key={x} className="chip" aria-pressed={x === a} onClick={() => setA(x)}>{x ? <Sr0 s={x} /> : 'no adjective'}</button>)}<button className="chip" aria-pressed={m} onClick={() => setM(!m)}><T sr="množina" en="plural" /></button></div>
    <div className="rows mt-4">{F.map(([cs, pre, end, en]) => { const f = nf(cs); if (!f) return null; const s0 = `${cs === 'N' && m ? 'Ovo su' : pre} ${af(cs) ? af(cs) + ' ' : ''}${f[0]}`, sr = pack(`${s0}{${cs}${N}}${end}`, lx) as unknown as Sr, s = s0 + end; return <div key={cs} className={`c${cs} flex items-center gap-3 px-3 py-2`}><b className="head w-6 text-2xl" style={{ color: 'var(--c)' }}>{cs}</b><div className="flex-1"><S sr={sr} /><small className="m block">{en}</small></div><Say text={s} /></div> })}</div>
    <Sec sr="Uz broj" en="With a number"><div className="card"><p className="text-center text-[1.6rem]"><b className="tabular-nums">{num1}</b> <Sr0 s={nn} /></p><input type="range" min="1" max="30" value={num1} onChange={(e) => setNum(+e.target.value)} className="my-3 w-full accent-[var(--navy)]" aria-label="Number" /><p className="m text-center">{num(num1, g)}: {c === 's' ? 'ends in one, so singular' : c === 'c' ? 'two, three or four, so the counting form' : 'five and up, or 11 to 14, so genitive plural'}</p></div></Sec></div>
}

/** English, a pause to say it, Serbian, Serbian slowly. Works with the phone in a pocket while the screen stays on. */
export function Pocket() {
  const [on, setOn] = useState(false), [cur, setCur] = useState<{ sr: Sr; en: string }>(), [phase, setPhase] = useState(0), alive = useRef(false), [gap, setGap] = useState(4)
  const run = async () => {
    alive.current = true; setOn(true); await corpusUpTo(await reached())
    let lock: { release: () => Promise<void> } | undefined; try { lock = await (navigator as unknown as { wakeLock: { request: (x: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen') } catch { /* fine without */ }
    const w = (await weakPoints(6)).map((p) => p.id).filter((p) => examples(p).length > 5), pts = w.length ? w : ['acc-sg', 'loc', 'past-me', 'gen-prep', 'pron-short', 'dat']
    while (alive.current) { const ex = examples(any(pts)).filter(([s]) => s.sr.k.length < 11); if (!ex.length) continue; const [s] = any(ex); setCur(s); setPhase(0); await english(s.en); if (!alive.current) break; await wait(gap * 1000); setPhase(1); await say(s.sr.s); await wait(900); if (!alive.current) break; await say(s.sr.s, true); await wait(1200) }
    void lock?.release()
  }
  const stop = () => { alive.current = false; hush(); setOn(false) }
  useEffect(() => () => { alive.current = false; hush() }, [])
  return <div><Head sr="U hodu" en="Hands-free" /><p>English first. You say it in Serbian out loud. Then you hear it, once normal and once slow.</p>
    <div className="card my-4 grid min-h-44 place-items-center text-center">{cur ? <div><p className="text-[1.300rem]">{cur.en}</p><div className={`mt-3 ${phase ? '' : 'invisible'}`}><S sr={cur.sr} en={cur.en} /></div></div> : <p className="m">Put in your headphones.</p>}</div>
    <button className={`btn wide ${on ? '' : 'go'}`} onClick={on ? stop : run}><Icon n={on ? 'stop' : 'play'} />{on ? <T sr="Stani" en="Stop" /> : <T sr="Kreni" en="Go" />}</button>
    <label className="mt-4 flex items-center gap-3"><span>Thinking time, {gap} s</span><input type="range" min="2" max="10" value={gap} onChange={(e) => setGap(+e.target.value)} className="flex-1 accent-[var(--navy)]" /></label>
    {!voice() && <p className="mt-3 rounded-xl bg-ochrewash p-3">No Serbian or Croatian voice on this device yet. Settings, Sound explains how to add one.</p>}<p className="m mt-3 text-[.95rem]">Keep the screen on: phones silence websites when it locks.</p></div>
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const english = (t: string) => new Promise<void>((r) => { if (typeof speechSynthesis === 'undefined') { r(); return } const u = new SpeechSynthesisUtterance(t.replace(/\(.*?\)/g, '')); u.lang = 'en-GB'; u.onend = () => r(); u.onerror = () => r(); speechSynthesis.speak(u) })
