/** Everything Serbian on screen goes through here: script, case colours, aspect lines, taps. */
import { useRef, useState, type ReactNode } from 'react'
import { cyrEnding, toCyr } from '../engine/translit'
import { caseOf, isClitic } from '../engine/explain'
import { lx } from '../data'
import { set, settings, useSettings } from '../store'
import { say } from '../audio'
import type { Case } from '../engine/morph'
import type { Rich, Sr, Tk } from '../types'
import { openWord } from './WordPanel'
import { Icon } from './bits'

/** The one place that turns a case into a colour. */
export function CaseSpan({ w, end, c, cyr, sup = true, className = '' }: { w: string; end: number; c: Case; cyr?: boolean; sup?: boolean; className?: string }) {
  const s = useSettings()
  const n = cyr ? cyrEnding(w, end) : end, x = cyr ? toCyr(w) : w
  const off = !s.cases, dim = s.cases && s.only && s.only !== c
  return <span className={`case c${c} ${off ? 'off' : ''} ${dim ? 'off dim' : ''} ${className}`}>{x.slice(0, x.length - n)}{n > 0 && <b>{x.slice(x.length - n)}</b>}{sup && <sup aria-label={c}>{c}</sup>}</span>
}

export interface SrProps { sr: Sr; en?: string; at?: number; fill?: ReactNode; tap?: ((i: number) => void) | false; picked?: Set<number>; className?: string; plain?: boolean; script?: 'lat' | 'cyr' }
function Line({ sr, en, at, fill, tap, picked, cyr, plain }: SrProps & { cyr: boolean }) {
  const s = useSettings(), pps = sr.p ?? []
  const one = (k: Tk, i: number) => {
    const [w, l, t, e] = k
    if (i === at) return <span key={i}>{gap(i)}<span className="blank" aria-label="blank">{fill ?? '\u00a0'}</span></span>
    const c = plain ? undefined : caseOf(t), lem = l && !plain ? lx.get(l) : undefined
    const asp = t && t.startsWith('v:') && !/^kaž/i.test(w) && lem?.pair && s.cases && !s.only && !isClitic(w, t) ? (lem.asp === 'i' ? 'imp' : lem.asp === 'p' ? 'perf' : '') : ''
    const body = c ? <CaseSpan w={w} end={e ?? 0} c={c} cyr={cyr} /> : <span className={`${asp} ${s.cases && s.only ? 'dim' : ''}`}>{cyr ? toCyr(w) : w}</span>
    if (!/[\p{L}\d]/u.test(w)) return <span key={i}>{gap(i)}{w}</span>
    return <span key={i}>{gap(i)}{tap === false || (!l && !tap) ? body : <span className={`w ${picked?.has(i) ? 'picked' : ''}`} onClick={(ev) => { ev.stopPropagation(); tap ? tap(i) : openWord(sr, i, en) }}>{body}</span>}</span>
  }
  const gap = (i: number) => (i === 0 || sr.k[i][5] || /^[„“(]$/.test(sr.k[i - 1][0]) && sr.k[i - 1][0] !== '“' ? '' : ' ')
  const out: ReactNode[] = []
  for (let i = 0; i < sr.k.length; i++) {
    const p = pps.find((x) => x[0] === i && x[1] > i)
    if (p && s.cases && !plain && (!s.only || s.only === p[2])) {
      const inner: ReactNode[] = []
      for (let j = p[0]; j <= p[1] && j < sr.k.length; j++) inner.push(one(sr.k[j], j))
      out.push(<span key={'p' + i}>{gap(i)}<span className={`pp c${p[2]}`}>{stripGap(inner)}</span></span>); i = p[1]
    } else out.push(one(sr.k[i], i))
  }
  return <>{out}</>
}
/** The space before a bracketed phrase belongs outside the bracket. */
const stripGap = (n: ReactNode[]) => { const [f, ...r] = n as React.ReactElement<{ children: ReactNode[] }>[]; const c = f.props.children; return [<span key="f">{(Array.isArray(c) ? c : [c]).slice(1)}</span>, ...r] }

/** A Serbian sentence in the chosen script. Swipe it sideways to change script. */
export function S({ className = '', ...p }: SrProps) {
  const s = useSettings(), x = useRef<[number, number] | null>(null)
  const script = p.script ?? s.script
  return <span className={`sr ${className}`} lang={script === 'cyr' ? 'sr-Cyrl' : 'sr-Latn'}
    onTouchStart={(e) => { const t = e.touches[0]; x.current = t.clientX > 30 && t.clientX < innerWidth - 30 ? [t.clientX, t.clientY] : null }}
    onTouchEnd={(e) => { if (!x.current || p.script) return; const t = e.changedTouches[0], dx = t.clientX - x.current[0], dy = t.clientY - x.current[1]; if (Math.abs(dx) > 60 && Math.abs(dy) < 30) { e.preventDefault(); set({ script: settings().script === 'cyr' ? 'lat' : 'cyr' }) } }}>
    <Line {...p} cyr={script === 'cyr'} />
    {script === 'both' && p.at === undefined && !p.tap && <span className="second" lang="sr-Cyrl">{toCyr(p.sr.s)}</span>}
  </span>
}

/** Text that mixes English with Serbian snippets. */
export const RichText = ({ b }: { b: Rich }) => <>{b.map((x, i) => (typeof x === 'string' ? <span key={i}>{x}</span> : <S key={i} sr={x} className="font-bold !text-[1em]" script={settings().script === 'cyr' ? 'cyr' : 'lat'} />))}</>

/** Sound button. Hold it for the slow version. */
export function Say({ text, big }: { text: string; big?: boolean }) {
  const t = useRef(0), slow = useRef(false)
  return <button type="button" aria-label="Play. Hold for slow." title="Tap to play, hold for slow" className={big ? 'grid size-20 place-items-center rounded-full bg-navy text-on' : 'grid size-11 shrink-0 place-items-center rounded-full text-navy'}
    onPointerDown={() => { slow.current = false; t.current = window.setTimeout(() => { slow.current = true; void say(text, true) }, 380) }}
    onPointerUp={() => clearTimeout(t.current)} onPointerLeave={() => clearTimeout(t.current)} onContextMenu={(e) => e.preventDefault()}
    onClick={(e) => { e.stopPropagation(); if (!slow.current) void say(text) }}><Icon n="play" s={big ? 34 : 22} /></button>
}

/** Serbian with its translation, following the language toggle: hidden parts open on tap. */
export function Pair({ sr, en, who, serif }: { sr: Sr; en: string; who?: string; serif?: boolean }) {
  const s = useSettings(), [open, setOpen] = useState(false)
  const hideEn = s.lang === 'sr' && !open, hideSr = s.lang === 'en' && !open
  return <div className="flex items-start gap-1 py-2">
    <div className="min-w-0 flex-1">
      {who && <div className="text-[.82rem] font-bold text-mute">{s.script === 'cyr' ? toCyr(who) : who}</div>}
      {s.lang === 'en' && <div>{en}</div>}
      <div className={hideSr ? 'hide-en' : ''} onClickCapture={hideSr ? (e) => { e.stopPropagation(); setOpen(true) } : undefined}><S sr={sr} en={en} className={serif ? 'serif' : ''} /></div>
      {s.lang !== 'en' && <div className={`text-[.95rem] text-mute ${hideEn ? 'hide-en' : ''}`} onClick={() => setOpen(true)} role={hideEn ? 'button' : undefined} aria-label={hideEn ? 'Show translation' : undefined}>{en}</div>}
    </div>
    <Say text={sr.s} />
  </div>
}
export const Sr0 = ({ s: x }: { s: string }) => { const s = useSettings(); return <span lang="sr">{s.script === 'cyr' ? toCyr(x) : x}</span> }
