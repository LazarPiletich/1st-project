/** QA only: compares every generated form with an external tagged dictionary (not shipped). */
import fs from 'node:fs'
import { readLexicon } from './lex'
import { forms, word } from '../src/engine/morph'
import { toCyr } from '../src/engine/translit'
const lex = readLexicon()
const want = new Map<string, Set<string>>()
const ids = new Set(lex.map((l) => toCyr(word(l.id))))
const { createInterface } = await import('node:readline')
for await (const line of createInterface({ input: fs.createReadStream(process.argv[2]) })) {
  const [f, l, t] = line.split('\t')
  if (!ids.has(l)) continue
  const p = t.split(':')
  let tag = ''
  const num = (x: string) => (x === '0J' ? 's' : 'p')
  const C: Record<string, string> = { NO: 'N', GE: 'G', DA: 'D', AK: 'A', VO: 'V', IN: 'I', IS: 'I', LO: 'L' }
  if (p[0] === 'IM') tag = 'n:' + C[p[4].slice(0, 2)] + num(p[3])
  else if (p[0] === 'PR' && p[1] !== 'PC') tag = 'a:' + C[p[5].slice(0, 2)] + num(p[4]) + ({ MU: 'm', ZE: 'f', SR: 'n' } as any)[p[3]] + ({ PO: 1, KM: 2, KP: 2, SU: 3 } as any)[p[2]]
  else if (p[0] === 'GL') {
    const m: any = { PZ: 'p', AO: 'o', FU: 'f', IP: 'i', IM: 'm' }
    if (m[p[2]]) tag = 'v:' + m[p[2]] + p[3][0] + (p[4].startsWith('0J') ? 's' : 'p')
    else if (p[2] === 'RA') tag = 'v:l' + ({ MU: 'm', ZE: 'f', SR: 'n' } as any)[p[5].slice(0, 2)] + (p[4] === '0J' ? 's' : 'p')
    else if (p[2] === 'INJ') tag = 'v:n'
  } else if (p[0] === 'PL') tag = p[1] === 'PPA' || p[1] === 'PPS' ? 'v:g' : 'v:h'
  else if (p[0] === 'PR') tag = 't:' + C[p[6]?.slice(0, 2)] + num(p[5]) + ({ MU: 'm', ZE: 'f', SR: 'n' } as any)[p[4]]
  const key = l + '|' + tag
  if (!want.has(key)) want.set(key, new Set())
  want.get(key)!.add(f.normalize('NFC').replace(/[âȃ]/g, 'а'))
}
const have = new Set([...want.keys()].map((k) => k.split('|')[0]))
let ok = 0, bad = 0
const miss: string[] = []
for (const l of lex) {
  if (!'nva'.includes(l.pos)) continue
  const c = toCyr(word(l.id))
  if (!have.has(c)) { miss.push(l.id); continue }
  const errs: string[] = []
  for (const [f, t] of forms(l)) {
    const tag = l.pos === 'n' ? t.slice(0, 4) : t.replace(/^t:(...).*/, 't:$1')
    const w = want.get(c + '|' + tag)
    if (!w) continue
    if (w.has(toCyr(f))) ok++
    else { bad++; errs.push(`${t} ${f}≠${[...w].slice(0, 3).join('/')}`) }
  }
  if (errs.length) console.log(l.id + '(' + l.pos + '): ' + errs.slice(0, 5).join('; ') + (errs.length > 5 ? ` +${errs.length - 5}` : ''))
}
console.log({ ok, bad }); console.log('no entry:', miss.join(' '))
