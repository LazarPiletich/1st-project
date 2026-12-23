import { describe, expect, it } from 'vitest'
import { readLexicon } from '../scripts/lex'
import { Lexicon } from '../src/engine/index'
import { analyse, pack } from '../src/engine/analyse'
import { check, cliticsOk } from '../src/engine/check'
import { cyrEnding, fold, shortcuts, toCyr, toLat } from '../src/engine/translit'
import type { Sr } from '../src/types'

const lx = new Lexicon(readLexicon())
const cases = (s: string) => analyse(s, lx).toks.map((t: any) => (/^[nap]:([NGDAVIL])/.exec(t.tag ?? t.t ?? '') ?? [])[1] ?? '').join('')

describe('case analysis, checked by hand', () => {
  it.each([
    ['Idem u prodavnicu.', 'A'], ['Sada sam u prodavnici.', 'L'], ['Žene piju kafu.', 'NA'], ['Vidim žene na ulici.', 'AL'],
    ['Pišem olovkom u svesku.', 'IA'], ['Majka voli sina.', 'NA'], ['Sina voli majka.', 'AN'], ['Ana, dođi ovamo!', 'V'],
    ['Kupio sam kilo jabuka i litar mleka.', 'AGAG'], ['Pomažem majci i ocu.', 'DD'], ['Bojim se pasa.', 'G'], ['Glava me boli.', 'NA'],
    ['Idemo kod bake na ručak.', 'GA'], ['Deca se igraju u dvorištu.', 'NL'],
  ])('%s', (s, want) => expect(cases(s)).toBe(want))
})
describe('script', () => {
  it('maps digraphs and exceptions', () => { expect(toCyr('Ljubav, njegov, džep')).toBe('Љубав, његов, џеп'); expect(toCyr('injekcija nadživeti')).toBe('инјекција надживети'); expect(toLat('Њујорк')).toBe('Njujork') })
  it('round-trips', () => { const s = 'Đorđe šeta čuvenim Beogradom, a ćerka jede džem.'; expect(toLat(toCyr(s))).toBe(s) })
  it('keeps the coloured ending right in Cyrillic', () => expect(cyrEnding('knjigom', 2)).toBe(2))
  it('types without a Serbian keyboard', () => { expect(shortcuts('cxovek sxesxir')).toBe('čovek šešir'); expect(fold('Šešir')).toBe(fold('sesir')) })
})
describe('answers', () => {
  const v = (input: string, right: string, alt?: string[]) => check(input, pack(right, lx) as unknown as Sr, alt, lx)
  it('accepts plain letters, dropped pronouns, Cyrillic and free order', () => {
    expect(v('zena cita knjigu', 'Žena čita knjigu.').ok).toBe(true); expect(v('Жена чита књигу', 'Žena čita knjigu.').ok).toBe(true)
    expect(v('u školi sam', 'Ja sam u školi.').ok).toBe(true); expect(v('Knjigu čita žena', 'Žena čita knjigu.').ok).toBe(true)
  })
  it('does not accept a preposition torn from its word', () => expect(v('školi sam u', 'Ja sam u školi.').ok).toBe(false))
  it('names the case', () => { const r = v('Vidim žena', 'Vidim ženu.'); expect(r.err).toBe('case'); expect(r.case).toBe('A') })
  it('names clitic order', () => { expect(v('sam mu ga dao', 'Dao sam mu ga.').err).toBe('clitic'); expect(v('dao sam ga mu', 'Dao sam mu ga.').err).toBe('clitic'); expect(cliticsOk(['dao', 'sam', 'mu', 'ga']).ok).toBe(true) })
  it('names aspect and gender', () => { expect(v('Pisao sam pismo', 'Napisao sam pismo.').err).toBe('aspect'); expect(v('Napisala sam pismo', 'Napisao sam pismo.').err).toBe('gender') })
})
