/** Pronouns, auxiliaries, numerals, prepositions: irregular, finite, written by hand. */
import { adjForms, type Case, type Form, type Lemma } from './morph'

const pron: Record<string, { en: string; f: string }> = {
  // case+number+gender=form(/variants); clitics are marked with "!"
  ja: { en: 'I', f: 'Ns=ja Gs=mene/me! Ds=meni/mi! As=mene/me! Is=mnom/mnome Ls=meni' },
  ti: { en: 'you (one person, familiar)', f: 'Ns=ti Vs=ti Gs=tebe/te! Ds=tebi/ti! As=tebe/te! Is=tobom Ls=tebi' },
  on: { en: 'he; it', f: 'Nsm=on Gsm=njega/ga! Dsm=njemu/mu! Asm=njega/ga!/nj Ism=njim/njime Lsm=njemu/njem' },
  ono: { en: 'it', f: 'Nsn=ono Gsn=njega/ga! Dsn=njemu/mu! Asn=njega/ga! Isn=njim/njime Lsn=njemu' },
  ona: { en: 'she; it', f: 'Nsf=ona Gsf=nje/je! Dsf=njoj/joj! Asf=nju/je!/ju! Isf=njom/njome Lsf=njoj' },
  mi: { en: 'we', f: 'Np=mi Gp=nas/nas! Dp=nama/nam! Ap=nas/nas! Ip=nama Lp=nama' },
  vi: { en: 'you (plural, or one person politely)', f: 'Np=vi Vp=vi Gp=vas/vas! Dp=vama/vam! Ap=vas/vas! Ip=vama Lp=vama' },
  oni: { en: 'they', f: 'Npm=oni Npf=one Npn=ona Gp=njih/ih! Dp=njima/im! Ap=njih/ih! Ip=njima Lp=njima' },
  sebe: { en: 'oneself', f: 'Gs=sebe Ds=sebi/si! As=sebe Is=sobom Ls=sebi' },
  ko: { en: 'who', f: 'Nsm=ko Gsm=koga/kog Dsm=kome/kom Asm=koga/kog Ism=kim/kime Lsm=kome/kom' },
  neko: { en: 'someone', f: 'Nsm=neko Gsm=nekoga/nekog Dsm=nekome/nekom Asm=nekoga/nekog Ism=nekim/nekime Lsm=nekome/nekom' },
  niko: { en: 'nobody', f: 'Nsm=niko Gsm=nikoga/nikog Dsm=nikome/nikom Asm=nikoga/nikog Ism=nikim/nikime Lsm=nikome/nikom' },
  svako: { en: 'everyone', f: 'Nsm=svako Gsm=svakoga/svakog Dsm=svakome/svakom Asm=svakoga/svakog Ism=svakim Lsm=svakome/svakom' },
  iko: { en: 'anyone', f: 'Nsm=iko Gsm=ikoga/ikog Dsm=ikome/ikom Asm=ikoga/ikog Ism=ikim Lsm=ikome/ikom' },
  šta: { en: 'what', f: 'Nsn=šta Gsn=čega Dsn=čemu Asn=šta Isn=čim/čime Lsn=čemu' },
  nešto: { en: 'something', f: 'Nsn=nešto Gsn=nečega/nečeg Dsn=nečemu Asn=nešto Isn=nečim/nečime Lsn=nečemu' },
  ništa: { en: 'nothing', f: 'Nsn=ništa Gsn=ničega/ničeg Dsn=ničemu Asn=ništa Isn=ničim/ničime Lsn=ničemu' },
  išta: { en: 'anything', f: 'Nsn=išta Gsn=ičega/ičeg Dsn=ičemu Asn=išta Isn=ičim Lsn=ičemu' },
}

// adjective-like pronouns: id | masculine | stem | soft | English | contracted stem (moj → mog)
const adjp: [string, string, string, 0 | 1, string, string?][] = [
  ['ovaj', 'ovaj', 'ov', 0, 'this'], ['taj', 'taj', 't', 0, 'that (near you)'], ['onaj', 'onaj', 'on', 0, 'that (over there)'],
  ['moj', 'moj', 'moj', 1, 'my', 'm'], ['tvoj', 'tvoj', 'tvoj', 1, 'your', 'tv'], ['svoj', 'svoj', 'svoj', 1, "one's own", 'sv'],
  ['naš', 'naš', 'naš', 1, 'our'], ['vaš', 'vaš', 'vaš', 1, 'your (plural or polite)'],
  ['njegov', 'njegov', 'njegov', 0, 'his'], ['njen', 'njen', 'njen', 0, 'her'], ['njihov', 'njihov', 'njihov', 0, 'their'],
  ['koji', 'koji', 'koj', 1, 'which, who, that', 'k'], ['čiji', 'čiji', 'čij', 1, 'whose'],
  ['kakav', 'kakav', 'kakv', 0, 'what kind of'], ['takav', 'takav', 'takv', 0, 'such, that kind of'],
  ['ovakav', 'ovakav', 'ovakv', 0, 'this kind of'], ['onakav', 'onakav', 'onakv', 0, 'that kind of'],
  ['nekakav', 'nekakav', 'nekakv', 0, 'some kind of'], ['nikakav', 'nikakav', 'nikakv', 0, 'no kind of'],
  ['neki', 'neki', 'nek', 0, 'some'], ['svaki', 'svaki', 'svak', 0, 'every'], ['nijedan', 'nijedan', 'nijedn', 0, 'not one'],
  ['jedan', 'jedan', 'jedn', 0, 'one; a'], ['sam#2', 'sam', 'sam', 0, 'alone; oneself'], ['ičiji', 'ičiji', 'ičij', 1, "anyone's"],
  ['nečiji', 'nečiji', 'nečij', 1, "someone's"], ['ničiji', 'ničiji', 'ničij', 1, "nobody's"], ['ma koji', 'makoji', 'makoj', 1, 'any'],
  ['bilo koji', 'bilokoji', 'bilokoj', 1, 'any'], ['poneki', 'poneki', 'ponek', 0, 'the occasional'], ['kolik', 'kolik', 'kolik', 0, 'how big'], ['ovolik', 'ovolik', 'ovolik', 0, 'this big'], ['tolik', 'tolik', 'tolik', 0, 'so big'],
]

const conj = (o: Record<string, string>): Form[] =>
  Object.entries(o).flatMap(([t, f]) => f.split('/').map((x) => [x.replace('!', ''), 'v:' + t + (x.endsWith('!') ? '!' : ''), 0] as Form))

const lpart = (st: string, m: string): Record<string, string> => ({ lms: m, lfs: st + 'a', lns: st + 'o', lmp: st + 'i', lfp: st + 'e', lnp: st + 'a' })

const irregularVerbs: { l: Lemma; f: Form[] }[] = [
  {
    l: { id: 'biti', pos: 'v', en: 'to be', asp: 'i', pr: 'jesam', o: {} },
    f: conj({
      n: 'biti', p1s: 'sam!/jesam', p2s: 'si!/jesi', p3s: 'je!/jeste/jest', p1p: 'smo!/jesmo', p2p: 'ste!/jeste', p3p: 'su!/jesu',
      N1s: 'nisam', N2s: 'nisi', N3s: 'nije', N1p: 'nismo', N2p: 'niste', N3p: 'nisu',
      b1s: 'budem', b2s: 'budeš', b3s: 'bude', b1p: 'budemo', b2p: 'budete', b3p: 'budu', i2s: 'budi', i1p: 'budimo', i2p: 'budite',
      c1s: 'bih!', c2s: 'bi!', c3s: 'bi!', c1p: 'bismo!', c2p: 'biste!', c3p: 'bi!',
      f1s: 'biću', f2s: 'bićeš', f3s: 'biće', f1p: 'bićemo', f2p: 'bićete', f3p: 'biće',
      m1s: 'bejah/beh', m2s: 'bejaše/beše', m3s: 'bejaše/beše', m1p: 'bejasmo/besmo', m2p: 'bejaste/beste', m3p: 'bejahu/behu',
      o1s: 'bih', o3s: 'bi', o3p: 'biše', g: 'budući', h: 'bivši', ...lpart('bil', 'bio'),
    }),
  },
  {
    l: { id: 'hteti', pos: 'v', en: 'to want', asp: 'b', pr: 'hoću', gov: 'A', o: {} },
    f: conj({
      n: 'hteti', p1s: 'ću!/hoću', p2s: 'ćeš!/hoćeš', p3s: 'će!/hoće', p1p: 'ćemo!/hoćemo', p2p: 'ćete!/hoćete', p3p: 'će!/hoće',
      N1s: 'neću', N2s: 'nećeš', N3s: 'neće', N1p: 'nećemo', N2p: 'nećete', N3p: 'neće', h: 'htevši', o1s: 'htedoh', o3s: 'htede', o1p: 'htedosmo', o3p: 'htedoše',
      ...lpart('htel', 'hteo'),
    }),
  },
  {
    l: { id: 'imati', pos: 'v', en: 'to have', asp: 'i', pr: 'imam', gov: 'A', o: {} },
    f: conj({ n: 'imati', p1s: 'imam', p2s: 'imaš', p3s: 'ima', p1p: 'imamo', p2p: 'imate', p3p: 'imaju', i2s: 'imaj', i1p: 'imajmo', i2p: 'imajte', g: 'imajući', f1s: 'imaću', f2s: 'imaćeš', f3s: 'imaće', f1p: 'imaćemo', f2p: 'imaćete', f3p: 'imaće', o3s: 'imade', m3s: 'imaše', ...lpart('imal', 'imao') }),
  },
  {
    l: { id: 'nemati', pos: 'v', en: 'to not have', asp: 'i', pr: 'nemam', gov: 'A', o: {} },
    f: conj({ n: 'nemati', p1s: 'nemam', p2s: 'nemaš', p3s: 'nema', p1p: 'nemamo', p2p: 'nemate', p3p: 'nemaju', g: 'nemajući', ...lpart('nemal', 'nemao') }),
  },
  {
    l: { id: 'moći', pos: 'v', en: 'can, to be able', asp: 'b', pr: 'mogu', o: {} },
    f: conj({ n: 'moći', p1s: 'mogu', p2s: 'možeš', p3s: 'može', p1p: 'možemo', p2p: 'možete', p3p: 'mogu', g: 'mogući', o1s: 'mogoh', o3s: 'može', o3p: 'mogoše', ...lpart('mogl', 'mogao') }),
  },
]

const n234 = (id: string, en: string, f: string): { l: Lemma; f: Form[] } => ({
  l: { id, pos: 'u', en },
  f: f.split(' ').flatMap((p) => { const [t, x] = p.split('='); return x.split('/').map((w) => [w, 'u:' + t, 0] as Form) }),
})
const numerals = [
  n234('dva', 'two', 'm=dva n=dva f=dve Gm=dvaju Gf=dveju Im=dvama If=dvema'),
  n234('oba', 'both', 'm=oba n=oba f=obe Gf=obeju If=obema'),
  n234('tri', 'three', 'x=tri G=triju I=trima'),
  n234('četiri', 'four', 'x=četiri G=četiriju'),
  n234('dvoje', 'two (mixed group)', 'k=dvoje'), n234('troje', 'three (mixed group)', 'k=troje'), n234('četvoro', 'four (mixed group)', 'k=četvoro'),
  n234('obojica', 'both (men)', 'k=obojica'), n234('dvojica', 'two (men)', 'k=dvojica'), n234('trojica', 'three (men)', 'k=trojica'),
  n234('petoro', 'five (mixed group)', 'k=petoro'), n234('šestoro', 'six (mixed group)', 'k=šestoro'), n234('oboje', 'both (mixed pair)', 'k=oboje'),
  ...('nula:zero pet:five šest:six sedam:seven osam:eight devet:nine deset:ten jedanaest:eleven dvanaest:twelve trinaest:thirteen ' +
    'četrnaest:fourteen petnaest:fifteen šesnaest:sixteen sedamnaest:seventeen osamnaest:eighteen devetnaest:nineteen dvadeset:twenty ' +
    'trideset:thirty četrdeset:forty pedeset:fifty šezdeset:sixty sedamdeset:seventy osamdeset:eighty devedeset:ninety sto:a_hundred ' +
    'dvesta:two_hundred trista:three_hundred četiristo:four_hundred petsto:five_hundred šeststo:six_hundred sedamsto:seven_hundred osamsto:eight_hundred devetsto:nine_hundred')
    .split(' ').map((x) => { const [a, b] = x.split(':'); return n234(a === 'sto' ? 'sto#2' : a, b.replace('_', ' '), '5=' + a) }),
]

/** Preposition → the cases it can take, with the meaning that selects each one. */
export const PREPS: Record<string, { en: string; g: Partial<Record<Case, string>> }> = {
  u: { en: 'in; into', g: { A: 'motion: into a place, or a time', L: 'location: already inside' } },
  na: { en: 'on; onto; at', g: { A: 'motion: onto or to a place', L: 'location: already on or at it' } },
  o: { en: 'about', g: { L: 'the topic you talk or think about', A: 'contact against something' } },
  po: { en: 'around; by; for', g: { L: 'moving over a surface, or "according to"', A: 'going to fetch something, or price per piece' } },
  pri: { en: 'at; near; while', g: { L: 'closeness or circumstance' } },
  prema: { en: 'towards; according to', g: { D: 'direction or attitude towards' } },
  k: { en: 'to, towards (a person)', g: { D: 'movement towards' } }, ka: { en: 'to, towards', g: { D: 'movement towards' } },
  uprkos: { en: 'despite', g: { D: 'despite' } }, zahvaljujući: { en: 'thanks to', g: { D: 'thanks to' } }, nasuprot: { en: 'opposite', g: { D: 'opposite' } },
  od: { en: 'from; of; than', g: { G: 'source, material or comparison' } }, do: { en: 'to, until; next to', g: { G: 'limit or closeness' } },
  iz: { en: 'out of, from', g: { G: 'coming from inside' } }, bez: { en: 'without', g: { G: 'absence' } },
  kod: { en: "at someone's place; near", g: { G: "at a person's place" } }, posle: { en: 'after', g: { G: 'after' } }, pre: { en: 'before; ago', g: { G: 'before, ago' } },
  zbog: { en: 'because of', g: { G: 'cause' } }, oko: { en: 'around; about', g: { G: 'around' } }, ispred: { en: 'in front of', g: { G: 'position' } },
  iza: { en: 'behind', g: { G: 'position' } }, ispod: { en: 'under', g: { G: 'position' } }, iznad: { en: 'above', g: { G: 'position' } },
  pored: { en: 'next to; besides', g: { G: 'position' } }, kraj: { en: 'beside', g: { G: 'position' } }, blizu: { en: 'near', g: { G: 'closeness' } },
  između: { en: 'between', g: { G: 'position' } }, protiv: { en: 'against', g: { G: 'opposition' } }, umesto: { en: 'instead of', g: { G: 'replacement' } },
  tokom: { en: 'during', g: { G: 'duration' } }, preko: { en: 'across; via; over', g: { G: 'crossing' } }, duž: { en: 'along', g: { G: 'along' } },
  osim: { en: 'except', g: { G: 'exception' } }, sem: { en: 'except', g: { G: 'exception' } }, usred: { en: 'in the middle of', g: { G: 'position' } }, nakon: { en: 'after', g: { G: 'after' } },
  van: { en: 'outside', g: { G: 'position' } }, povodom: { en: 'on the occasion of', g: { G: 'occasion' } }, radi: { en: 'for the sake of', g: { G: 'purpose' } },
  putem: { en: 'by means of', g: { G: 'means' } }, pomoću: { en: 'with the help of', g: { G: 'means' } }, poput: { en: 'like', g: { G: 'likeness' } }, prilikom: { en: 'on the occasion of', g: { G: 'occasion' } },
  usled: { en: 'owing to', g: { G: 'cause' } }, unutar: { en: 'inside', g: { G: 'position' } }, izvan: { en: 'outside', g: { G: 'position' } }, mimo: { en: 'past; contrary to', g: { G: 'passing by' } }, čim: { en: '', g: {} }, 
  s: { en: 'with; off, from', g: { I: 'company', G: 'down from, off' } }, sa: { en: 'with; off, from', g: { I: 'company', G: 'down from, off' } },
  pod: { en: 'under', g: { I: 'location under', A: 'motion to under' } }, nad: { en: 'above, over', g: { I: 'location above', A: 'motion to above' } },
  pred: { en: 'in front of; just before', g: { I: 'location in front', A: 'motion to the front, or just before' } }, među: { en: 'among', g: { I: 'location among', A: 'motion in among' } },
  za: { en: 'for; behind; in (time)', g: { A: 'purpose, recipient, or time from now', I: 'behind, or following' } },
  kroz: { en: 'through', g: { A: 'passing through' } }, niz: { en: 'down along', g: { A: 'down along' } }, uz: { en: 'along; with; up', g: { A: 'alongside' } },
  'zbog#': { en: '', g: {} },
}
delete PREPS['zbog#']; delete PREPS['čim']

export function closedClass(): { l: Lemma; f: Form[] }[] {
  const out: { l: Lemma; f: Form[] }[] = []
  for (const [id, { en, f }] of Object.entries(pron)) {
    const fs: Form[] = []
    for (const p of f.split(' ')) {
      const [t, x] = p.split('=')
      for (const v of x.split('/')) fs.push([v.replace('!', ''), `p:${t.length === 2 ? t + '-' : t}${v.endsWith('!') ? '!' : ''}`, 0])
    }
    out.push({ l: { id: id === 'ti' ? 'ti' : id, pos: 'p', en }, f: fs })
  }
  for (const [id, m, st, soft, en, short] of adjp) {
    let fs = adjForms(m, st, 'p', '', /i$/.test(m), !!soft)
    const demo = ['ovaj', 'taj', 'onaj'].includes(id)
    if (demo) fs = fs.filter(([f, t]) => !(f === st + 'i' && /^p:[NAV]sm/.test(t)))
    if (!demo && !/i$/.test(m)) fs = fs.filter(([f, t]) => !(f === st + 'i' && /^p:[NAV]sm/.test(t)))
    if (short) {
      const c = id === 'koji' ? 'ko' : short + 'o'
      for (const g of ['m', 'n']) for (const [cs, es] of [['Gs', ['g', 'ga']], ['Ds', ['m', 'me']], ['Ls', ['m', 'me']]] as const) for (const e of es) fs.push([c + e, `p:${cs}${g}`, e.length + 1])
      for (const e of ['g', 'ga']) fs.push([c + e, 'p:Asm', e.length + 1])
    }
    out.push({ l: { id, pos: 'p', en }, f: fs })
  }
  // sav, sva, sve
  const sav = adjForms('sav', 'sv', 'p', '', false, true)
    .filter(([f, t]) => !(f === 'svi' && /^p:[NAV]sm/.test(t)) && !/^p:[GDIL]p|^p:Is[mn]/.test(t))
  for (const g of 'mfn') { sav.push(['svih', 'p:Gp' + g, 2]); for (const c of 'DIL') sav.push(['svim', `p:${c}p${g}`, 2], ['svima', `p:${c}p${g}`, 3]) }
  for (const g of 'mn') sav.push(['svim', 'p:Is' + g, 2])
  out.push({ l: { id: 'sav', pos: 'p', en: 'all, whole' }, f: sav })
  out.push(...irregularVerbs, ...numerals)
  for (const [id, p] of Object.entries(PREPS)) out.push({ l: { id: id === 'kraj' ? 'kraj#2' : id, pos: 's', en: p.en }, f: [[id, 's', 0]] })
  return out
}
