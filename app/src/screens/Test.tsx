import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { corpusUpTo, index, lesson as load, level as loadLevel, lx } from '../data'
import { gen, shuffle, SPECS, type Drill } from '../engine/drills'
import { workAll } from '../engine/explain'
import { db, dueNow, EXAMS, seed, weakPoints, type TestRow } from '../store'
import { gradingText, pointName, scoreIn } from '../grade'
import { Btn, copy, go, Head, Sec, T, toast, useAsync } from '../ui/bits'
import { DrillRun, itemDrill, type Outcome } from '../ui/DrillView'
import { S } from '../ui/S'
import { Feedback, SpeakTask, WriteTask } from '../ui/Tasks'
import type { Lesson, Level } from '../types'

const pt = (l: Lesson, i: number) => { const g = l.gen.filter((x) => x !== 'pairs'); return g.length ? g[i % g.length] : `pairs:${l.id}` }
const fromLesson = (l: Lesson, i: number): Drill => { const it = shuffle(l.items).sort((a, b) => b.d - a.d)[Math.floor(Math.random() * Math.min(12, l.items.length))]; return itemDrill(it, pt(l, i), workAll(it.sr, lx)) }
const uniq = (n: number, f: (i: number) => Drill | undefined) => { const o: Drill[] = [], s = new Set<string>(); for (let k = 0; o.length < n && k < n * 12; k++) { const d = f(o.length); if (d && !s.has(d.ans + d.big)) { s.add(d.ans + d.big); o.push(d) } } return o }

/** 60% this week, 40% older with the weak spots first. Mostly production. */
async function weekTest(w: number): Promise<Drill[]> {
  const A = await load(2 * w - 1), B = await load(2 * w); await corpusUpTo(B.level)
  const older = w > 1 ? await Promise.all(shuffle(index.lessons.slice(0, 2 * w - 2)).slice(0, 6).map((l) => load(l.n))) : [], weak = (await weakPoints(6)).map((p) => p.id).filter((p) => SPECS[p])
  const now = uniq(older.length ? 12 : 20, (i) => { const l = i % 2 ? B : A; return i % 4 === 3 ? gen(l.gen[i % l.gen.length], undefined, l) : fromLesson(l, i) })
  const old = older.length ? uniq(8, (i) => (i < weak.length && i < 5 ? gen(weak[i], ['type', 'fill', 'build', 'swap', 'aspect', 'choice', 'words']) : fromLesson(older[i % older.length], i))) : []
  return shuffle([...now, ...old])
}
async function levelExam(lv: Level): Promise<Drill[]> { await corpusUpTo(lv); const { lessons } = await loadLevel(lv); return shuffle(uniq(30, (i) => { const l = lessons[i % lessons.length]; return i % 5 === 4 ? gen(l.gen[0], undefined, l) : fromLesson(l, i) })) }
async function finalExam(): Promise<Drill[]> {
  await corpusUpTo('C1'); const pts = ['gen-sg', 'gen-prep', 'gen-qty', 'gen-pl-a', 'gen-pl-ins', 'dat', 'dat-verbs', 'acc-sg', 'acc-an', 'motion', 'voc', 'ins-means', 'ins-sa', 'ins-pos', 'loc', 'about', 'motion-loc', 'num-mix', 'num-paucal', 'num-5', 'aspect', 'aspect-past', 'aspect-future', 'when-clauses', 'imperative-neg', 'clitic', 'clitic-stack', 'clitic-je', 'past-me', 'koji', 'koji-gd', 'koji-il', 'conditional', 'if', 'passive', 'vadv', 'svoj', 'pron-short', 'compare', 'reported']
  return shuffle(uniq(50, (i) => gen(pts[i % pts.length], i % 3 ? ['type', 'fill', 'build'] : undefined)))
}
const weakTest = async () => { await corpusUpTo('C1'); const w = (await weakPoints(10)).map((p) => p.id).filter((p) => SPECS[p]); const p = w.length ? w : ['case-all', 'aspect', 'clitic-stack']; return uniq(30, (i) => gen(p[i % p.length])) }

export function TestPage({ id }: { id: string }) {
  const kind = id === 'final' ? 'final' : id === 'weak-51' ? 'weak' : id.startsWith('exam-') ? 'exam' : 'week', w = +id.replace('week-', '')
  const lv = (kind === 'exam' ? id.slice(5) : kind === 'week' ? index.lessons[2 * w - 1].level : 'C1') as Level
  const last = useLiveQuery(() => db.tests.where('key').equals(id).toArray(), [id]), [on, setOn] = useState(false), [row, setRow] = useState<TestRow>()
  const title = kind === 'final' ? ['Završni ispit', 'Final exam'] : kind === 'weak' ? ['Slaba mesta', 'Weak spots week'] : kind === 'exam' ? [`Ispit ${lv}`, `Level exam ${lv}`] : ['Nedeljni test', `Sunday test, week ${w}`]
  if (row) return <Report row={row} lv={lv} kind={kind} />
  if (on) return <Run id={id} kind={kind} w={w} lv={lv} end={setRow} />
  const n = kind === 'final' ? 50 : kind === 'week' ? 20 : 30
  return <div><Head sr={title[0]} en={title[1]} /><div className="card space-y-3"><p>{n} questions. {kind === 'week' ? 'Twelve from this week, the rest from before, your weak spots first.' : kind === 'final' ? 'All cases, aspect, clitics. Sixty minutes on the clock, then a five minute recording.' : kind === 'weak' ? 'Only what still slips.' : `Everything from ${lv}, then one text and one recording.`}</p><p className="m">No feedback until the end. Then every answer with its working.</p><Btn go wide sr="Počni" en="Start" onClick={() => setOn(true)} /></div>
    {!!last?.length && <Sec sr="Ranije" en="Earlier"><div className="rows">{[...last].reverse().map((t) => <button key={t.id} className="row" onClick={() => setRow(t)}><b className="head w-16 text-2xl">{Math.round(t.score * 100)}%</b><span className="flex-1">{new Date(t.ts).toLocaleDateString('en-GB')}</span><span className="m">{t.right} / {t.total}</span></button>)}</div></Sec>}
    <a className="btn plain wide mt-3" href="#/"><T sr="Ne danas" en="Not today" /></a></div>
}
function Run({ id, kind, w, lv, end }: { id: string; kind: string; w: number; lv: Level; end: (r: TestRow) => void }) {
  const qs = useAsync(() => (kind === 'week' ? weekTest(w) : kind === 'exam' ? levelExam(lv) : kind === 'final' ? finalExam() : weakTest()), [id]), t0 = useRef(Date.now()), [left, setLeft] = useState(3600)
  useEffect(() => { if (kind !== 'final') return; const t = setInterval(() => setLeft(Math.max(0, 3600 - Math.round((Date.now() - t0.current) / 1000))), 1000); return () => clearInterval(t) }, [kind])
  if (!qs) return <div className="card h-60 animate-pulse" />
  const done = async (r: Outcome[]) => {
    const points: TestRow['points'] = {}; for (const x of r) { const p = (points[x.d.point] ??= [0, 0]); p[1]++; if (x.ok) p[0]++ }
    const right = r.filter((x) => x.ok).length
    const row: TestRow = { key: id, ts: Date.now(), ms: Date.now() - t0.current, right, total: r.length, score: right / r.length, points, items: r.map((x) => ({ q: x.d.kind === 'listen' ? `(heard) ${x.d.en}` : x.d.kind === 'type' ? x.d.en! : `${x.d.ask}: ${x.d.big ?? x.d.sr?.s ?? ''}`, want: x.d.ans, got: x.got, ok: x.ok, point: x.d.point })) }
    row.id = await db.tests.add(row)
    for (const [p, [a, b]] of Object.entries(points)) if (a / b < 0.8) await dueNow(p)
    end(row); scrollTo(0, 0)
  }
  return <div>{kind === 'final' && <p className={`mb-2 text-right font-bold tabular-nums ${left < 300 ? 'text-ochre' : 'text-mute'}`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>}<DrillRun quiet n={qs.length} ctx={id} make={(i) => qs[i]} onEnd={done} /></div>
}
function Report({ row, lv, kind }: { row: TestRow; lv: Level; kind: string }) {
  const r = useLiveQuery(() => db.tests.get(row.id!), [row.id]) ?? row
  const pts = Object.entries(r.points).map(([p, [a, b]]) => ({ p, a, b })).sort((x, y) => x.a / x.b - y.a / y.b), low = pts.filter((x) => x.a / x.b < 0.8)
  const asText = () => r.items.map((x, i) => `${i + 1}. ${x.q}\nMine: ${x.got || '(blank)'}\nExpected: ${x.want}\nThe app said: ${x.ok ? 'right' : 'wrong'}`).join('\n\n')
  return <div><Head sr="Rezultat" en="Result" /><div className="card text-center"><p className="head text-[4.500rem]">{Math.round(r.score * 100)}%</p><p>{r.right} of {r.total}. {r.score >= 0.8 ? 'Solid. Keep going.' : 'Below 80%. The gaps are in next week\'s review.'}</p></div>
    {low.length > 0 && <Sec sr="Vraća se" en="Coming back next week"><div className="rows">{low.map((x) => <a key={x.p} className="row" href={x.p.startsWith('pairs') ? '#/vezbe' : `#/vezbe/${x.p}`}><span className="flex-1">{pointName(x.p)}</span><span className="m">{x.a} / {x.b}</span></a>)}</div></Sec>}
    <Sec sr="Ključ" en="Answer key"><div className="rows">{r.items.map((x, i) => <div key={i} className="px-4 py-2.5"><p className="m text-[.95rem]">{x.q}</p><p className={x.ok ? '' : 'text-ochre line-through decoration-1'}>{x.got || '(blank)'}</p>{!x.ok && <p className="font-bold" lang="sr">{x.want}</p>}</div>)}</div></Sec>
    <div className="mt-4 space-y-3"><Btn wide sr="Kopiraj za ocenu" en="Copy for grading" onClick={() => copy(gradingText({ task: 'A test. Check every answer the app marked wrong: is it in fact acceptable standard Serbian?', answer: asText(), level: lv }))} /><details className="card"><summary className="font-bold">Paste the AI feedback</summary><Feedback value={r.fb} score={r.fb ? scoreIn(r.fb) : undefined} save={(f) => { void db.tests.update(r.id!, { fb: f }); toast('Saved with this test.') }} /></details></div>
    {(kind === 'exam' || kind === 'final') && <Sec sr="Pisanje i govor" en="Writing and speaking"><div className="space-y-4"><WriteTask id={r.key} level={lv} prompt={kind === 'final' ? 'Write a page: a year ago I could not do this in Serbian. What changed, what was hard, what comes next?' : EXAM_WRITE[lv]} /><SpeakTask id={r.key} level={lv} keepAll prompt={kind === 'final' ? 'Talk for five minutes without notes. Start with who you are, then tell one story from your childhood, then argue for something you believe.' : EXAM_SPEAK[lv]} /></div></Sec>}
    <a className="btn go wide mt-5" href="#/"><T sr="Na početak" en="Back to today" /></a></div>
}
const EXAM_WRITE: Record<Level, string> = { A0: 'Introduce yourself in five sentences: your name, where you are from, what you have, what you don\'t have.', A1: 'Describe yesterday from morning to night in ten sentences.', A2: 'Write to a friend: what you did last month, what you will do next month, and invite them somewhere.', B1: 'Tell the story of a person who changed your mind. Use koji, kad and da.', B2: 'Write a formal letter: you want to rent a flat, and you have three questions.', C1: 'Argue for or against: small villages should be saved at any price. One page.' }
const EXAM_SPEAK: Record<Level, string> = { A0: 'Say who you are and tell the time.', A1: 'Talk for one minute about your family.', A2: 'Talk for two minutes: a trip you took and a trip you will take.', B1: 'Talk for two minutes: what would you do if you lived in Belgrade?', B2: 'Talk for three minutes: explain your job to someone who has never heard of it.', C1: 'Talk for four minutes: present an idea and answer the strongest objection.' }

/** Placement: production only, from the bottom of the course to B1. */
const DIAG = [3, 6, 8, 11, 14, 15, 16, 18, 19, 20, 21, 22, 23, 24, 25, 26, 29, 30, 31, 32, 34, 35, 37, 40, 41, 43, 45, 48, 51, 52, 54, 58, 61, 63, 65]
export function Diagnostic() {
  const [st, setSt] = useState<'intro' | 'run'>('intro'), [r, setR] = useState<{ n: number; o: Outcome }[]>(), idx = useRef(0), out = useRef<{ n: number; o: Outcome }[]>([])
  const qs = useAsync(async () => { await corpusUpTo('B1'); return Promise.all(DIAG.map(async (n) => { const l = await load(n); const c = l.items.filter((x) => x.d === 2 || x.d === 3); const it = c[Math.floor(Math.random() * c.length)] ?? l.items[0]; return { n, d: itemDrill(it, pt(l, 0), []) } })) }, [])
  const finish = async (o: Outcome[]) => { const x = o.map((y, i) => ({ n: DIAG[i], o: y })); out.current = x; for (const y of x) await seed(y.o.d.point, y.o.ok ? 1 : 0); setR(x); scrollTo(0, 0) }
  const first = useMemo(() => { if (!r) return 1; for (let i = 0; i < r.length; i++) { const win = r.slice(i, i + 4); if (!r[i].o.ok && win.filter((x) => !x.o.ok).length >= 2) return r[i].n } return r.at(-1)!.n + 1 }, [r])
  void idx
  if (r) return <div><Head sr="Gde stojiš" en="Where you stand" /><div className="card"><p className="head text-[2.200rem]">Start at lesson {first}</p><p>{index.lessons[first - 1].en}. You got {r.filter((x) => x.o.ok).length} of {r.length}.</p><Btn go wide className="mt-3" sr={`Počni od lekcije ${first}`} en={`Start at ${first}`} onClick={async () => { for (let n = 1; n < first; n++) { const s = await db.lessons.get(n); if (!s?.done) await db.lessons.put({ n, step: 31, done: Date.now(), skipped: true }) } go(`#/lekcija/${first}`) }} /><p className="m mt-2 text-[.95rem]">Earlier lessons get ticked as known. They stay open, and what you missed below still comes back in review.</p></div>
    <Sec sr="Tvoja mapa" en="Your map"><div className="rows">{r.map((x, i) => <div key={i} className="px-4 py-2.5"><div className="flex items-center justify-between gap-2"><b>{index.lessons[x.n - 1].en}</b><span className={`tag ${x.o.ok ? '' : 'o'}`}>{x.o.ok ? 'solid' : 'shaky'}</span></div>{!x.o.ok && <><p className="m line-through decoration-1">{x.o.got || '(skipped)'}</p><S sr={x.o.d.sr!} en={x.o.d.en} /><p className="m">{x.o.d.en}</p></>}</div>)}</div></Sec><a className="btn wide mt-4" href="#/"><T sr="Od početka" en="Start from lesson 1 anyway" /></a></div>
  if (st === 'run' && qs) return <DrillRun quiet n={qs.length} stop="That's my limit. Show my map" ctx="placement" make={(i) => qs[i].d} onEnd={finish} />
  return <div><Head sr="Gde stojiš?" en="Find your starting point" /><div className="card space-y-3"><p>{DIAG.length} sentences to say in Serbian, about twenty minutes. Cases, aspect, little words, numbers. They get harder.</p><p className="m">Type without č and š if you like. Press Show me when you don't know: a blank is useful too.</p><Btn go wide sr="Počni" en="Start" disabled={!qs} onClick={() => setSt('run')} /></div><a className="btn plain wide mt-2" href="#/lekcija/1"><T sr="Preskoči, od lekcije 1" en="Skip, start at lesson 1" /></a></div>
}
void EXAMS
