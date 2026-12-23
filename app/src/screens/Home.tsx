import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { index } from '../data'
import { db, duePoints, EXAMS, place, queue, set, useSettings, weakPoints, type Place } from '../store'
import { pointName } from '../grade'
import { SPECS } from '../engine/drills'
import { go, Icon, Sec, T } from '../ui/bits'
import { PARTS, partsDone } from './Lesson'
import { Kilim } from './Progress'

const WHERE = (p: Place) => p.kind === 'lesson' ? `#/lekcija/${p.n}` : p.kind === 'test' ? `#/test/week-${p.week}` : p.kind === 'exam' ? `#/test/exam-${EXAMS[p.week]}` : p.kind === 'weak' ? '#/test/weak-51' : p.kind === 'final' ? '#/test/final' : '#/vezbe'
export function Home() {
  const s = useSettings(), [min, setMin] = useState(0)
  const d = useLiveQuery(async () => { const [ls, ts, q, w, dp, n] = await Promise.all([db.lessons.toArray(), db.tests.toArray(), queue(), weakPoints(3), duePoints(), db.answers.count()]); return { p: place(ls, ts), ls, q, w, dp: dp.filter((x) => SPECS[x.id]), n } }, [s.newPerDay])
  if (!d) return <div className="card h-72 animate-pulse" />
  const { p, ls, q, w, dp, n } = d, L = p.n ? index.lessons[p.n - 1] : undefined, st = ls.find((x) => x.n === p.n), parts = partsDone(st?.step), nx = parts.indexOf(false)
  const fresh = n === 0 && ls.length === 0
  const title: [string, string] = L ? [L.sr, L.en] : p.kind === 'test' ? ['Nedeljni test', `Sunday test, week ${p.week}`] : p.kind === 'exam' ? [`Ispit ${EXAMS[p.week]}`, `Level exam ${EXAMS[p.week]}`] : p.kind === 'weak' ? ['Slaba mesta', 'Weak spots week'] : p.kind === 'final' ? ['Završni ispit', 'Final exam'] : ['Gotovo', 'The course is done']
  const daySr = p.kind !== 'lesson' ? ['nedelja', 'Sunday'] : p.n! % 2 ? ['utorak', 'Tuesday'] : ['četvrtak', 'Thursday']
  const now = L ? (st?.step ? `#/lekcija/${p.n}/${PARTS[Math.max(0, nx)][0]}` : `#/lekcija/${p.n}`) : WHERE(p)
  const review = q.length + Math.min(10, dp.length)
  const PLAN: Record<number, [string, string, string][]> = {
    5: [['#/reci/ponavljanje', 'Reči', `Words, ${Math.min(q.length, 20)} due`]],
    15: [['#/reci/ponavljanje', 'Reči', 'Words, 5 min'], ['#/vezbe/mix', 'Mešana vežba', 'Mixed drills on weak spots, 10 min']],
    60: p.kind === 'lesson' ? [['#/reci/ponavljanje', 'Ponavljanje', 'Review, 10 min'], [now, 'Nova lekcija', 'New lesson, 15 min'], ['#/vezbe/mix', 'Vežba', 'Coached drills, 20 min'], p.n! % 2 ? ['#/citanka', 'Čitanje', 'Reading, 10 min'] : ['#/razgovor', 'Razgovor', 'Conversation, 15 min']] : [[now, 'Test', 'Test, 40 min'], ['#/vezbe/mix', 'Popravka', 'Fix what slipped, 20 min']],
  }
  return <div>
    {fresh && <div className="card mb-4"><h2>Welcome home.</h2><p className="mt-1">You already understand Serbian. This course fixes how you build it. Find your level first, or begin at the start.</p><div className="mt-3 grid gap-2 sm:grid-cols-2"><a className="btn go" href="#/dijagnostika"><T sr="Gde stojim?" en="Find my level, 20 min" /></a><a className="btn" href="#/lekcija/1"><T sr="Od početka" en="Start at lesson 1" /></a></div></div>}
    <section className="overflow-hidden rounded-[18px] bg-[var(--bar)] text-white">
      <div className="p-5 pb-4"><p className="text-[.95rem] opacity-85">{s.lang === 'en' ? `Week ${p.week} of 52` : `Nedelja ${p.week} od 52`}{L && `, ${L.level}`}, {s.lang === 'en' ? daySr[1] : daySr[0]}</p>
        <h1 className="mt-1 text-[2.500rem]">{s.lang === 'en' ? title[1] : <span lang="sr"><T sr={title[0]} en="" /></span>}</h1>{s.lang === 'both' && <p className="text-[1.100rem]">{title[1]}</p>}
        <button className="btn mt-4 w-full !border-0 !bg-white !text-[#17408F] text-[1.1rem]" onClick={() => go(now)}><T sr={st?.step ? 'Nastavi' : 'Počni'} en={st?.step ? 'Continue' : 'Start'} /></button>
        {L && st?.step ? <p className="mt-2 text-center text-[.92rem] opacity-85">{PARTS[Math.max(0, nx)][2]}, {PARTS[Math.max(0, nx)][3]} min</p> : null}</div>
      <Kilim compact now={p.n ?? 2 * p.week} />
    </section>
    <div className="mt-4 rows">
      <a className="row" href="#/reci/ponavljanje"><Icon n="cards" /><span className="flex-1"><T sr="Ponavljanje reči" en="Word review" /></span><b className="tabular-nums">{q.length}</b><Icon n="next" s={18} /></a>
      <a className="row" href="#/vezbe/mix"><Icon n="pen" /><span className="flex-1"><T sr="Mešana vežba" en="Mixed drills" /></span>{dp.length > 0 && <b className="tabular-nums">{dp.length}</b>}<Icon n="next" s={18} /></a>
      <a className="row" href="#/u-hodu"><Icon n="play" /><span className="flex-1"><T sr="U hodu" en="Hands-free, by ear" /></span><Icon n="next" s={18} /></a>
    </div>
    <Sec sr="Koliko imaš vremena?" en="How long have you got?"><div className="grid grid-cols-3 gap-2">{[5, 15, 60].map((x) => <button key={x} className="chip justify-center" aria-pressed={min === x} onClick={() => setMin(min === x ? 0 : x)}>{x} min</button>)}</div>
      {min > 0 && <ol className="rows mt-2">{PLAN[min].map(([h, a, b], i) => <li key={i}><a className="row" href={h}><span className="grid size-7 place-items-center rounded-full bg-wash text-[.85rem] font-bold text-navy">{i + 1}</span><span className="flex-1"><T sr={a} en={b} /></span><Icon n="next" s={18} /></a></li>)}</ol>}</Sec>
    {w.length > 0 && <Sec sr="Ovo još klizi" en="Still slipping"><div className="flex flex-wrap gap-2">{w.map((x) => <a key={x.id} className="chip" href={SPECS[x.id] ? `#/vezbe/${x.id}` : '#/vezbe'}>{pointName(x.id)}</a>)}</div></Sec>}
    {L && <Sec sr="Ova nedelja" en="This week"><div className="rows">{[2 * p.week - 1, 2 * p.week].map((k) => { const l = index.lessons[k - 1], z = ls.find((x) => x.n === k); return <a key={k} className="row" href={`#/lekcija/${k}`}><span className={`grid size-7 place-items-center rounded-full text-[.85rem] ${z?.done ? 'bg-navy text-on' : 'bg-sunk'}`}>{z?.done ? <Icon n="check" s={16} /> : k}</span><span className="flex-1 leading-tight">{l.en}</span><small className="m"><T sr={k % 2 ? 'uto' : 'čet'} en="" /></small></a> })}<a className="row" href={`#/test/${EXAMS[p.week] ? 'exam-' + EXAMS[p.week] : 'week-' + p.week}`}><span className="grid size-7 place-items-center rounded-full bg-sunk"><Icon n="check" s={15} /></span><span className="flex-1">{EXAMS[p.week] ? `Level exam ${EXAMS[p.week]}` : 'Sunday test'}</span><small className="m">ned</small></a></div><a className="btn plain mt-1" href="#/kurs"><T sr="Ceo kurs" en="The whole course" /></a></Sec>}
    {n > 40 && Date.now() - s.lastBackup > 30 * 864e5 && <div className="card mt-6 flex items-center gap-3"><p className="flex-1">Your progress lives only on this phone. Make a backup, it takes one tap.</p><button className="btn" onClick={() => { set({ lastBackup: s.lastBackup || 1 }); go('#/podesavanja') }}><T sr="Kopija" en="Back up" /></button></div>}
    {review === 0 && !fresh && !L && <p className="m mt-4">Nothing is due. Read something you enjoy.</p>}
  </div>
}
