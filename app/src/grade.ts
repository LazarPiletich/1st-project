/** Everything an AI chat needs to grade him, ready to paste. No key, no server, no cost. */
import { SPECS } from './engine/drills'
import { db } from './store'

const ERR: Record<string, string> = { case: 'case endings', clitic: 'clitic order', aspect: 'verb aspect', gender: 'gender agreement (including his own past tense)', number: 'singular and plural', person: 'verb endings', spelling: 'spelling', word: 'word choice', missing: 'missing words', extra: 'extra words', variant: 'Croatian or Bosnian words in Serbian', order: 'word order' }
export const ERR_POINT: Record<string, string> = { case: 'case-all', clitic: 'clitic-stack', aspect: 'aspect', gender: 'past-me', number: 'num-mix', person: 'pres-em', variant: 'variants', order: 'order', spelling: 'spell', word: 'order', missing: 'clitic', extra: 'order' }
export const errName = (e: string) => ERR[e] ?? e
export async function topErrors(n = 5, days = 45): Promise<{ err: string; cas?: string; n: number; eg: { given: string; want: string }[] }[]> {
  const rows = await db.answers.where('ts').above(Date.now() - days * 864e5).filter((a) => !a.ok && !!a.err && !!a.given).toArray(), m = new Map<string, { err: string; cas?: string; n: number; eg: { given: string; want: string }[] }>()
  for (const a of rows) { const k = a.err === 'case' ? `case:${a.cas ?? ''}` : a.err!; const x = m.get(k) ?? { err: a.err!, cas: a.err === 'case' ? a.cas : undefined, n: 0, eg: [] }; x.n++; x.eg = [...x.eg, { given: a.given!, want: a.want ?? '' }].slice(-3); m.set(k, x) }
  return [...m.values()].sort((a, b) => b.n - a.n).slice(0, n)
}
export async function gradingText(o: { task: string; answer: string; level: string; model?: string }) {
  const errs = await topErrors(5), ap = (await db.kv.where('k').startsWith('appeal:').toArray()).slice(-5).map((x) => x.v as { en: string; got: string; want: string })
  return `You are a strict but kind teacher of standard Serbian (ekavian, Belgrade). I grew up hearing Serbian, I speak with a good accent, and my grammar is shaky. I am a man. My level is ${o.level}. Please grade what I wrote.

TASK
${o.task}
${o.model ? `\nMODEL ANSWER (one of many good ones)\n${o.model}\n` : ''}
MY ANSWER
${o.answer}
${errs.length ? `\nMY USUAL MISTAKES, LOOK FOR THESE FIRST\n${errs.map((e, i) => `${i + 1}. ${errName(e.err)}${e.cas ? ` (${e.cas})` : ''}`).join('\n')}\n` : ''}${ap.length ? `\nI ALSO THINK THESE WERE RIGHT, PLEASE SAY WHETHER THEY ARE\n${ap.map((a) => `English: ${a.en}\nMine: ${a.got}\nExpected: ${a.want}`).join('\n\n')}\n` : ''}
PLEASE ANSWER LIKE THIS
1. First line exactly: SCORE: a number from 0 to 100
2. My text corrected, changing only what is wrong.
3. Every mistake: what I wrote, what it should be, and why in one plain sentence. Name the case and what asks for it.
4. The one thing to practise next.
Do not use Croatian or Bosnian forms. If I used one, tell me the Serbian word.`
}
export const scoreIn = (t: string) => { const m = /score\D{0,6}(\d{1,3})/i.exec(t); return m ? Math.min(100, +m[1]) : undefined }
export async function roleplay(topic: string, level: string) {
  const errs = await topErrors(5)
  return `Let's have a spoken-style conversation in standard Serbian (ekavian, Belgrade, Latin script). You play the other person. Topic: ${topic}. My level is ${level}. I am a man.
Rules: write one or two short sentences at a time, then wait for me. Stay in the role. Use the natural Serbian people speak in Belgrade. When I make a mistake, finish your line first, then add one line in brackets with my sentence corrected. ${errs.length ? `I often get these wrong, so steer the talk so that I need them: ${errs.map((e) => errName(e.err) + (e.cas ? ' ' + e.cas : '')).join(', ')}. ` : ''}After ten turns, stop and list my three most important mistakes in English.`
}
export const pointName = (id: string) => SPECS[id]?.en ?? id.replace(/^pairs:.*/, 'Words of the lesson').replace(/^case:/, 'Case ')
