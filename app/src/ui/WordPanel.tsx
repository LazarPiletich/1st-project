/** Tap any word: what it is, why it looks like that, and everything it could turn into. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { lx } from '../data'
import { CASE, CASES, caseOf, dictLine, reading, why } from '../engine/explain'
import { SPECS, CASE_POINTS } from '../engine/drills'
import { word, type Case, type Lemma } from '../engine/morph'
import { toCyr } from '../engine/translit'
import { addWord, db, set, useSettings } from '../store'
import type { Sr } from '../types'
import { Btn, go, Icon, T, toast } from './bits'
import { CaseSpan, S, Say } from './S'

type Open = { sr: Sr; i: number; en?: string } | null
let cur: Open = null
const subs = new Set<() => void>()
export function openWord(sr: Sr, i: number, en?: string) {
  cur = { sr, i, en }; subs.forEach((f) => f())
  const id = sr.k[i][1]; const l = id ? lx.get(id) : undefined
  if (l && /[navr]/.test(l.pos) && !/^\p{Lu}/u.test(l.id)) void addWord(l.id, { sent: sr, en, prio: 0 })
}
export const openLemma = (id: string) => { const l = lx.get(id); if (l) openWord({ s: word(id), k: [[word(id), id, lx.forms(id)[0]?.[1] ?? 0, 0]] }, 0) }
const close = () => { cur = null; subs.forEach((f) => f()) }

export function pointFor(sr: Sr, i: number): string | undefined {
  const k = sr.k[i], t = String(k[2] || ''), r = String(k[4] || '')
  const hit = Object.entries(SPECS).filter(([p, s]) => s.pick && !/^(case-all|nom-sg|order|formulas|preps-all|food|aspect$|clitic$)/.test(p) && s.pick(t, r, k, sr, i)).map((x) => x[0])
  const c = caseOf(t)
  return hit[0] ?? (c ? CASE_POINTS[c][0] : t.startsWith('v:') ? 'aspect' : undefined)
}

export function WordPanel() {
  const o = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => cur), s = useSettings()
  const ref = useRef<HTMLDivElement>(null), y = useRef(0), [alt, setAlt] = useState(0)
  useEffect(() => { setAlt(0); if (!o) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && close(); addEventListener('keydown', k); addEventListener('hashchange', close); ref.current?.scrollTo(0, 0); return () => { removeEventListener('keydown', k); removeEventListener('hashchange', close) } }, [o])
  if (!o) return null
  const k = o.sr.k[o.i], alts = [[k[1], k[2]] as [string, string], ...(k[6] || []).map((x) => x.split(' ') as [string, string])]
  const [lid, t] = alts[Math.min(alt, alts.length - 1)], l = lid ? lx.get(lid) : undefined
  const c = caseOf(t), y0 = alt === 0 ? why(o.sr, o.i, lx) : undefined, pt = pointFor(o.sr, o.i)
  const pair = l?.pair ? lx.get(l.pair) : undefined
  return <>
    <div className="scrim" onClick={close} />
    <div className="sheet" ref={ref} role="dialog" aria-label={k[0]} onTouchStart={(e) => { y.current = ref.current!.scrollTop <= 0 ? e.touches[0].clientY : 1e9 }} onTouchEnd={(e) => { if (e.changedTouches[0].clientY - y.current > 70) close() }}>
      <div className="grab" />
      <div className="flex items-start justify-between gap-2">
        <div><div className="font-read text-[2rem] leading-tight">{c ? <CaseSpan w={k[0]} end={alt === 0 ? k[3] ?? 0 : 0} c={c} cyr={s.script === 'cyr'} /> : s.script === 'cyr' ? toCyr(k[0]) : k[0]}</div>
          <div className="m font-read" lang="sr">{s.script === 'cyr' ? k[0] : toCyr(k[0])}</div></div>
        <div className="flex"><Say text={k[0]} /><button className="grid size-11 place-items-center" aria-label="Close" onClick={close}><Icon n="x" /></button></div>
      </div>
      {l && <>
        <p className="mt-2"><b>{word(l.id)}</b>, <span className="m">{dictLine(l)}</span>{pair && <span className="m">. Partner: <button className="font-bold text-navy underline" onClick={() => openLemma(pair.id)}>{word(pair.id)}</button> ({pair.asp === 'p' ? 'perfective' : 'imperfective'})</span>}</p>
        <p className="text-lg">{l.en}</p>
        <div className="mt-3 rounded-xl bg-sunk p-3">
          <p>{c && <span className={`c${c} mr-1 font-bold`} style={{ color: 'var(--c)' }}>{c}</span>}{reading(t, l)}</p>
          {y0 && <p className="mt-1">{y0.why}</p>}
          {y0?.not && <p className="m mt-1">{y0.not}</p>}
          {alts.length > 1 && <div className="mt-2"><p className="m text-[.92rem]">This spelling can be read in more than one way here:</p><div className="mt-1 flex flex-wrap gap-2">{alts.map((a, i) => <button key={i} className="chip" aria-pressed={i === alt} onClick={() => setAlt(i)}>{word(a[0])}, {reading(a[1])}</button>)}</div></div>}
        </div>
      </>}
      {!l && <p className="m mt-2">This word is not in the built-in dictionary, so there is nothing honest to say about its form.</p>}
      {o.sr.k.length > 1 && <div className="mt-3 flex items-start gap-1"><div className="flex-1"><S sr={o.sr} en={o.en} />{o.en && <p className="m">{o.en}</p>}</div><Say text={o.sr.s} /></div>}
      {l?.hr && s.variants && <p className="mt-3"><span className="tag o">HR/BS</span> <b>{l.hr}</b> <span className="m">Recognise it, do not say it in Belgrade.</span></p>}
      <div className="pairbtns mt-4 grid grid-cols-2 gap-2">
        {l && <Btn sr="Dodaj u reči" en="Learn it" onClick={async () => { await addWord(l.id, { sent: o.sr.k.length > 1 ? o.sr : undefined, en: o.en, prio: 5 }); toast(`${word(l.id)} is at the front of your queue.`) }} />}
        {pt && <Btn go sr="Vežbaj ovo" en="Drill this" onClick={() => { close(); go(`#/vezbe/${pt}`) }} />}
      </div>
      {l && /[napv]/.test(l.pos) && <details className="mt-3"><summary className="font-bold text-navy"><T sr="Svi oblici" en="All forms" /></summary><Paradigm l={l} hit={k[0]} /></details>}
      {c && <button className="btn plain mt-1" onClick={() => { set({ only: s.only === c ? '' : c, cases: true }); close() }}>{s.only === c ? 'Show all cases again' : `Show only the ${CASE[c].en} on this screen`}</button>}
    </div>
  </>
}

export function Paradigm({ l, hit }: { l: Lemma; hit?: string }) {
  const s = useSettings(), cy = s.script === 'cyr', fs = lx.forms(l.id), h = hit?.toLowerCase()
  const cell = (pre: string, c?: Case) => { const a = [...new Map(fs.filter((f) => f[1].startsWith(pre) && !f[1].endsWith('!')).map((f) => [f[0], f])).values()].slice(0, 2), sh = fs.filter((f) => f[1].startsWith(pre) && f[1].endsWith('!')).map((f) => f[0]); return <td className={a.some((f) => f[0].toLowerCase() === h) || sh.includes(h ?? '') ? 'hit' : ''}>{a.map((f, i) => <span key={i}>{i > 0 && ' / '}{c ? <CaseSpan w={f[0]} end={f[2]} c={c} cyr={cy} sup={false} /> : cy ? toCyr(f[0]) : f[0]}</span>)}{sh.length > 0 && <span className="m"> ({sh.map((x) => (cy ? toCyr(x) : x)).join(', ')})</span>}{!a.length && !sh.length && '–'}</td> }
  if (l.pos === 'v') {
    const P = ['1s', '2s', '3s', '1p', '2p', '3p'], N = ['ja', 'ti', 'on', 'mi', 'vi', 'oni']
    return <><table className="par"><tbody><tr><th /><th>sada</th><th>budućnost</th></tr>{P.map((p, i) => <tr key={p}><th>{N[i]}</th>{cell('v:p' + p)}{cell('v:f' + p)}</tr>)}</tbody></table>
      <table className="par mt-2"><tbody><tr><th>on, oni</th>{cell('v:lms')}{cell('v:lmp')}</tr><tr><th>ona, one</th>{cell('v:lfs')}{cell('v:lfp')}</tr><tr><th>ono, ona</th>{cell('v:lns')}{cell('v:lnp')}</tr><tr><th>ti! vi!</th>{cell('v:i2s')}{cell('v:i2p')}</tr></tbody></table></>
  }
  const g = l.pos === 'n' ? l.g! : ''
  if (l.pos === 'n' || /^(ja|ti|on|ona|ono|mi|vi|oni|sebe|ko|šta|neko|niko|nešto|ništa)$/.test(word(l.id))) return <table className="par"><tbody><tr><th /><th>jednina</th><th>množina</th></tr>{CASES.map((c) => <tr key={c}><th><b className={`c${c}`} style={{ color: 'var(--c)' }}>{c}</b> {CASE[c].q}</th>{cell(`${l.pos}:${c}s${g}`, c)}{cell(`${l.pos}:${c}p${g}`, c)}</tr>)}</tbody></table>
  const deg = l.pos === 'a' ? '1' : ''
  return <>{(['s', 'p'] as const).map((n) => <table className="par mb-2" key={n}><tbody><tr><th>{n === 's' ? 'jednina' : 'množina'}</th><th>m</th><th>f</th><th>n</th></tr>{CASES.map((c) => <tr key={c}><th><b className={`c${c}`} style={{ color: 'var(--c)' }}>{c}</b></th>{(['m', 'f', 'n'] as const).map((q) => <td key={q} style={{ padding: 0 }}><table><tbody><tr>{cell(`${l.pos}:${c}${n}${q}${deg}`, c)}</tr></tbody></table></td>)}</tr>)}</tbody></table>)}
    {l.pos === 'a' && lx.form(l.id, 'a:Nsm2') && <p className="m">{word(l.id)}, {lx.form(l.id, 'a:Nsm2')}, {lx.form(l.id, 'a:Nsm3')}</p>}</>
}
void db
