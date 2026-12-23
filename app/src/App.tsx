import { useEffect, useState } from 'react'
import { index } from './data'
import { set, settings, useSettings } from './store'
import { toCyr } from './engine/translit'
import { Icon, T, Toasts } from './ui/bits'
import { WordPanel } from './ui/WordPanel'
import { Home } from './screens/Home'
import { Course, Homework, LessonPage } from './screens/Lesson'
import { Reader, TextPage } from './screens/Reader'
import { Review, Words } from './screens/Words'
import { CaseMachine, DrillPage, Pocket, Practice } from './screens/Practice'
import { Talk, TalkPage } from './screens/Talk'
import { Translate } from './screens/Translate'
import { Grammar, GrammarPage } from './screens/Grammar'
import { Progress } from './screens/Progress'
import { Diagnostic, TestPage } from './screens/Test'
import { SettingsPage } from './screens/Settings'

const TABS: [string, string, string, string][] = [['', 'Učionica', 'Classroom', 'home'], ['citanka', 'Čitanka', 'Reader', 'book'], ['gramatika', 'Gramatika', 'Grammar', 'table'], ['reci', 'Reči', 'Words', 'cards'], ['vezbe', 'Vežbe', 'Drills', 'pen'], ['razgovor', 'Razgovor', 'Conversation', 'talk'], ['prevodilac', 'Prevodilac', 'Translator', 'swap'], ['napredak', 'Napredak', 'Progress', 'chart']]
const PARENT: Record<string, string> = { lekcija: '', kurs: '', domaci: '', test: '', dijagnostika: '', 'u-hodu': 'vezbe', masina: 'vezbe' }
const cycle = <X,>(a: X[], x: X) => a[(a.indexOf(x) + 1) % a.length]
const nextLang = () => set({ lang: cycle(['sr', 'both', 'en'] as const as ('sr' | 'both' | 'en')[], settings().lang) })
const nextScript = () => set({ script: cycle(['lat', 'cyr', 'both'] as ('lat' | 'cyr' | 'both')[], settings().script) })

function Screen({ r }: { r: string[] }) {
  const [a, b, c] = r, n = +b
  switch (a) {
    case '': return <Home />
    case 'kurs': return <Course />
    case 'lekcija': return n >= 1 && n <= 100 ? <LessonPage key={b} n={n} part={c} /> : <Course />
    case 'domaci': return n >= 1 && n <= 100 ? <Homework key={b} n={n} /> : <Course />
    case 'citanka': return b && index.texts.some((t) => t.id === b) ? <TextPage key={b} id={b} /> : <Reader />
    case 'gramatika': return b ? <GrammarPage key={b} id={b} /> : <Grammar />
    case 'reci': return b === 'ponavljanje' ? <Review /> : <Words />
    case 'vezbe': return b ? <DrillPage key={b} id={b} /> : <Practice />
    case 'masina': return <CaseMachine />
    case 'u-hodu': return <Pocket />
    case 'razgovor': return b ? <TalkPage key={b} id={b} /> : <Talk />
    case 'prevodilac': return <Translate />
    case 'napredak': return <Progress />
    case 'test': return <TestPage key={b} id={b} />
    case 'dijagnostika': return <Diagnostic />
    case 'podesavanja': return <SettingsPage />
    case 'vise': return <More />
  }
  return <Home />
}
function More() {
  return <div><h1 className="mb-4"><T sr="Sve" en="Everything" /></h1><div className="grid grid-cols-2 gap-2.5">{[...TABS.slice(1), ['masina', 'Mašina za padeže', 'Case machine', 'grid'], ['u-hodu', 'U hodu', 'Hands-free', 'play'], ['kurs', 'Kurs', 'All 100 lessons', 'cap'], ['dijagnostika', 'Gde stojim?', 'Placement test', 'search'], ['podesavanja', 'Podešavanja', 'Settings, backup', 'gear']].map(([h, a, b, i]) => <a key={h} href={`#/${h}`} className="card flex min-h-24 flex-col justify-between"><span className="text-navy"><Icon n={i} s={26} /></span><span className="leading-tight"><b><T sr={a} en={b} block /></b></span></a>)}</div></div>
}
const parse = () => decodeURIComponent(location.hash).replace(/^#\/?/, '').split('/')
export function App() {
  const [r, setR] = useState(parse), s = useSettings()
  useEffect(() => { const f = () => { setR(parse()); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => { const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || e.metaKey || e.ctrlKey || e.altKey) return; const x = e.key.toLowerCase(); if (x === 'l') nextLang(); else if (x === 's') nextScript(); else if (x === 'c') set({ cases: !settings().cases, only: '' }) }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])
  const tab = PARENT[r[0]] ?? r[0], tr = (x: string) => (s.script === 'cyr' ? toCyr(x) : x)
  const link = ([h, a, b, i]: string[], side?: boolean) => <a key={h} href={`#/${h}`} className={tab === h ? 'on' : ''} aria-current={tab === h ? 'page' : undefined}><Icon n={i} s={side ? 21 : 23} />{side ? <span>{s.lang === 'en' ? b : tr(a)}{s.lang === 'both' && <small>{b}</small>}</span> : <>{s.lang === 'en' ? b : tr(a)}{s.lang === 'both' && <small>{b}</small>}</>}</a>
  return <>
    <header className="bar"><div className="mx-auto flex items-center gap-1"><a href="#/" className="head flex min-h-11 flex-1 items-center text-[1.500rem] tracking-wide">{s.script === 'lat' ? 'MOJ SRPSKI' : 'МОЈ СРПСКИ'}</a>
      <button onClick={nextLang} aria-label={`Language on screen: ${s.lang === 'sr' ? 'Serbian' : s.lang === 'en' ? 'English' : 'Serbian and English'}. Tap to change.`} title="Language (L)" className="on2">{s.lang === 'sr' ? 'SR' : s.lang === 'en' ? 'EN' : 'SR+EN'}</button>
      <button onClick={nextScript} aria-label={`Script: ${s.script === 'lat' ? 'Latin' : s.script === 'cyr' ? 'Cyrillic' : 'both'}. Tap to change.`} title="Script (S)" className="on2" lang="sr">{s.script === 'lat' ? 'Lat' : s.script === 'cyr' ? 'Ћир' : 'Lat+Ћ'}</button>
      <button onClick={() => set({ cases: !s.cases, only: '' })} aria-pressed={s.cases} aria-label="Case colours" title="Case colours (C)" className={s.cases ? 'on2' : ''}><span className="flex gap-[3px]" data-theme="dark">{['N', 'G', 'D', 'A'].map((c) => <i key={c} className={`c${c} size-2 rotate-45 border`} style={{ background: s.cases ? 'var(--c)' : 'transparent', borderColor: s.cases ? 'var(--c)' : '#fff' }} />)}</span></button>
      <a href="#/podesavanja" aria-label="Settings" className="hidden size-11 place-items-center md:grid"><Icon n="gear" /></a></div></header>
    <nav className="side" aria-label="Sections">{TABS.map((t) => link(t, true))}<a href="#/podesavanja" className={tab === 'podesavanja' ? 'on' : ''}><Icon n="gear" s={21} /><span>{s.lang === 'en' ? 'Settings' : tr('Podešavanja')}{s.lang === 'both' && <small>Settings</small>}</span></a></nav>
    <main><Screen r={r} /></main>
    <nav className="nav" aria-label="Main">{[TABS[0], TABS[1], TABS[4], TABS[3]].map((t) => link(t))}<a href="#/vise" className={['vise', 'gramatika', 'razgovor', 'prevodilac', 'napredak', 'podesavanja'].includes(tab) ? 'on' : ''}><Icon n="grid" s={23} />{s.lang === 'en' ? 'More' : tr('Više')}{s.lang === 'both' && <small>More</small>}</a></nav>
    <WordPanel /><Toasts /></>
}
