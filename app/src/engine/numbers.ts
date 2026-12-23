/** Numbers and clock times in words. */
const U = ['nula', 'jedan', 'dva', 'tri', 'četiri', 'pet', 'šest', 'sedam', 'osam', 'devet', 'deset', 'jedanaest', 'dvanaest', 'trinaest', 'četrnaest', 'petnaest', 'šesnaest', 'sedamnaest', 'osamnaest', 'devetnaest']
const T = ['', '', 'dvadeset', 'trideset', 'četrdeset', 'pedeset', 'šezdeset', 'sedamdeset', 'osamdeset', 'devedeset']
const H = ['', 'sto', 'dvesta', 'trista', 'četiristo', 'petsto', 'šeststo', 'sedamsto', 'osamsto', 'devetsto']
export function num(n: number, g: 'm' | 'f' | 'n' = 'm'): string {
  if (n >= 1000) { const k = Math.floor(n / 1000), r = n % 1000; return ((k === 1 ? 'hiljadu' : `${num(k, 'f')} ${k % 10 >= 2 && k % 10 <= 4 && Math.floor(k % 100 / 10) !== 1 ? 'hiljade' : 'hiljada'}`) + (r ? ' ' + num(r, g) : '')) }
  if (n >= 100) return H[Math.floor(n / 100)] + (n % 100 ? ' ' + num(n % 100, g) : '')
  if (n >= 20) return T[Math.floor(n / 10)] + (n % 10 ? ' ' + num(n % 10, g) : '')
  if (n === 1) return { m: 'jedan', f: 'jedna', n: 'jedno' }[g]
  if (n === 2 && g === 'f') return 'dve'
  return U[n]
}
/** 1 → 's', 2-4 → 'c' counting form, 5+ and 11-14 → 'p' */
export const numClass = (n: number): 's' | 'c' | 'p' => { const t = n % 100, d = n % 10; return t >= 11 && t <= 14 ? 'p' : d === 1 ? 's' : d >= 2 && d <= 4 ? 'c' : 'p' }
export function clock(h: number, m: number): string[] {
  const s = numClass(h) === 's' ? 'sat' : numClass(h) === 'c' ? 'sata' : 'sati', nx = (h % 12) + 1
  if (m === 0) return [`${num(h)} ${s}`, num(h)]
  if (m === 30) return [`pola ${num(nx)}`, `${num(h)} i trideset`, `${num(h)} i po`]
  if (m < 30) return m === 15 ? [`${num(h)} i petnaest`, `${num(h)} i četvrt`] : [`${num(h)} i ${num(m)}`]
  return m === 45 ? [`petnaest do ${num(nx)}`, `${num(h)} i četrdeset pet`, `četvrt do ${num(nx)}`] : [`${num(60 - m)} do ${num(nx)}`, `${num(h)} i ${num(m)}`]
}
