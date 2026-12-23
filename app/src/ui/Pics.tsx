/** Small line scenes for "picture to sentence". */
const st = { fill: 'none', stroke: 'var(--ink)', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const Cat = ({ x, y, sleep }: { x: number; y: number; sleep?: boolean }) => <g transform={`translate(${x} ${y})`} {...st}>{sleep ? <><path d="M0 14c0-12 30-12 34 0zM2 12c-7 0-7 9 3 7" fill="var(--navy)" stroke="var(--navy)" /><text x="26" y="-3" fontSize="11" fill="var(--mute)" stroke="none">zzz</text></> : <><path d="M4 26V12l-4-9 7 4h6l7-4-4 9v14z" fill="var(--navy)" stroke="var(--navy)" /><path d="M17 25c10 0 12-6 11-13" stroke="var(--navy)" /></>}</g>
const Man = ({ x, y = 0, skirt }: { x: number; y?: number; skirt?: boolean }) => <g transform={`translate(${x} ${y})`} {...st}><circle cx="12" cy="9" r="8" />{skirt ? <path d="M12 18 2 44h20zM8 44v14M16 44v14" /> : <path d="M12 18v24M12 42 5 60M12 42l7 18" />}<path d="M12 26 1 34M12 26l12 6" /></g>
const Table = () => <path d="M50 50h100M60 50v40M140 50v40" {...st} />
const House = ({ x = 90 }) => <path d={`M${x} 95V50l38-28 38 28v45zM${x + 28} 95V70h18v25`} {...st} />
const Rain = () => <g stroke="var(--navy)" strokeWidth="3" strokeLinecap="round">{[50, 75, 100, 125, 150].flatMap((x, i) => [0, 1].map((k) => <path key={x + '-' + k} d={`M${x} ${52 + k * 22 + (i % 2) * 8}l-5 12`} />))}</g>
export function Pic({ k }: { k: string }) {
  const g: Record<string, React.ReactNode> = {
    'cat-under': <><Table /><Cat x={86} y={62} /></>, 'cat-on': <><Table /><Cat x={86} y={22} /></>, 'cat-front': <><House /><Cat x={100} y={72} /></>,
    'book-in': <><path d="M60 45h80l8 50H52zM82 45c0-22 36-22 36 0" {...st} /><path d="M92 18h26v34H92zM98 18v34" fill="var(--navy)" stroke="var(--card)" strokeWidth="2" /></>,
    'man-to': <><House x={110} /><Man x={28} y={34} /><path d="M62 66h34m-9-7 9 7-9 7" {...st} stroke="var(--navy)" /></>, 'man-in': <><path d="M45 100V50l55-36 55 36v50z" {...st} /><Man x={88} y={38} /></>,
    give: <><Man x={42} y={36} skirt /><Man x={132} y={36} /><path d="M82 58h18v14H82z" fill="var(--navy)" /><path d="M104 65h20m-7-5 7 5-7 5" {...st} stroke="var(--navy)" /></>,
    coffee: <><Man x={66} y={36} /><path d="M98 58h22v16H98zM120 61c9 0 9 10 0 10" {...st} stroke="var(--navy)" /><path d="M105 50c-3-5 3-7 0-12M113 50c-3-5 3-7 0-12" {...st} strokeWidth={2} /></>,
    cats2: <><Cat x={50} y={60} sleep /><Cat x={112} y={60} sleep /></>, cats5: <><Cat x={20} y={32} sleep /><Cat x={82} y={32} sleep /><Cat x={144} y={32} sleep /><Cat x={50} y={78} sleep /><Cat x={112} y={78} sleep /></>,
    bus: <><rect x="30" y="28" width="140" height="58" rx="10" {...st} /><path d="M30 60h140" {...st} /><circle cx="62" cy="88" r="9" {...st} /><circle cx="138" cy="88" r="9" {...st} /><circle cx="80" cy="46" r="7" fill="var(--navy)" /><path d="M70 60c0-12 20-12 20 0z" fill="var(--navy)" /></>,
    rain: <><path d="M60 42c-16 0-16-20 0-20 4-16 34-16 38-2 20-6 34 22 14 22z" {...st} transform="translate(12 0)" /><Rain /></>,
  }
  return <svg viewBox="0 0 200 106" className="card mx-auto my-3 w-full max-w-sm" role="img" aria-label="scene to describe">{g[k]}</svg>
}
