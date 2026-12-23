/** Runs every generator many times and reports unknown words, empty generators and answers its own checker rejects. */
import fs from 'node:fs'
import { Lexicon } from '../src/engine/index'
import { gen, setCorpus, setLexicon, SPECS, examples, orderOk } from '../src/engine/drills'
import { check } from '../src/engine/check'
import { pack } from '../src/engine/analyse'
import { corpusOf } from '../src/engine/corpus'
const J = (f: string) => JSON.parse(fs.readFileSync(`src/data/${f}.json`, 'utf8'))
const t0 = performance.now(); const lx = new Lexicon(J('lexicon')); console.log('index', Math.round(performance.now() - t0), 'ms'); setLexicon(lx)
const lv = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1'].map((l) => J('level-' + l)); setCorpus(corpusOf(lv))
const show = process.argv[2], N = 60
const lessons = lv.flatMap((l: any) => l.lessons)
for (const p of Object.keys(SPECS)) {
  const seen = new Set<string>(); let none = 0; const bad: string[] = []
  for (const t of SPECS[p].tpl ?? []) for (let i = 0; i < 40; i++) { const [s, en, alt] = t(); for (const x of [s, ...(alt ?? [])]) { const u = pack(x, lx).unknown; if (u.length || /undefined|  |\s\./.test(x + en)) bad.push(`${x} = ${en} [${u}]`) } if (show === p && i < 6) console.log('  T', s, '=', en) }
  for (let i = 0; i < N; i++) {
    const d = gen(p); if (!d) { none++; continue } seen.add(d.kind)
    if (d.opts && d.kind !== 'build' && !d.opts.includes(d.ans)) bad.push('no answer in options ' + d.id)
    if (d.kind === 'type' && !check(d.ans, d.sr!, d.alt, lx).ok) bad.push('rejects own answer ' + d.ans)
    if (d.kind === 'build' && !orderOk(d.ans.replace(/[.,!?;:…]/g, '').split(/\s+/), d).ok) bad.push('build ' + d.ans)
    if (show === p && i < 14) console.log(JSON.stringify({ k: d.kind, ask: d.ask, big: d.big, sr: d.sr?.s, at: d.at !== undefined ? d.sr?.k[d.at][0] : undefined, en: d.en, o: d.opts, a: d.ans, w: d.work }))
  }
  if (!show) console.log(p.padEnd(16), String(examples(p).length).padStart(5), 'examples', [...seen].join(' '), none ? `EMPTY ${none}` : '', [...new Set(bad)].slice(0, 5).join(' ; '))
}
const miss = new Set(lessons.flatMap((l: any) => l.gen).filter((g: string) => g !== 'pairs' && !SPECS[g])); console.log('missing generators:', [...miss])
let rej = 0; for (const L of lessons) for (const it of L.items) for (const a of [it.sr.s, ...(it.alt ?? [])]) if (!check(a, it.sr, it.alt, lx).ok) { rej++; console.log('REJECT', a) } console.log('own answers rejected', rej)
