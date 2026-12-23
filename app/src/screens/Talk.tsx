import { useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { dialogues, lx, type Dialogue } from '../data'
import { check, type Verdict } from '../engine/check'
import { toCyr } from '../engine/translit'
import { db, record, useSettings } from '../store'
import { say } from '../audio'
import { roleplay } from '../grade'
import { Btn, copy, go, Head, Icon, Sec, T, useAsync } from '../ui/bits'
import { S, Say } from '../ui/S'
import { SpeakTask } from '../ui/Tasks'
import type { Level, Sr } from '../types'

const REG = { n: ['', ''], f: ['formalno', 'formal'], s: ['ulica', 'street'] } as const
const TOPICS: [string, string, string][] = [['Upoznavanje na žurci', 'Meeting someone at a party', 'A2'], ['Kod frizera', "At the hairdresser's", 'A2'], ['Majstor kasni', 'The repairman is late, again', 'B1'], ['Iznajmljivanje stana', 'Renting a flat', 'B1'], ['Rasprava o fudbalu', 'Arguing about football', 'B1'], ['Baka i politika', 'Grandma and politics', 'B2'], ['Pregovori o plati', 'Negotiating your salary', 'B2'], ['Objasni svoj posao detetu', 'Explain your job to a child', 'C1']]
export function Talk() {
  const ds = useAsync(dialogues, []) ?? [], done = new Map((useLiveQuery(() => db.kv.where('k').startsWith('talk:').toArray(), []) ?? []).map((x) => [x.k.slice(5), x.v as number]))
  return <div><Head sr="Razgovor" en="Conversation" /><p className="mb-3">First you pick your line, then you type it, then you say it. Same scene, less help each time.</p>
    <div className="rows">{ds.map((d) => <a key={d.id} className="row" href={`#/razgovor/${d.id}`}><span className="flex-1 leading-tight"><T sr={d.sr.s} en={d.en} /></span><span className="flex gap-1" aria-label={`${done.get(d.id) ?? 0} of 3 rounds`}>{[1, 2, 3].map((k) => <i key={k} className={`size-2.5 rotate-45 ${(done.get(d.id) ?? 0) >= k ? 'bg-navy' : 'border border-mute'}`} />)}</span><span className="tag">{d.level}</span></a>)}</div>
    <Sec sr="Pravi sagovornik" en="A partner who answers back"><p className="mb-2">Copy a role-play into any free AI chat. It knows your level and your five usual mistakes, and it steers you into them.</p><div className="rows">{TOPICS.map(([a, b, lv]) => <button key={b} className="row" onClick={() => copy(roleplay(`${a} (${b})`, lv), 'Role-play copied. Paste it into your AI chat.')}><span className="flex-1 leading-tight"><T sr={a} en={b} /></span><span className="tag">{lv}</span></button>)}</div></Sec></div>
}
const MODES = [['Izaberi', 'Pick'], ['Napiši', 'Type'], ['Reci', 'Speak']] as const
export function TalkPage({ id }: { id: string }) {
  const d = useAsync(async () => (await dialogues()).find((x) => x.id === id)!, [id]), round = useAsync(async () => ((await db.kv.get('talk:' + id))?.v as number | undefined) ?? 0, [id])
  const [mode, setMode] = useState<number>(), [run, setRun] = useState(0)
  // Read once on entry: finishing a round must not restart the scene under him.
  if (!d || round === undefined) return null
  const m = mode ?? Math.min(2, round)
  return <div><Head sr={d.sr.s} en={d.en} right={<span className="tag">{d.level}</span>} /><div className="card mb-3"><p>{d.set}</p><p className="mt-1"><b>Your goal: </b>{d.goal}</p></div>
    <div className="mb-4 grid grid-cols-3 gap-2" role="group" aria-label="How to answer">{MODES.map(([a, b], i) => <button key={b} className="chip justify-center" aria-pressed={m === i} onClick={() => { setMode(i); setRun(run + 1) }}><T sr={a} en={b} /></button>)}</div>
    <Play key={run + '-' + m} d={d} mode={m} again={() => { setMode(Math.min(2, m + 1)); setRun(run + 1) }} /></div>
}
type Said = { me: boolean; who?: string; sr?: Sr; en: string; reg?: 'n' | 'f' | 's'; note?: string }
function Play({ d, mode, again }: { d: Dialogue; mode: number; again: () => void }) {
  const s = useSettings(), first = d.nodes['1'], [log, setLog] = useState<Said[]>(() => first.say.map((x) => ({ me: false, ...x }))), [at, setAt] = useState('1'), [v, setV] = useState(''), [bad, setBad] = useState<Verdict>(), end = useRef<HTMLDivElement>(null)
  const node = d.nodes[at], goal = useMemo(() => { const o = node?.opt.filter((x) => x.reg !== 's'); return o?.length ? o[Math.floor(Math.random() * o.length)] : node?.opt[0] }, [node]), [reveal, setReveal] = useState(false)
  const choose = (o: Dialogue['nodes'][string]['opt'][0], note?: string) => {
    const next: Said[] = [...log, { me: true, sr: o.sr, en: o.en, reg: o.reg, note }]
    if (o.to === 'end') { setLog(next); setAt('end'); void db.kv.get('talk:' + d.id).then((x) => db.kv.put({ k: 'talk:' + d.id, v: Math.max(mode + 1, (x?.v as number) ?? 0) })) }
    else { const n = d.nodes[o.to]; setLog([...next, ...n.say.map((x) => ({ me: false, ...x }))]); setAt(o.to); const l = n.say.find((x) => x.sr); if (l?.sr) void say(l.sr.s) }
    setV(''); setBad(undefined); setReveal(false); setTimeout(() => end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 60)
  }
  const t0 = useRef(Date.now())
  const submit = () => { let best: Verdict | undefined; for (const o of node.opt) { const r = check(v, o.sr, [], lx); if (r.ok) { void record({ point: 'dialogue', ok: 1, ms: Date.now() - t0.current, kind: 'type', ctx: 'talk-' + d.id }); choose(o, r.msg); return } if (o === goal) best = r } setBad(best); void record({ point: 'dialogue', ok: 0, ms: Date.now() - t0.current, kind: 'type', ctx: 'talk-' + d.id, err: best?.err, given: v, want: goal.sr.s, en: goal.en }) }
  return <div><div className="space-y-3">{log.map((l, i) => !l.sr ? <p key={i} className="m text-center">{l.en}</p> : <div key={i} className={`flex ${l.me ? 'justify-end' : ''}`}><div className={`max-w-[86%] rounded-2xl px-4 py-2.5 ${l.me ? 'rounded-br-md bg-wash' : 'rounded-bl-md bg-card shadow-sm'}`}>{l.who && <small className="m block font-bold">{s.script === 'cyr' ? toCyr(l.who) : l.who}</small>}<div className="flex items-start gap-1"><div><S sr={l.sr} en={l.en} />{s.lang !== 'sr' && <small className="m block">{l.en}</small>}{l.note && <small className="block text-navy">{l.note}</small>}</div><Say text={l.sr.s} /></div>{l.reg && l.reg !== 'n' && <span className={`tag ${l.reg === 's' ? 'o' : ''}`}>{REG[l.reg][s.lang === 'en' ? 1 : 0]}</span>}</div></div>)}</div>
    {at === 'end' ? <div className="mt-6 space-y-3 text-center"><p className="head text-3xl"><T sr="Uspeo si." en="You made it." block /></p><div className="text-left"><SpeakTask id={`talk-${d.id}`} level={d.level as Level} prompt="Now play your whole side once, from memory, in one recording." /></div><Btn go wide sr={mode < 2 ? 'Teže' : 'Ponovo'} en={mode < 2 ? 'Again, with less help' : 'Again'} onClick={again} /><Btn wide sr="Drugi razgovor" en="Another conversation" onClick={() => go('#/razgovor')} /></div>
      : <div className="mt-5 border-t border-line pt-4">
        {mode === 0 && <div className="grid gap-2">{node.opt.map((o, i) => <button key={i} className="opt" onClick={() => choose(o)}><span><S sr={o.sr} tap={false} /><small className="m block">{o.en}</small></span>{o.reg !== 'n' && <span className={`tag shrink-0 ${o.reg === 's' ? 'o' : ''}`}>{REG[o.reg][1]}</span>}</button>)}</div>}
        {mode === 1 && <div className="space-y-2"><p>Say something like: <b>{goal.en}</b></p><form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (v.trim()) submit() }}><input className="in" lang="sr" value={v} onChange={(e) => setV(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label="Your line" /><button className="btn go" aria-label="Send"><Icon n="next" /></button></form>{bad && <div className="rounded-xl bg-ochrewash p-3"><p>{bad.msg}</p><div className="mt-1"><S sr={goal.sr} en={goal.en} /></div><Btn className="mt-2" sr="Dalje" en="Say that and go on" onClick={() => choose(goal)} /></div>}</div>}
        {mode === 2 && <div className="space-y-2"><p>Say it out loud: <b>{goal.en}</b></p>{reveal ? <div className="card"><S sr={goal.sr} en={goal.en} /><div className="mt-3 grid grid-cols-2 gap-2"><Btn sr="Zapelo je" en="I got stuck" onClick={() => { void record({ point: 'dialogue', ok: 0, ms: 0, kind: 'speak', ctx: 'talk-' + d.id }); choose(goal) }} /><Btn go sr="To sam rekao" en="I said that" onClick={() => { void record({ point: 'dialogue', ok: 1, ms: 0, kind: 'speak', ctx: 'talk-' + d.id }); choose(goal) }} /></div></div> : <Btn go wide sr="Rekao sam" en="Said it, show me" onClick={() => { setReveal(true); void say(goal.sr.s) }} />}</div>}
      </div>}<div ref={end} /></div>
}
