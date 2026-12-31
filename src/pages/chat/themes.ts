// Обои чата по тематике комнаты: свой узор-дудл (как обои Telegram) и свой цветовой свет.
// Иконки — линейные пути 24×24, рисуются белым на ~5% прозрачности, плитка 264×264.

const I: Record<string, string> = {
  // S010 — общий
  diamond: 'M12 3l7 9-7 9-7-9z',
  spark: 'M12 2v6M12 16v6M2 12h6M16 12h6M5 5l3.5 3.5M15.5 15.5L19 19M19 5l-3.5 3.5M8.5 15.5L5 19',
  hex: 'M12 2l8.7 5v10L12 22l-8.7-5V7z',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  node: 'M3 12h6M15 12h6M12 3v6M12 15v6M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  chat: 'M4 5h16v11H10l-4 4v-4H4z',
  // Спорт
  dumb: 'M7 6v12M17 6v12M3.5 9v6M20.5 9v6M7 12h10',
  timer: 'M12 6a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 10v4l3 2M9 2h6M12 2v4',
  pulse: 'M2 12h5l2-6 4 12 3-8 1 2h5',
  kettle: 'M9 9L8 5h8l-1 4M7 21h10c2-2 3-4 3-6a8 6.5 0 0 0-16 0c0 2 1 4 3 6z',
  // Пиратская бухта
  anchor: 'M10 4.5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 6.5V21M8 10h8M4 13c0 4.5 3.6 8 8 8s8-3.5 8-8M2.5 14.5L4 13l1.5 1.5M18.5 14.5L20 13l1.5 1.5',
  wave: 'M2 10c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1M2 16c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1',
  wheel: 'M5 12a7 7 0 1 0 14 0a7 7 0 1 0-14 0M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 1.5V9M12 15v7.5M1.5 12H9M15 12h7.5M4.6 4.6l5.3 5.3M14.1 14.1l5.3 5.3M19.4 4.6l-5.3 5.3M9.9 14.1l-5.3 5.3',
  compass: 'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M15.5 8.5l-2 5-5 2 2-5z',
  skull: 'M12 3c-4.4 0-8 3.1-8 7.2 0 2.4 1.2 4.4 3 5.6V19h10v-3.2c1.8-1.2 3-3.2 3-5.6C20 6.1 16.4 3 12 3zM7.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M13.5 12a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M10 19v2M14 19v2',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14M10.5 10.5l3 3M13.5 10.5l-3 3',
  // Кино
  film: 'M3 5h18v14H3zM3 9h18M3 15h18M7 5v4M12 5v4M17 5v4M7 15v4M12 15v4M17 15v4',
  clapper: 'M3 10h18v10H3zM3 10l1-5.5h17l-1 5.5M8.5 4.5L7 10M13.5 4.5L12 10M18.5 4.5L17 10',
  popcorn: 'M6 9l1.5 12h9L18 9zM10 9l.5 12M14 9l-.5 12M6 9a2.5 2.5 0 0 1 3-3.5 3 3 0 0 1 6 0A2.5 2.5 0 0 1 18 9',
  ticket: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10',
  star: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  camera: 'M5 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M11 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 12h13v8H3zM16 14.5l5-2v7l-5-2',
  // Английский
  book: 'M4 5c3-1.5 5.5-1.5 8 0v15c-2.5-1.5-5-1.5-8 0zM20 5c-3-1.5-5.5-1.5-8 0v15c2.5-1.5 5-1.5 8 0z',
  letterA: 'M4 20L10 4l6 16M6.5 14h7M16 15a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M21 12v5.5',
  quote: 'M4 11h5v6H4zM4 11c0-3 1-5 4-6M14 11h5v6h-5zM14 11c0-3 1-5 4-6',
  cap: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5M22 9v6',
  pencil: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  // Почта
  envelope: 'M3 6h18v12H3zM3 6l9 7 9-7',
  at: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1',
  plane: 'M3 11l18-7-5 17-4-7zM12 14l9-10',
  stamp: 'M5 3h14v18H5zM8 7h8v7H8zM8 17h8',
  inbox: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5',
  // Гарант
  shield: 'M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5',
  lock: 'M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 15v2',
  coin: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 6.5v11M14.5 9.5c0-1.2-1.1-2-2.5-2s-2.5.8-2.5 2 1.1 1.7 2.5 2.2 2.5 1 2.5 2.3-1.1 2-2.5 2-2.5-.8-2.5-2',
  key: 'M3 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M11 12h10M18 12v3M21 12v2',
  doc: 'M6 3h9l4 4v14H6zM15 3v4h4M9 13l2 2 4-4',
  scale: 'M12 3v18M7 21h10M4 7h16M4 7l-2.5 6a2.5 2 0 0 0 5 0zM20 7l-2.5 6a2.5 2 0 0 0 5 0z',
}

type Theme = { base: string; g1: string; g2: string; icons: string[]; accent: string }

const T: Record<string, Theme> = {
  s010: { base: '#07080A', g1: 'rgba(118,87,255,.15)', g2: 'rgba(138,120,255,.08)', accent: '#B9A8FF', icons: ['diamond', 'spark', 'hex', 'bolt', 'node', 'chat'] },
  bay: { base: '#04090C', g1: 'rgba(28,168,170,.15)', g2: 'rgba(40,120,210,.09)', accent: '#6FE3D6', icons: ['anchor', 'wave', 'wheel', 'compass', 'skull', 'map'] },
  kino: { base: '#0A0607', g1: 'rgba(229,72,77,.15)', g2: 'rgba(255,170,60,.08)', accent: '#FF9A7A', icons: ['film', 'clapper', 'popcorn', 'ticket', 'star', 'camera'] },
  english: { base: '#05070D', g1: 'rgba(70,130,255,.16)', g2: 'rgba(90,200,255,.08)', accent: '#8EC2FF', icons: ['book', 'letterA', 'quote', 'cap', 'pencil', 'chat'] },
  mail: { base: '#050A0B', g1: 'rgba(40,190,210,.14)', g2: 'rgba(120,150,255,.08)', accent: '#7FE0F0', icons: ['envelope', 'at', 'plane', 'stamp', 'inbox', 'chat'] },
  sport: { base: '#050B08', g1: 'rgba(23,229,132,.13)', g2: 'rgba(120,220,170,.07)', accent: '#6FE8B0', icons: ['dumb', 'timer', 'pulse', 'kettle', 'bolt', 'chat'] },
  escrow: { base: '#050A07', g1: 'rgba(46,190,120,.14)', g2: 'rgba(230,190,90,.08)', accent: '#7FE3B0', icons: ['shield', 'lock', 'coin', 'key', 'doc', 'scale'] },
}

const ROOM: Record<string, string> = { s010: 's010', kino: 'kino', english: 'english', mail: 'mail', escrow: 'escrow', sport: 'sport' }
export const themeKey = (topic: string) => ROOM[topic] || 'bay'

// раскладка плитки: позиция, поворот, масштаб — нерегулярная, чтобы узор не читался сеткой
const SLOTS: [number, number, number, number][] = [
  [18, 20, -12, 1.25], [110, 8, 14, 1.0], [196, 34, -6, 1.35],
  [58, 92, 22, 1.1], [150, 104, -18, 1.3], [226, 128, 8, 0.95],
  [10, 170, 6, 1.0], [96, 196, -24, 1.35], [186, 206, 16, 1.1],
]

const cache: Record<string, string> = {}

export function chatWall(topic: string): string {
  const k = themeKey(topic)
  if (cache[k]) return cache[k]
  const t = T[k]
  const g = SLOTS.map(([x, y, r, s], i) =>
    `<g transform='translate(${x} ${y}) rotate(${r} 12 12) scale(${s})'><path d='${I[t.icons[i % t.icons.length]]}'/></g>`).join('')
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='264' height='264' viewBox='0 0 264 264'>` +
    `<g fill='none' stroke='#fff' stroke-opacity='.055' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'>${g}</g></svg>`
  cache[k] = [
    `radial-gradient(70% 40% at 100% 8%, ${t.g1}, transparent 70%)`,
    `radial-gradient(60% 40% at 0% 72%, ${t.g2}, transparent 70%)`,
    `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
    t.base,
  ].join(',')
  return cache[k]
}

export const chatAccent = (topic: string) => T[themeKey(topic)].accent
