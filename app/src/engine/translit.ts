/** Latin → Cyrillic and back. Serbian text is stored once, in Latin. */

const DIGRAPHS: Record<string, string> = { lj: 'љ', nj: 'њ', dž: 'џ' }
const SINGLE: Record<string, string> = {
  a: 'а', b: 'б', c: 'ц', č: 'ч', ć: 'ћ', d: 'д', đ: 'ђ', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и',
  j: 'ј', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', r: 'р', s: 'с', š: 'ш', t: 'т', u: 'у',
  v: 'в', z: 'з', ž: 'ж',
}
const BACK: Record<string, string> = Object.fromEntries([
  ...Object.entries(SINGLE).map(([a, b]) => [b, a]),
  ...Object.entries(DIGRAPHS).map(([a, b]) => [b, a]),
])

/**
 * Words where the two letters belong to different parts of the word, so they
 * stay two Cyrillic letters. "|" marks the seam. Matched at the start of a word.
 */
export const SEAMS = [
  'nad|živ', 'nad|žnj', 'nad|žup', 'od|žal', 'od|živ', 'od|žvak', 'pod|žanr', 'pod|žup', 'pred|život',
  'in|jekc', 'in|jekt', 'kon|jug', 'kon|junk', 'dis|junk', 'van|jezi', 'izvan|jezi', 'tan|jug', 'in|junkt',
]
const SEAM_RE = SEAMS.map((s) => {
  const [a, b] = s.split('|')
  return { re: new RegExp('(^|[^a-zčćšžđ])' + a + b, 'gi'), at: a.length }
})
/** Zero-width marker used to hold a seam open while converting. */
const HOLD = '\u0001'

export function toCyr(text: string): string {
  let s = text.normalize('NFC')
  for (const { re, at } of SEAM_RE) {
    s = s.replace(re, (m, pre: string) => m.slice(0, pre.length + at) + HOLD + m.slice(pre.length + at))
  }
  let out = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === HOLD) continue
    const two = (c + (s[i + 1] ?? '')).toLowerCase()
    if (DIGRAPHS[two]) {
      const cy = DIGRAPHS[two]
      out += c === c.toLowerCase() ? cy : cy.toUpperCase()
      i++
      continue
    }
    const one = SINGLE[c.toLowerCase()]
    out += one ? (c === c.toLowerCase() ? one : one.toUpperCase()) : c
  }
  return out
}

export function toLat(text: string): string {
  let out = ''
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    const l = BACK[c.toLowerCase()]
    if (!l) { out += c; continue }
    if (c === c.toLowerCase()) out += l
    else if (l.length === 1) out += l.toUpperCase()
    else {
      const next = text[i + 1]
      const caps = next && BACK[next.toLowerCase()] && next !== next.toLowerCase()
      out += caps ? l.toUpperCase() : l[0].toUpperCase() + l[1]
    }
  }
  return out
}

/** Split point of a word's ending, measured in Cyrillic letters. */
export function cyrEnding(word: string, latinEnding: number): number {
  return latinEnding ? toCyr(word.slice(word.length - latinEnding)).length : 0
}

/** Strip diacritics so "zelim", "želim" and "zxelim" can meet in the middle. */
export function fold(s: string): string {
  return toLat(s).toLowerCase().normalize('NFC')
    .replace(/[čć]/g, 'c').replace(/š/g, 's').replace(/ž/g, 'z').replace(/đ|dj/g, 'd')
}

/** US-keyboard shortcuts: cx→č, cy→ć, dj→đ, sx→š, zx→ž, dx→dž. */
export function shortcuts(s: string): string {
  const map: Record<string, string> = { cx: 'č', cy: 'ć', sx: 'š', zx: 'ž', dj: 'đ', dx: 'dž' }
  return s.replace(/cx|cy|sx|zx|dj|dx/gi, (m) => {
    const r = map[m.toLowerCase()]
    return m[0] === m[0].toLowerCase() ? r : r[0].toUpperCase() + r.slice(1)
  })
}
