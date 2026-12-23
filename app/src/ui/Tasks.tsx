/** Writing, recording, and the round trip through an AI chat. */
import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Writing } from '../store'
import { recorder } from '../audio'
import { gradingText, scoreIn } from '../grade'
import type { Level, Sr } from '../types'
import { Btn, copy, Icon, T, toast } from './bits'
import { S, Say } from './S'

export function WriteTask({ id, prompt, level, onSaved }: { id: string; prompt: string; level: string; onSaved?: () => void }) {
  const old = useLiveQuery(() => db.writings.where('key').equals(id).last(), [id])
  const [txt, setTxt] = useState<string>(), [fb, setFb] = useState(false), ta = useRef<HTMLTextAreaElement>(null)
  const v = txt ?? old?.text ?? '', n = v.trim() ? v.trim().split(/\s+/).length : 0
  const save = async () => { if (!v.trim()) return; const o: Writing = { ...(old && Date.now() - old.ts < 864e5 ? old : {}), key: id, ts: Date.now(), prompt, text: v }; await db.writings.put(o); onSaved?.() }
  const ins = (c: string) => { const e = ta.current!; const a = e.selectionStart, b = e.selectionEnd; setTxt(v.slice(0, a) + c + v.slice(b)); requestAnimationFrame(() => { e.focus(); e.setSelectionRange(a + c.length, a + c.length) }) }
  return <div className="card space-y-3">
    <h3><T sr="Napiši" en="Write" /></h3><p>{prompt}</p>
    <textarea ref={ta} className="in" lang="sr" value={v} spellCheck={false} autoCapitalize="sentences" onChange={(e) => setTxt(e.target.value)} onBlur={save} aria-label="Your text" />
    <div className="keys">{['č', 'ć', 'đ', 'š', 'ž'].map((c) => <button key={c} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => ins(c)}>{c}</button>)}</div>
    <p className="m text-[.9rem]">{n} {n === 1 ? 'word' : 'words'}. Saved on this device.</p>
    <Btn go wide sr="Kopiraj za ocenu" en="Copy for grading" disabled={!v.trim()} onClick={() => { void copy(gradingText({ task: prompt, answer: v, level })); void save(); setFb(true) }} />
    {(fb || old?.fb) && <Feedback value={old?.fb} score={old?.score} save={async (f) => { const w = await db.writings.where('key').equals(id).last(); if (w) await db.writings.put({ ...w, fb: f, score: scoreIn(f) }); toast('Saved with your text.') }} />}
  </div>
}
export function Feedback({ value, score, save }: { value?: string; score?: number; save: (f: string) => void }) {
  const [v, setV] = useState<string>(), [edit, setEdit] = useState(!value)
  if (value && !edit) return <div className="rounded-xl bg-sunk p-3">{score !== undefined && <p className="head text-2xl">{score} / 100</p>}<p className="max-h-72 overflow-auto whitespace-pre-wrap text-[.95rem]">{value}</p><Btn plain sr="Zameni" en="Replace" onClick={() => setEdit(true)} /></div>
  return <div className="space-y-2"><p className="m text-[.95rem]">Paste the reply here. The first line with SCORE is picked up on its own.</p><textarea className="in" value={v ?? value ?? ''} onChange={(e) => setV(e.target.value)} aria-label="Feedback from the AI chat" /><Btn sr="Sačuvaj ocenu" en="Save feedback" disabled={!v?.trim()} onClick={() => { save(v!); setEdit(false) }} /></div>
}

const Player = ({ blob }: { blob: Blob }) => { const [u, setU] = useState(''); useEffect(() => { const x = URL.createObjectURL(blob); setU(x); return () => URL.revokeObjectURL(x) }, [blob]); return <audio controls src={u} className="h-11 w-full" /> }
export function SpeakTask({ id, prompt, model, en, level, keepAll, onSaved }: { id: string; prompt: string; model?: Sr; en?: string; level: Level | ''; keepAll?: boolean; onSaved?: () => void }) {
  const recs = useLiveQuery(() => db.recordings.where('key').equals(id).toArray(), [id]) ?? []
  const [on, setOn] = useState<Awaited<ReturnType<typeof recorder>> | null>(null), [sec, setSec] = useState(0), [show, setShow] = useState(false)
  useEffect(() => { if (!on) return; const t0 = Date.now(), t = setInterval(() => setSec(Math.round((Date.now() - t0) / 1000)), 500); return () => clearInterval(t) }, [on])
  const start = async () => { try { setSec(0); setOn(await recorder()) } catch { toast('The microphone is blocked. Allow it for this site in your browser settings.') } }
  const stop = async () => {
    const r = await on!.stop(); setOn(null)
    const first = !(await db.recordings.where('level').equals(level).count())
    if (!keepAll && recs.length > 1) await db.recordings.bulkDelete(recs.slice(1).map((x) => x.id!))
    await db.recordings.add({ key: id, level, ts: Date.now(), blob: r.blob, secs: r.secs, prompt, model: model?.s }); onSaved?.()
    if (first && level) toast(`Your first ${level} recording is kept for comparison.`)
  }
  const last = recs.at(-1)
  return <div className="card space-y-3">
    <h3><T sr="Reci" en="Say it" /></h3><p>{prompt}</p>
    <button type="button" onClick={on ? stop : start} className={`btn wide ${on ? '' : 'go'}`} aria-pressed={!!on}><Icon n={on ? 'stop' : 'mic'} />{on ? <span className="tabular-nums"><T sr="Zaustavi" en="Stop" /> {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')}</span> : <T sr={last ? 'Snimi ponovo' : 'Snimi'} en={last ? 'Record again' : 'Record'} />}</button>
    {last && <><Player blob={last.blob} />
      <div className="flex flex-wrap items-center gap-2"><small className="m">How did it sound?</small>{['Shaky', 'Fine', 'Natural'].map((x, i) => <button key={x} className="chip" aria-pressed={last.rate === i + 1} onClick={() => db.recordings.update(last.id!, { rate: i + 1 })}>{x}</button>)}</div></>}
    {recs.length > 1 && <details><summary className="m">The first time</summary><Player blob={recs[0].blob} /></details>}
    {model && (show || last ? <div className="flex items-start gap-1 rounded-xl bg-sunk p-3"><div className="flex-1"><S sr={model} en={en} /><p className="m">{en}</p></div><Say text={model.s} /></div> : <Btn plain sr="Pokaži primer" en="Show an example" onClick={() => setShow(true)} />)}
  </div>
}
export { Player }
