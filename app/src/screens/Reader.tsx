import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { index, text as load } from '../data'
import { CASE, CASES } from '../engine/explain'
import { toCyr } from '../engine/translit'
import { db, record, set, useSettings } from '../store'
import { hush, say } from '../audio'
import { Btn, go, Head, Icon, T, useAsync } from '../ui/bits'
import { Pair, S } from '../ui/S'
import type { Text } from '../types'

export function Reader() {
  const s = useSettings(), done = new Set((useLiveQuery(() => db.kv.where('k').startsWith('read:').primaryKeys(), []) ?? []).map((k) => String(k).slice(5)))
  const [lv, setLv] = useState('')
  const cur = lv || index.texts.find((t) => !done.has(t.id))?.level || 'A0', list = index.texts.filter((t) => t.level === cur)
  return <div><Head sr="Čitanka" en="Reader" />
    <div className="mb-3 flex flex-wrap gap-2">{['A0', 'A1', 'A2', 'B1', 'B2', 'C1'].map((x) => <button key={x} className="chip" aria-pressed={x === cur} onClick={() => setLv(x)}>{x}</button>)}</div>
    <div className="rows">{list.map((t) => <a key={t.id} href={`#/citanka/${t.id}`} className="row"><span className="min-w-0 flex-1 leading-tight"><b className="font-read" lang="sr">{s.script === 'cyr' ? toCyr(t.sr) : t.sr}</b><small className="m block">{t.en}</small></span><small className="m shrink-0">{t.kind ?? `lesson ${t.lesson}`}, {t.words}</small>{done.has(t.id) && <span className="text-navy"><Icon n="check" s={18} /></span>}</a>)}</div>
    <p className="m mt-3 text-[.95rem]">{index.texts.length} texts. The number is how many words. Tap any word inside a text to take it apart.</p>
    <a className="btn wide mt-4" href="#/prevodilac"><T sr="Rendgen: tvoj tekst" en="X-ray your own text" /></a></div>
}
export function TextPage({ id }: { id: string }) {
  const t = useAsync(() => load(id), [id])
  if (!t) return null
  const i = index.texts.findIndex((x) => x.id === id), nx = index.texts[i + 1]
  return <div><TextBody t={t} /><div className="mt-5 grid gap-2">{nx && <Btn go sr="Sledeći tekst" en="Next text" onClick={() => { go(`#/citanka/${nx.id}`); scrollTo(0, 0) }} />}<a className="btn" href="#/citanka"><T sr="Svi tekstovi" en="All texts" /></a></div></div>
}
export function TextBody({ t }: { t: Text }) {
  const s = useSettings(), [cur, setCur] = useState(-1), stop = useRef(false)
  const playAll = async () => { if (cur >= 0) { stop.current = true; hush(); setCur(-1); return } stop.current = false; for (let i = 0; i < t.lines.length && !stop.current; i++) { setCur(i); await say(t.lines[i].sr.s); await new Promise((r) => setTimeout(r, 250)) } setCur(-1) }
  const done = () => void db.kv.put({ k: `read:${t.id}`, v: Date.now() })
  return <article className="read">
    <h1 className="mb-1"><S sr={t.sr} plain className="!font-head" tap={false} /></h1><p className="m mb-3">{t.en}</p>
    <div className="mb-3 flex flex-wrap items-center gap-2"><button className="chip" onClick={playAll}><Icon n={cur >= 0 ? 'stop' : 'play'} s={18} />{cur >= 0 ? <T sr="Stani" en="Stop" /> : <T sr="Slušaj sve" en="Play all" />}</button><button className="chip" aria-pressed={s.script === 'cyr'} onClick={() => set({ script: s.script === 'cyr' ? 'lat' : 'cyr' })}><T sr="Izazov: ćirilica" en="Cyrillic" /></button></div>
    {s.cases && <div className="mb-3 flex flex-wrap items-center gap-[6px]" role="group" aria-label="Show one case">{CASES.map((c) => <button key={c} title={CASE[c].en} aria-label={`Show only ${CASE[c].en}`} aria-pressed={s.only === c} onClick={() => set({ only: s.only === c ? '' : c })} className={`c${c} grid size-[44px] place-items-center rounded-full border-2 font-bold`} style={{ borderColor: 'var(--c)', color: s.only === c ? 'var(--card)' : 'var(--c)', background: s.only === c ? 'var(--c)' : 'transparent' }}>{c}</button>)}{s.only && <span className="m text-[.92rem]">{CASE[s.only].en}: {CASE[s.only].q}</span>}</div>}
    <div className="card divide-y divide-line !py-1">{t.lines.map((l, i) => <div key={i} className={cur === i ? '-mx-2 rounded-lg bg-wash px-2' : ''}><Pair sr={l.sr} en={l.en} who={l.who} serif /></div>)}</div>
    {t.qs.map((q, i) => <Question key={t.id + i} q={q} last={i === t.qs.length - 1} done={done} />)}
  </article>
}
function Question({ q, last, done }: { q: Text['qs'][0]; last: boolean; done: () => void }) {
  const [o] = useState(() => q.a.map((_, i) => i).sort(() => Math.random() - 0.5)), [p, setP] = useState<number>(), t0 = useRef(Date.now())
  return <div className="mt-4"><div className="mb-2 font-sans"><S sr={q.sr} className="!font-sans font-bold !text-[1.1rem]" en={q.en} /><p className="m">{q.en}</p></div><div className="grid gap-2">{o.map((i) => <button key={i} className={`opt ${p !== undefined ? (i === 0 ? 'yes' : i === p ? 'no' : '') : ''}`} disabled={p !== undefined} onClick={() => { setP(i); void record({ point: 'reading', ok: i === 0 ? 1 : 0, ms: Date.now() - t0.current, kind: 'reading', ctx: 'reader', given: q.a[i].s, want: q.a[0].s, en: q.en }); if (last) done() }}><S sr={q.a[i]} tap={false} plain className="!font-sans !text-[1.05rem]" />{p !== undefined && i === 0 && <Icon n="check" />}</button>)}</div></div>
}
