import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { lx, lxFull } from '../data'
import { dictLine } from '../engine/explain'
import { fold, toCyr } from '../engine/translit'
import { word } from '../engine/morph'
import { addWord, db, known, nextIn, queue, rate, settings, useSettings, type VCard } from '../store'
import { say } from '../audio'
import { Btn, go, Head, Icon, Meter, Sec, T, toast } from '../ui/bits'
import { S, Say, Sr0 } from '../ui/S'
import { openLemma, Paradigm } from '../ui/WordPanel'

export function Words() {
  const cards = useLiveQuery(() => db.cards.toArray(), []) ?? [], due = useLiveQuery(() => queue(), []) ?? [], [q, setQ] = useState(''), [caught, setCaught] = useState(''), [more, setMore] = useState(40)
  const have = new Set(cards.map((c) => c.id)), k = cards.filter(known).length
  const freq = useMemo(() => [...lx.lemmas.values()].filter((l) => l.rank && /[navr]/.test(l.pos) && !/^\p{Lu}/u.test(l.id)).sort((a, b) => a.rank! - b.rank!), [])
  const next = freq.filter((l) => !have.has(l.id)).slice(0, 12), f = fold(q.trim())
  const found = f ? [...lx.lemmas.values()].filter((l) => fold(l.id).startsWith(f) || l.en.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => (a.rank ?? 9e9) - (b.rank ?? 9e9)).slice(0, 30) : []
  const grab = async () => { const w = caught.trim().split(/\s+/)[0]; if (!w) return; const r = lxFull().lookup(w)[0]; if (r) { await addWord(r.l, { prio: 6, en: caught.trim() !== w ? caught.trim() : undefined }); toast(`${word(r.l)}: ${lx.get(r.l)!.en}. Added.`); setCaught('') } else { await db.kv.put({ k: 'caught:' + Date.now(), v: caught.trim() }); toast('Not in the dictionary. Kept in your caught list below.'); setCaught('') } }
  const loose = useLiveQuery(() => db.kv.where('k').startsWith('caught:').toArray(), []) ?? []
  return <div><Head sr="Reči" en="Words" />
    <div className="card"><p className="head text-[1.9rem]">{due.length ? `${due.length} to review` : 'Nothing due right now'}</p><p className="m mb-3">{k} words you know, {cards.filter((c) => c.fs).length - k} in progress, {cards.filter((c) => !c.fs).length} waiting.</p><Btn go wide sr="Ponovi" en="Review" disabled={!due.length} onClick={() => go('#/reci/ponavljanje')} /></div>
    <Sec sr="Uhvatio sam reč" en="I caught a word"><form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void grab() }}><input className="in" lang="sr" value={caught} onChange={(e) => setCaught(e.target.value)} placeholder="Heard one just now? Type it." autoCapitalize="none" autoCorrect="off" aria-label="Word you heard" /><button className="btn go" aria-label="Add"><Icon n="plus" /></button></form>{loose.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{loose.map((x) => <button key={x.k} className="chip" title="Remove" onClick={() => db.kv.delete(x.k)}>{String(x.v)} <Icon n="x" s={14} /></button>)}</div>}</Sec>
    <Sec sr="Rečnik" en="Dictionary"><input className="in" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Serbian or English" aria-label="Search the dictionary" />{found.length > 0 && <div className="rows mt-2">{found.map((l) => <WordRow key={l.id} id={l.id} on={have.has(l.id)} />)}</div>}{f && !found.length && <p className="m mt-2">Nothing found. Try fewer letters.</p>}</Sec>
    <Sec sr="Najčešće koje nemaš" en="Most common ones you have not met"><div className="rows">{next.map((l) => <WordRow key={l.id} id={l.id} />)}</div><Btn wide className="mt-2" sr="Dodaj svih 12" en="Add all 12" onClick={async () => { for (const l of next) await addWord(l.id, { prio: 1 }); toast('Added to your queue.') }} /></Sec>
    <Sec sr="Tvoje reči" en="Your words"><div className="rows">{[...cards].sort((a, b) => b.added - a.added).slice(0, more).map((c) => <WordRow key={c.id} id={c.id} on card={c} />)}</div>{!cards.length && <p className="m">Tap words in the reader or finish a lesson and they appear here.</p>}{cards.length > more && <Btn plain wide sr="Još" en="Show more" onClick={() => setMore(more + 80)} />}</Sec>
  </div>
}
function WordRow({ id, on, card }: { id: string; on?: boolean; card?: VCard }) {
  const l = lx.get(id); if (!l) return null
  return <div className="flex items-center"><button className="row min-w-0 flex-1" onClick={() => openLemma(id)}><span className="min-w-0 flex-1 leading-tight"><b><Sr0 s={word(id)} /></b><small className="m block truncate">{l.en}</small></span>{card && known(card) && <span className="tag">known</span>}</button>{on ? <button className="grid size-11 place-items-center text-mute" aria-label={`Remove ${word(id)}`} onClick={async () => { const c = await db.cards.get(id); await db.cards.delete(id); toast(`${word(id)} removed.`); void c }}><Icon n="x" s={16} /></button> : <button className="grid size-11 place-items-center text-navy" aria-label={`Add ${word(id)}`} onClick={() => addWord(id, { prio: 4 })}><Icon n="plus" /></button>}</div>
}

/** English and the sentence first, the Serbian word from memory, then an honest rating. */
export function Review() {
  const [q, setQ] = useState<VCard[]>(), [i, setI] = useState(0), [open, setOpen] = useState(false), again = useRef<VCard[]>([]), s = useSettings()
  useEffect(() => { void queue().then(setQ) }, [])
  const c = q?.[i], l = c && lx.get(c.id)
  const grade = async (g: 1 | 2 | 3 | 4) => { const card = await rate(c!, g); if (g === 1) { const n = (await db.cards.get(c!.id))!; if (again.current.filter((x) => x.id === n.id).length < 2) { again.current.push(n); setQ([...q!, n]) } } void card; setOpen(false); setI(i + 1) }
  useEffect(() => { const k = (e: KeyboardEvent) => { if (document.querySelector('.sheet') || !c) return; if (!open && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); setOpen(true); if (settings().autoplay) void say(word(c.id)) } else if (open && /^[1-4]$/.test(e.key)) void grade(+e.key as 1) }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) })
  if (!q) return null
  if (!c || !l) return <div className="pt-10 text-center"><p className="head text-[2.6rem]"><T sr="Gotovo za danas" en="Done for today" block /></p><p className="m my-4">{q.length ? `${q.length} cards.` : 'Nothing is due. New words come from lessons and from tapping in the reader.'}</p><div className="grid gap-2"><a className="btn go" href="#/vezbe/mix"><T sr="Mešana vežba" en="Mixed drills" /></a><a className="btn" href="#/citanka"><T sr="Čitanka" en="Reader" /></a><a className="btn plain" href="#/"><T sr="Na početak" en="Back to today" /></a></div></div>
  const at = c.sent?.k.findIndex((k) => k[1] === c.id) ?? -1, pair = l.pair && lx.get(l.pair)
  return <div><div className="mb-4 flex items-center gap-3"><a href="#/reci" aria-label="Close" className="grid size-11 place-items-center"><Icon n="x" /></a><div className="flex-1"><Meter v={i / q.length} /></div><small className="m tabular-nums">{i + 1} / {q.length}</small></div>
    <div className="card min-h-72 py-7 text-center">{!c.fs && <span className="tag o">new</span>}<p className="head mt-1 text-[2rem]">{l.en}</p><p className="m">{dictLine(l).split(',').slice(0, 2).join(',')}</p>
      {c.sent && at >= 0 && <div className="mt-5"><S sr={c.sent} at={open ? undefined : at} tap={open ? undefined : false} en={c.en} plain={!open} /><p className="m mt-1">{c.en}</p></div>}
      {open && <div className="mt-5 border-t border-line pt-4"><div className="flex items-center justify-center"><button className="font-read text-[2.3rem]" onClick={() => openLemma(l.id)}><Sr0 s={word(l.id)} /></button><Say text={word(l.id)} /></div><p className="m font-read">{s.script === 'cyr' ? word(l.id) : toCyr(word(l.id))}</p>{pair && <p className="mt-1">{pair.asp === 'p' ? 'perfective' : 'imperfective'}: <button className="font-bold text-navy underline" onClick={() => openLemma(pair.id)}>{word(pair.id)}</button></p>}{l.hr && s.variants && <p className="m mt-1"><span className="tag o">HR/BS</span> {l.hr}</p>}<details className="mt-1 text-left"><summary className="justify-center font-bold text-navy">All forms</summary><Paradigm l={l} /></details></div>}
    </div>
    {open ? <div className="mt-4 grid grid-cols-4 gap-2">{([[1, 'Ne', 'Again'], [2, 'Jedva', 'Hard'], [3, 'Znam', 'Good'], [4, 'Lako', 'Easy']] as const).map(([g, a, b]) => <button key={g} className={`btn flex-col !gap-0 !px-1 ${g === 3 ? 'go' : ''}`} onClick={() => grade(g)}>{s.lang === 'en' ? b : a}<small className={g === 3 ? '' : 'm'}>{nextIn(c, g)}</small></button>)}</div>
      : <Btn go wide className="mt-4" sr="Pokaži" en="Show" onClick={() => { setOpen(true); if (settings().autoplay) void say(word(c.id)) }} />}
    {!open && <p className="m mt-3 text-center text-[.95rem]">Say it out loud first, then look.</p>}</div>
}
