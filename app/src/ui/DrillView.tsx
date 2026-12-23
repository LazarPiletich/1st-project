/** The coached drill: question, answer, then the working. Same three steps every time. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { lx } from '../data'
import { check, type Verdict } from '../engine/check'
import { orderOk, SPECS, type Drill } from '../engine/drills'
import { CASE } from '../engine/explain'
import { fold, toCyr, toLat } from '../engine/translit'
import { db, record, settings, useSettings } from '../store'
import { say } from '../audio'
import { Btn, Icon, Meter, T, toast } from './bits'
import { S, Say, Sr0 } from './S'
import { Pic } from './Pics'
import type { Sr } from '../types'

export const DIFF: [string, string][] = [['', ''], ['Lako', 'Easy'], ['Srednje', 'Medium'], ['Teško', 'Hard'], ['Brutalno', 'Brutal']]
export interface Outcome { ok: boolean; got: string; d: Drill; appealed?: boolean }
const isCl = (w: string) => /^(sam|si|je|smo|ste|su|ću|ćeš|će|ćemo|ćete|bih|bi|bismo|biste|se|li|me|te|ga|mi|ti|mu|joj|nam|vam|im|ih|ju)$/i.test(w)

export function DrillView({ d, onDone, ctx, lesson, quiet, last }: { d: Drill; onDone: (o: Outcome) => void; ctx: string; lesson?: number; quiet?: boolean; last?: boolean }) {
  const s = useSettings(), t0 = useRef(Date.now()), [res, setRes] = useState<(Verdict & { got: string }) | null>(null), [showWork, setShowWork] = useState(false)
  const [val, setVal] = useState(''), [built, setBuilt] = useState<number[]>([]), [sel, setSel] = useState<Set<number>>(new Set()), [appeal, setAppeal] = useState(false)
  const box = useRef<HTMLInputElement>(null), nextBtn = useRef<HTMLDivElement>(null)
  const tiles = d.opts ?? [], choose = d.kind === 'swap' || d.kind === 'choice' || d.kind === 'aspect'
  const spec = SPECS[d.point]
  useEffect(() => { t0.current = Date.now(); if (d.kind === 'listen') void say(d.ans); if (/type|fill|listen|words|script/.test(d.kind) && matchMedia('(min-width:900px)').matches) box.current?.focus() }, [d])

  function finish(v: Verdict, got: string) {
    if (res) return
    setRes({ ...v, got })
    void record({ point: d.point, cas: d.cas, ok: v.ok ? 1 : 0, ms: Date.now() - t0.current, kind: d.kind, lesson, err: v.err ?? (v.ok ? undefined : d.kind === 'aspect' ? 'aspect' : d.cas ? 'case' : 'word'), given: got, want: d.sr?.s && d.kind !== 'type' ? `${d.ans} (${d.sr.s})` : d.ans, en: d.en ?? d.ask, ctx }).catch(() => {})
    if (quiet) { setTimeout(() => onDone({ ok: v.ok, got, d }), 0); return }
    if (d.sr && d.kind !== 'listen') void (settings().autoplay && say(d.sr.s))
    setTimeout(() => nextBtn.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60)
  }
  function submit() {
    if (d.kind === 'build') { const w = built.map((i) => tiles[i]); const r = orderOk(w, d); finish({ ok: r.ok, err: r.ok ? undefined : /little|stand first/.test(r.why ?? '') ? 'clitic' : 'order', msg: r.ok ? (r.neutral ? undefined : `Also correct. The most neutral order: ${d.ans}`) : r.why }, w.join(' ')); return }
    if (d.kind === 'hunt') { const got = [...sel].sort((a, b) => a - b).join(','); const need = d.ans.split(',').map(Number); const extra = [...sel].filter((x) => !need.includes(x)), miss = need.filter((x) => !sel.has(x)); finish({ ok: got === d.ans, err: 'case', msg: extra.length ? `"${d.sr!.k[extra[0]][0]}" is not in the ${CASE[d.cas!].en}.` : miss.length ? `You missed "${d.sr!.k[miss[0]][0]}".` : undefined }, [...sel].map((i) => d.sr!.k[i][0]).join(', ')); return }
    if (!val.trim()) return
    if (d.kind === 'type' || d.kind === 'listen') { finish(check(val, d.sr!, d.alt, lx, { strictOrder: d.kind === 'listen' }), val); return }
    const a = toLat(val).trim().toLowerCase(), want = [d.ans, ...(d.alt ?? [])].map((x) => toLat(x).toLowerCase())
    if (d.kind === 'script') { const same = val.trim().toLowerCase().normalize('NFC') === d.ans.toLowerCase(); const wrongScript = !same && a === toLat(d.ans).toLowerCase(); finish({ ok: same, msg: wrongScript ? 'Right letters, but the task is the other alphabet. Switch the keyboard, or use the letters below.' : undefined }, val); return }
    const exact = want.includes(a), near = want.find((w) => fold(w) === fold(a))
    let msg = near && !exact ? `Right. Spelled: ${near}` : undefined
    if (!near && d.kind === 'fill') { const f = d.sr && lx.forms(String(d.sr.k[d.at!][1])).find((x) => fold(x[0]) === fold(a)); msg = f ? check(d.sr!.k.map((k, i) => (i === d.at ? val : k[0])).join(' '), d.sr!, [], lx).msg : 'That is not a form of this word.' }
    finish({ ok: !!near, msg, err: d.cas ? 'case' : 'person' }, val)
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (document.querySelector('.sheet')) return
      if (e.key === 'Enter') { const el = document.activeElement; if (el?.tagName === 'BUTTON' || el?.tagName === 'A') return; e.preventDefault(); if (res) onDone({ ok: res.ok || appeal, got: res.got, d, appealed: appeal }); else if (!choose) submit() }
      if (choose && !res && /^[1-7]$/.test(e.key) && tiles[+e.key - 1]) pick(tiles[+e.key - 1])
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })
  const pick = (o: string) => finish({ ok: o === d.ans }, o)
  const type = (c: string) => { const e = box.current!; const a = e.selectionStart ?? val.length, b = e.selectionEnd ?? a; const v = val.slice(0, a) + c + val.slice(b); setVal(v); requestAnimationFrame(() => { e.focus(); e.setSelectionRange(a + c.length, a + c.length) }) }
  const letters = d.kind === 'script' && /[а-шјљњћђџ]/i.test(d.ans) ? useMemoLetters(d.ans) : ['č', 'ć', 'đ', 'š', 'ž']
  const hideSr = d.kind === 'type' || d.kind === 'listen' || d.kind === 'build'

  return <div>
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <span className="tag">{s.lang === 'en' ? DIFF[d.d][1] : DIFF[d.d][0]}</span>
      {spec && <span className="m text-[.9rem]">{s.lang === 'sr' ? spec.sr : spec.en}</span>}
    </div>
    <p className="head text-[1.45rem]">{d.ask}</p>

    {d.big && d.kind !== 'fill' && <div className={`my-4 flex items-center justify-center gap-2 text-center ${d.kind === 'script' ? 'font-read text-[2.6rem]' : /^[\d:]+$/.test(d.big) ? 'head text-[3.2rem]' : 'text-[1.5rem] font-bold leading-snug'}`} lang={d.kind === 'script' ? 'sr' : undefined}>{d.big}{d.note === 'say' && <Say text={d.ans} />}</div>}
    {d.note?.startsWith('pic:') && <Pic k={d.note.slice(4)} />}
    {d.note === 'clock' && <Clock t={d.big!} />}
    {d.en && d.kind !== 'listen' && <p className={d.kind === 'type' || d.kind === 'build' ? 'my-3 text-[1.35rem] leading-snug' : 'm my-1 text-center'}>{d.en}</p>}
    {d.kind === 'listen' && <div className="my-5 flex justify-center"><Say text={d.ans} big /></div>}
    {d.sr && !hideSr && d.kind !== 'hunt' && <div className="card my-3 text-center text-[1.15rem]"><S sr={d.sr} at={res ? undefined : d.at} tap={res ? undefined : false} plain={!res} en={d.en} fill={d.kind === 'fill' ? val || undefined : undefined} /></div>}
    {d.kind === 'hunt' && <div className="card my-3 text-[1.25rem] leading-loose">{res ? <S sr={d.sr!} en={d.en} /> : <S sr={d.sr!} plain tap={(i) => setSel((x) => { const n = new Set(x); if (n.has(i)) n.delete(i); else n.add(i); return n })} picked={sel} />}</div>}
    {d.kind === 'fill' && <p className="my-2 text-center"><Sr0 s={d.big!} /> <span className="m">({lx.get(String(d.sr!.k[d.at!][1]))?.en.split(';')[0]})</span></p>}

    {choose && !res && <div className={`mt-3 grid gap-2 ${tiles.every((o) => o.length < 15) ? 'grid-cols-2' : ''}`}>{tiles.map((o) => <button key={o} className="opt" onClick={() => pick(o)}>{/^[\p{L}\s!?.']+$/u.test(o) && d.kind !== 'choice' ? <Sr0 s={o} /> : o}</button>)}</div>}
    {d.kind === 'build' && !res && <Tiles tiles={tiles} built={built} set={setBuilt} />}
    {/type|fill|listen|words|script/.test(d.kind) && !res && <div className="mt-3 space-y-2">
      <input ref={box} className="in" lang="sr" value={val} onChange={(e) => setVal(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} placeholder={d.kind === 'type' || d.kind === 'listen' ? 'Piši ovde' : ''} aria-label="Your answer" enterKeyHint="done" />
      <div className="keys flex-wrap" aria-label="Serbian letters">{letters.map((c) => <button key={c} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => type(c)} className="min-w-10">{c}</button>)}</div>
    </div>}
    {!choose && !res && <div className="mt-4 flex gap-2"><Btn go wide sr="Proveri" en="Check" onClick={submit} disabled={d.kind === 'build' ? built.length !== tiles.length : d.kind === 'hunt' ? !sel.size : !val.trim()} /><Btn sr="Ne znam" en="Show me" plain onClick={() => finish({ ok: false, msg: 'Fine. Look at it, then it comes back.' }, '')} /></div>}

    {res && !quiet && <div className="mt-4 scroll-mb-24" ref={nextBtn} aria-live="polite">
      <div className={`rounded-xl p-4 ${res.ok ? 'bg-wash' : 'bg-ochrewash'}`}>
        <p className={`flex items-center gap-2 font-bold ${res.ok ? 'text-navy' : 'text-ochre'}`}><Icon n={res.ok ? 'check' : 'dia'} />{res.ok ? <T sr="Tačno" en="Right" /> : <T sr="Još ne" en="Not yet" />}</p>
        {!res.ok && res.got && <p className="m mt-1 line-through decoration-1">{res.got}</p>}
        <div className="mt-1 flex items-center gap-1 text-[1.25rem]"><div className="flex-1">{d.sr && d.kind !== 'fill' && d.kind !== 'swap' && d.kind !== 'aspect' ? <S sr={d.sr} en={d.en} /> : <b><Ans d={d} /></b>}</div><Say text={d.sr?.s ?? toLat(d.ans)} /></div>
        {d.kind === 'listen' && d.en && <p className="m">{d.en}</p>}
        {res.msg && <p className="mt-1">{res.msg}</p>}
      </div>
      {d.work.length > 0 && (showWork ? <ol className="steps mt-4">{d.work.map((x, i) => <li key={i}><Terms t={x} /></li>)}</ol> : <Btn wide className="mt-3" sr="Zašto?" en="Show the working" onClick={() => setShowWork(true)} />)}
      <Btn go wide className="mt-3" sr={last ? 'Završi' : 'Dalje'} en={last ? 'Finish' : 'Next'} onClick={() => onDone({ ok: res.ok || appeal, got: res.got, d, appealed: appeal })} />
      {!res.ok && res.got && (d.kind === 'type' || d.kind === 'build') && !appeal && <button className="btn plain wide" onClick={async () => { setAppeal(true); await db.kv.put({ k: 'appeal:' + Date.now(), v: { en: d.en, got: res.got, want: d.ans } }); toast('Kept. It goes into your next "Copy for grading".') }}><T sr="Mislim da je tačno" en="I think I was right" /></button>}
    </div>}
  </div>
}
const Ans = ({ d }: { d: Drill }) => (d.kind === 'script' ? <span lang="sr">{d.ans}</span> : d.kind === 'choice' && !/^[\p{L}\s]+$/u.test(d.ans) ? <>{d.ans}</> : d.kind === 'choice' && /pairs|register|gender/.test(d.point) ? <>{d.ans}</> : <Sr0 s={d.ans} />)
const useMemoLetters = (a: string) => useMemo(() => [...new Set([...a.toLowerCase(), ...'абвгдђежзијклљмнњопрстћуфхцчџш'.split('').sort(() => Math.random() - 0.5)])].slice(0, 14).sort(() => Math.random() - 0.5), [a])

/** Tap a grammar word to see it in one line. */
const TERMS: Record<string, string> = { nominative: 'The dictionary form: who or what does it.', genitive: 'Of, from, without, none of, how many.', dative: 'To whom. The receiver, or the one who feels it.', accusative: 'What the action hits, or where you are heading.', vocative: 'Calling someone.', instrumental: 'With whom, or by what means.', locative: 'Where, or about what. Always after a preposition.', imperfective: 'The line: an action as a process or a habit.', perfective: 'The dot: one finished action.', participle: 'A verb used like an adjective: written, closed.', aorist: 'A quick past tense in one word.', plural: 'More than one.', 'counting form': 'What nouns do after 2, 3 and 4.', helper: 'Sam, si, je, ću, bih: the small verb that builds a tense.', subject: 'The one doing it.', preposition: 'A small word before a noun: u, na, sa, bez.' }
export function Terms({ t }: { t: string }) {
  const [o, setO] = useState('')
  const parts = t.split(new RegExp(`\\b(${Object.keys(TERMS).sort((a, b) => b.length - a.length).join('|')})\\b`, 'i'))
  return <span>{parts.map((x, i) => (TERMS[x.toLowerCase()] ? <button key={i} className="underline decoration-dotted decoration-from-font underline-offset-4" aria-expanded={o === x} onClick={() => setO(o === x ? '' : x)}>{x}</button> : x))}{o && <span className="mt-1 block rounded-lg bg-sunk px-3 py-2 text-[.95rem]">{TERMS[o.toLowerCase()]}</span>}</span>
}
function Clock({ t }: { t: string }) { const [h, m] = t.split(':').map(Number), A = ((h % 12) + m / 60) * 30, M = m * 6; const at = (d: number, r: number) => `${32 + r * Math.sin(d * Math.PI / 180)} ${32 - r * Math.cos(d * Math.PI / 180)}`; return <svg viewBox="0 0 64 64" className="mx-auto mb-2 w-32" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="var(--card)" stroke="var(--navy)" strokeWidth="2.5" />{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${at(i * 30, i % 3 ? 26 : 24)}L${at(i * 30, 28)}`} stroke="var(--mute)" strokeWidth={i % 3 ? 1 : 2} />)}<path d={`M32 32L${at(A, 14)}`} stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" /><path d={`M32 32L${at(M, 22)}`} stroke="var(--navy)" strokeWidth="2.6" strokeLinecap="round" /></svg> }

/** Tap tiles into place, or drag a placed tile to move it. */
function Tiles({ tiles, built, set }: { tiles: string[]; built: number[]; set: (f: (b: number[]) => number[]) => void }) {
  const s = useSettings(), drag = useRef<{ i: number; x: number; y: number; moved: boolean } | null>(null), zone = useRef<HTMLDivElement>(null)
  const show = (w: string) => (s.script === 'cyr' ? toCyr(w) : w)
  const down = (e: React.PointerEvent, i: number) => { drag.current = { i, x: e.clientX, y: e.clientY, moved: false }; (e.target as HTMLElement).setPointerCapture(e.pointerId) }
  const move = (e: React.PointerEvent) => {
    const g = drag.current; if (!g) return
    if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 8) return
    g.moved = true
    const el = [...(zone.current?.querySelectorAll<HTMLElement>('[data-t]') ?? [])]
    const over = el.find((x) => { const r = x.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top - 6 && e.clientY < r.bottom + 6 })
    if (!over || +over.dataset.t! === g.i) return
    const r = over.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2
    set((b) => { const n = b.filter((x) => x !== g.i); n.splice(n.indexOf(+over.dataset.t!) + (after ? 1 : 0), 0, g.i); return n.join() === b.join() ? b : n })
  }
  const up = () => { const g = drag.current; drag.current = null; if (g && !g.moved) set((b) => b.filter((x) => x !== g.i)) }
  return <div className="mt-3">
    <div ref={zone} className="flex min-h-[4.2rem] flex-wrap content-start gap-2 rounded-xl border-2 border-dashed border-line p-2">{built.map((i) => <button key={i} data-t={i} className={`tile ${isCl(tiles[i]) ? 'cl' : ''}`} onPointerDown={(e) => down(e, i)} onPointerMove={move} onPointerUp={up} onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); set((b) => b.filter((x) => x !== i)) } }}>{show(tiles[i])}</button>)}{!built.length && <span className="m p-2">Tap the words in order. Drag to rearrange.</span>}</div>
    <div className="mt-3 flex flex-wrap gap-2">{tiles.map((w, i) => <button key={i} disabled={built.includes(i)} className={`tile ${isCl(w) ? 'cl' : ''} ${built.includes(i) ? 'ghost' : ''}`} onClick={() => set((b) => [...b, i])}>{show(w)}</button>)}</div>
  </div>
}

/** Runs a list of drills. A missed one comes back once, right before the end. */
export function DrillRun({ make, n, ctx, lesson, onEnd, quiet, again = true, stop }: { stop?: string; make: (i: number) => Drill | undefined; n: number; ctx: string; lesson?: number; onEnd: (r: Outcome[]) => void; quiet?: boolean; again?: boolean }) {
  const [i, setI] = useState(0), out = useRef<Outcome[]>([]), extra = useRef<Drill[]>([]), [total, setTotal] = useState(n)
  const d = useMemo(() => (i < n ? make(i) : extra.current[i - n]), [i]) // eslint-disable-line
  useEffect(() => { if (!d) { if (i < total - 1) setI(i + 1); else onEnd(out.current) } }, [d]) // eslint-disable-line
  if (!d) return null
  return <div><div className="mb-4 flex items-center gap-3"><div className="flex-1"><Meter v={i / total} /></div><small className="m tabular-nums">{i + 1} / {total}</small></div>
    <DrillView key={i} d={d} ctx={ctx} lesson={lesson} quiet={quiet} last={i === total - 1 && (extra.current.length === 0 || i >= n)} onDone={(o) => {
      out.current.push(o); let t = total
      if (!o.ok && !quiet && again && i < n && extra.current.length < 4) { extra.current.push({ ...d, opts: d.opts ? [...d.opts].sort(() => Math.random() - 0.5) : undefined }); t = n + extra.current.length; setTotal(t) }
      if (i + 1 >= t) onEnd(out.current); else { setI(i + 1); scrollTo(0, 0) }
    }} />{stop && i > 3 && <button className="btn plain wide mt-2" onClick={() => onEnd(out.current)}>{stop}</button>}</div>
}
export const itemDrill = (it: { id: string; d: number; en: string; sr: Sr; alt?: string[]; note?: unknown }, point: string, work: string[]): Drill => ({ kind: 'type', point, d: Math.min(4, Math.max(1, it.d)) as 1, ask: 'Say it in Serbian', sr: it.sr, en: it.en, alt: it.alt, ans: it.sr.s, work, id: it.id })
