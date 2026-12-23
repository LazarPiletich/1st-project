import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { lx, lxFull, phrasebook } from '../data'
import { pack } from '../engine/analyse'
import { word, type Lemma } from '../engine/morph'
import { fold } from '../engine/translit'
import { addWord, db, set, useSettings } from '../store'
import { Btn, copy, Head, Icon, Sec, T, toast, useAsync } from '../ui/bits'
import { S, Say, Sr0 } from '../ui/S'
import { openLemma } from '../ui/WordPanel'
import type { Sr } from '../types'

const STOP = new Set('a an the to of is am are was were be do does did i you he she it we they my your his her our their me him them this that in on at for with and or not no have has had will would can could'.split(' '))
export function Translate() {
  const pb = useAsync(phrasebook, []) ?? [], [q, setQ] = useState(''), [cat, setCat] = useState(-1), s = useSettings(), [ai, setAi] = useState(''), saved = useLiveQuery(() => db.kv.where('k').startsWith('tr:').reverse().toArray(), []) ?? []
  const t = q.trim()
  const r = useMemo(() => {
    if (!t) return null
    lxFull(); const sr = pack(t, lx) as unknown as Sr & { unknown: string[] }, words = sr.k.filter((k) => /\p{L}/u.test(k[0])), knownN = words.filter((k) => k[1]).length
    const isSr = /[čćšžđ\u0400-\u04ff]/i.test(t) || knownN / Math.max(1, words.length) >= 0.6
    const f = fold(t), low = t.toLowerCase(), en = low.split(/[^a-z']+/).filter((w) => w.length > 2 && !STOP.has(w))
    const ph = pb.flatMap((c) => c.p).map((p) => { const e = p[0].toLowerCase(); let v = 0; if (e.includes(low)) v = 10; else if ([p[1], p[2], p[3]].some((x) => x && fold(x.s).includes(f))) v = 9; else v = en.filter((w) => new RegExp(`\\b${w}`).test(e)).length / Math.max(1, en.length) * 5; return { p, v } }).filter((x) => x.v > 2.4).sort((a, b) => b.v - a.v).slice(0, 5)
    const dict: { q: string; l: Lemma[] }[] = isSr ? [] : (en.length ? en : [low]).slice(0, 8).map((w) => { const st = w.replace(/(ing|ed|es|s)$/, ''); const hits = [...lx.lemmas.values()].map((l) => { const g = l.en.toLowerCase().split(/[;,]/).map((x) => x.replace(/^(to|a|the) /g, '').replace(/\(.*?\)/g, '').trim().replace(/^to /, '')); return { l, v: g.includes(w) ? 3 - g.indexOf(w) * 0.1 : g.includes(st) || g.includes(st + 'e') ? 2 : 0 } }).filter((x) => x.v).sort((a, b) => b.v - a.v || (a.l.rank ?? 9e9) - (b.l.rank ?? 9e9)).slice(0, 4).map((x) => x.l); return { q: w, l: hits } }).filter((x) => x.l.length)
    return { isSr, sr, ph, dict }
  }, [t, pb])
  const prompt = () => `You translate between English and standard Serbian (ekavian, Belgrade). I am a man learning Serbian with a good accent and shaky grammar.
TEXT:
${t}

If the text is English, give me: 1. the natural everyday Serbian, 2. a formal version with "vi", 3. what a friend would say in Belgrade. If it is Serbian, translate it naturally and tell me the register.
Then, for the first version, explain every case ending in one line each: the word, the case, and what asks for it. Then name the aspect of every verb and why. Latin script. No Croatian or Bosnian forms.`
  return <div><Head sr="Prevodilac" en="Translator" />
    <textarea className="in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type or paste, Serbian or English" aria-label="Text to translate or take apart" />
    {t && r && <div className="mt-3 space-y-3">
      {r.isSr && <div className="card"><h3 className="mb-1"><T sr="Rendgen" en="X-ray" /></h3><div className="flex items-start gap-1"><div className="flex-1"><S sr={r.sr} className="serif" /></div><Say text={r.sr.s} /></div><p className="m mt-2 text-[.95rem]">Tap a word for its meaning and its form.{r.sr.unknown.length > 0 && ` Not in the dictionary: ${[...new Set(r.sr.unknown)].join(', ')}.`}</p><div className="mt-2 flex flex-wrap gap-x-3">{r.sr.k.filter((k) => k[1] && lx.get(k[1])).map((k, i) => <span key={i} className="m text-[.92rem]"><b className="text-ink">{k[0]}</b> {lx.get(k[1] as string)!.en.split(/[;,(]/)[0]}</span>)}</div></div>}
      {r.ph.length > 0 && <div className="rows">{r.ph.map(({ p }, i) => <Phrase key={i} p={p} />)}</div>}
      {r.dict.length > 0 && <div className="card space-y-2">{r.dict.map((d) => <div key={d.q}><small className="m">{d.q}</small><div className="flex flex-wrap gap-2">{d.l.map((l) => <button key={l.id} className="chip" onClick={() => openLemma(l.id)}><b><Sr0 s={word(l.id)} /></b>{l.pos === 'v' && <span className="m">{l.asp === 'p' ? 'dot' : l.asp === 'i' ? 'line' : ''}</span>}</button>)}</div></div>)}</div>}
      {!r.isSr && !r.ph.length && !r.dict.length && <p className="m">Nothing in the built-in dictionary for this. Copy it out below.</p>}
      <div className="card space-y-2"><p>Whole sentences need a translator that thinks. This copies your text with instructions for any free AI chat. Paste the reply back and it is saved.</p><Btn go wide sr="Kopiraj" en="Copy for an AI chat" onClick={() => copy(prompt())} /><textarea className="in" value={ai} onChange={(e) => setAi(e.target.value)} placeholder="Paste the reply here" aria-label="Paste the AI reply" />{ai.trim() && <Btn wide sr="Sačuvaj" en="Save" onClick={async () => { await db.kv.put({ k: 'tr:' + Date.now(), v: { q: t, a: ai.trim() } }); setAi(''); toast('Saved below.') }} />}</div>
    </div>}
    <Sec sr="Fraze" en="Phrasebook"><div className="flex flex-wrap gap-2">{pb.map((c, i) => <button key={c.en} className="chip" aria-pressed={cat === i} onClick={() => setCat(cat === i ? -1 : i)}><T sr={c.sr} en={s.lang === 'both' ? '' : c.en} />{s.lang === 'both' && <small className="m">{c.en}</small>}</button>)}</div>{cat >= 0 && <div className="rows mt-3">{pb[cat].p.map((p, i) => <Phrase key={i} p={p} />)}</div>}</Sec>
    {saved.length > 0 && <Sec sr="Sačuvano" en="Saved translations"><div className="rows">{saved.map((x) => { const v = x.v as { q: string; a: string }; return <details key={x.k} className="px-4 py-1"><summary className="font-bold">{v.q.slice(0, 70)}</summary><p className="whitespace-pre-wrap pb-2">{v.a}</p><button className="btn plain" onClick={() => db.kv.delete(x.k)}>Remove</button></details> })}</div></Sec>}
    <Sec sr="Izgovor i pismo" en="Script"><button className="btn wide" onClick={() => set({ script: s.script === 'cyr' ? 'lat' : 'cyr' })}><Icon n="swap" /><T sr={s.script === 'cyr' ? 'Latinica' : 'Ćirilica'} en={s.script === 'cyr' ? 'Show Latin' : 'Show Cyrillic'} /></button></Sec></div>
}
function Phrase({ p }: { p: [string, Sr, Sr | 0, Sr | 0] }) {
  const v = [[p[1], ''], [p[2], 'formal'], [p[3], 'street']] as [Sr | 0, string][]
  return <div className="px-4 py-2.5"><div className="flex items-center justify-between"><p className="m text-[.95rem]">{p[0]}</p><button className="grid size-9 place-items-center text-navy" aria-label="Learn the words in this phrase" onClick={async () => { for (const k of p[1].k) if (k[1] && /^[navr]$/.test(lx.get(k[1])?.pos ?? '')) await addWord(k[1], { prio: 3, sent: p[1], en: p[0] }); toast('Its words are in your queue.') }}><Icon n="plus" s={18} /></button></div>{v.map(([x, t], i) => x && <div key={i} className="flex items-center gap-2"><div className="flex-1"><S sr={x} en={p[0]} /> {t && <span className={`tag ${t === 'street' ? 'o' : ''}`}>{t}</span>}</div><Say text={x.s} /></div>)}</div>
}
