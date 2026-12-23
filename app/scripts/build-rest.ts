/** Second half of the content build: reader texts, dialogues, phrasebook, grammar pages, and every JSON file. */
import fs from 'node:fs'
import path from 'node:path'

export default function rest({ ann, lessons, open, out, problems, read, rich, root, texts }: any) {
  const lines = (f: string): string[] => read(f).split('\n').filter((l: string) => l.trim())
  const write = (f: string, o: unknown) => fs.writeFileSync(path.join(out, f), JSON.stringify(o))
  // reader texts
  let T: any = null
  for (const l of lines('texts.txt')) {
    if (l.startsWith('@ ')) {
      const [id, level, sr, en, kind] = l.slice(2).split('|')
      T = { id: `r-${id}`, level, kind, sr: ann(sr, `T:${id}`, true), en, lines: [], qs: [] }; texts.push(T)
    } else if (l.startsWith('>')) { const [who, sr, en] = l.slice(1).split('|'); T.lines.push({ ...(who ? { who } : {}), sr: ann(sr, `T:${T.id}`), en }) }
    else if (l.startsWith('q|')) { const f = l.split('|'); T.qs.push({ sr: ann(f[1], `T:${T.id}`), en: f[2], a: f.slice(3).map((x: string) => ann(x, `T:${T.id}`, true)) }) }
  }
  // dialogues
  const dialogues: any[] = []
  let D: any, N: any
  for (const l of lines('dialogues.txt')) {
    if (l.startsWith('@ ')) { const [id, level, sr, en, set, goal] = l.slice(2).split('|'); D = { id, level, sr: ann(sr, `D:${id}`, true), en, set, goal, nodes: {} }; dialogues.push(D) }
    else if (l.startsWith('n ')) { N = { say: [], opt: [] }; D.nodes[l.slice(2).trim()] = N }
    else if (l.startsWith('>')) { const [who, sr, en] = l.slice(1).split('|'); N.say.push(who ? { who, sr: ann(sr, `D:${D.id}`), en } : { en }) }
    else if (l.startsWith('* ')) { const [sr, en, reg, to] = l.slice(2).split('|'); N.opt.push({ sr: ann(sr, `D:${D.id}`), en, reg, to }) }
  }
  for (const d of dialogues) for (const [k, n] of Object.entries<any>(d.nodes)) for (const o of n.opt) if (o.to !== 'end' && !d.nodes[o.to]) problems.push(`D:${d.id}: node ${k} points to missing ${o.to}`)
  // phrasebook
  const phrases: any[] = []
  for (const l of lines('phrasebook.txt')) {
    if (l.startsWith('# ')) { const [sr, en] = l.slice(2).split('|'); phrases.push({ sr, en, p: [] }) }
    else { const [en, n, f, s] = l.replace('{?}', '').split('|'); phrases.at(-1).p.push([en, ann(n, 'P'), f ? ann(f, 'P') : 0, s ? ann(s, 'P', true) : 0]) }
  }
  // grammar pages
  const grammar: any[] = []
  for (const l of lines('grammar.txt')) {
    const f = l.split('|')
    if (l.startsWith('@ ')) grammar.push({ id: f[0].slice(2), kind: f[1], sr: f[2], en: f[3], idea: f[4], uses: [] })
    else if (f[0] === 'use') grammar.at(-1).uses.push({ h: f[1], b: rich(f[2], 'G'), sr: ann(f[3], 'G'), en: f[4] })
    else if (f[0] === 'trap') grammar.at(-1).trap = rich(f[1], 'G')
  }

  write('lexicon.json', open.map((l: any) => { const o: any = { ...l }; if (o.o && !Object.keys(o.o).length) delete o.o; for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o }))
  const len = (t: any) => t.lines.reduce((n: number, l: any) => n + l.sr.k.filter((k: any) => k[1]).length, 0)
  write('index.json', {
    lessons: lessons.map((L: any) => ({ n: L.n, id: L.id, level: L.level, sr: L.sr.s, en: L.en, can: L.can, field: L.field, items: L.items.length, words: L.words, cards: L.steps.filter((s: any) => s.k === 'card').map((s: any) => s.h) })),
    texts: texts.map((t: any) => ({ id: t.id, level: t.level, lesson: t.lesson, kind: t.kind, sr: t.sr.s, en: t.en, words: len(t) })),
  })
  for (const lv of ['A0', 'A1', 'A2', 'B1', 'B2', 'C1']) write(`level-${lv}.json`, { lessons: lessons.filter((l: any) => l.level === lv), texts: texts.filter((t: any) => t.level === lv) })
  write('gens.json', lessons.map((L: any) => L.gen.map((g: string) => (g === 'pairs' ? `pairs:${L.id}` : g))))
  write('dialogues.json', dialogues); write('phrasebook.json', phrases); write('grammar.json', grammar)

  // curriculum/syllabus.json, for people who want to read the plan as data
  const cur = path.join(root, 'curriculum'); fs.mkdirSync(cur, { recursive: true })
  fs.writeFileSync(path.join(cur, 'syllabus.json'), JSON.stringify(lessons.map((L: any) => ({ lesson: L.n, week: Math.ceil(L.n / 2), day: L.n % 2 ? 'Tuesday' : 'Thursday', level: L.level, titleSr: L.sr.s, titleEn: L.en, canDo: L.can, vocabularyField: L.field, words: L.words, drills: L.gen, items: L.items.length })), null, 1))
  console.log(`${texts.length} texts, ${texts.filter((t: any) => /A/.test(t.level)).length} before B1, ${dialogues.length} dialogues, ${phrases.reduce((n, c) => n + c.p.length, 0)} phrases, ${grammar.length} grammar pages`)
}
