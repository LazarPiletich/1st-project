import { useEffect, useRef, useState, type ReactNode } from 'react'
import { toCyr } from '../engine/translit'
import { useSettings } from '../store'

export const go = (h: string) => { location.hash = h }
export const back = () => (history.length > 1 ? history.back() : go('#/'))

/** Interface text. Serbian leads, English explains, and the toggle decides. */
export function T({ sr, en, block }: { sr: string; en: string; block?: boolean }) {
  const s = useSettings(), x = s.script === 'cyr' ? toCyr(sr) : sr
  if (s.lang === 'en') return <>{en}</>
  if (s.lang === 'sr') return <span lang="sr">{x}</span>
  if (!en) return <span lang="sr">{x}</span>
  return block ? <><span lang="sr">{x}</span><small className="m block">{en}</small></> : <><span lang="sr">{x}</span> <small className="font-normal opacity-75">{en}</small></>
}
export const Btn = ({ sr, en, go: g, wide, plain, ...p }: { sr: string; en: string; go?: boolean; wide?: boolean; plain?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) =>
  <button type="button" {...p} className={`btn ${g ? 'go' : ''} ${wide ? 'wide' : ''} ${plain ? 'plain' : ''} ${p.className ?? ''}`}><T sr={sr} en={en} /></button>
export const Head = ({ sr, en, right }: { sr: string; en: string; right?: ReactNode }) => {
  const s = useSettings()
  return <div className="mb-4 flex items-end justify-between gap-3"><h1>{s.lang === 'en' ? en : s.script === 'cyr' ? toCyr(sr) : sr}{s.lang === 'both' && <small className="m block font-sans text-[.95rem] font-normal">{en}</small>}</h1>{right}</div>
}
export const Sec = ({ sr, en, children, right }: { sr: string; en: string; children: ReactNode; right?: ReactNode }) => <section className="mt-7"><div className="mb-2 flex items-baseline justify-between gap-3"><h2><T sr={sr} en={en} /></h2>{right}</div>{children}</section>
export const Meter = ({ v }: { v: number }) => <div className="meter" role="progressbar" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${v * 100}%` }} /></div>

export function useAsync<X>(f: () => Promise<X>, deps: unknown[]): X | undefined {
  const [v, set] = useState<X>()
  useEffect(() => { let on = true; set(undefined); f().then((x) => on && set(x)); return () => { on = false } }, deps) // eslint-disable-line
  return v
}
let push: ((s: string) => void) | undefined
export const toast = (s: string) => push?.(s)
export function Toasts() {
  const [s, set] = useState(''); const t = useRef(0)
  useEffect(() => { push = (x) => { set(x); clearTimeout(t.current); t.current = window.setTimeout(() => set(''), 3200) }; let told = 0; const n = () => Date.now() - told > 6e4 && (told = Date.now()) && toast('No Serbian or Croatian voice found on this device. See Settings, Sound.'); addEventListener('no-voice', n); return () => removeEventListener('no-voice', n) }, [])
  return s ? <div className="toast" role="status">{s}</div> : null
}
/** Safari only copies if the clipboard call happens inside the tap, so text still being gathered is handed over as a promise. */
export async function copy(what: string | Promise<string>, ok = 'Copied. Paste it into your AI chat.') {
  try {
    if (typeof what === 'string') await navigator.clipboard.writeText(what)
    else await navigator.clipboard.write([new ClipboardItem({ 'text/plain': what.then((x) => new Blob([x], { type: 'text/plain' })) })])
    toast(ok)
  } catch { byHand(await what) }
}
/** When the browser refuses, show the text ready to copy instead of claiming it worked. */
function byHand(s: string) {
  const d = document.createElement('dialog'), t = document.createElement('textarea'), p = document.createElement('p'), b = document.createElement('button')
  d.className = 'byhand'; p.textContent = 'Your browser did not allow copying. Press and hold the text, Select All, Copy.'
  t.className = 'in'; t.readOnly = true; t.value = s; t.rows = 10; b.className = 'btn go wide'; b.textContent = 'Done'; b.onclick = () => d.close()
  d.append(p, t, b); d.onclose = () => d.remove(); document.body.append(d); d.showModal(); t.focus(); t.select()
}

const P: Record<string, string> = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', book: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14', pen: 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4', cards: 'M7 4h11a2 2 0 0 1 2 2v9M4 8h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z',
  grid: 'M12 3l4 4-4 4-4-4zM6 9.5l3.5 3.5L6 16.5 2.5 13zM18 9.5l3.5 3.5-3.5 3.5-3.5-3.5zM12 14l4 4-4 4-4-4z', table: 'M3 5h18v14H3zM3 10h18M9 5v14', talk: 'M4 5h16v11H11l-5 4v-4H4z', swap: 'M4 8h13l-3-3M20 16H7l3 3', chart: 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  play: 'M4 9v6h4l5 4V5L8 9zM16 9c1.5 1.5 1.5 4.500 0 6M18.500 6.500c3 3 3 8 0 11', gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100', mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4', x: 'M5 5l14 14M19 5L5 19', dia: 'M12 4l8 8-8 8-8-8z', next: 'M9 5l7 7-7 7', back: 'M15 5l-7 7 7 7', check: 'M4 12l5 6L20 6', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2', search: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L21 21', plus: 'M12 5v14M5 12h14', stop: 'M7 7h10v10H7z', cap: 'M2 9l10-5 10 5-10 5zM6 11.500V17c3 2.500 9 2.500 12 0v-5.500',
}
export const Icon = ({ n, s = 22 }: { n: keyof typeof P | string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d={P[n]} /></svg>
