// Инлайн-боты через «@», как в Telegram: @gif <запрос> — сетка гифок; @chess, @fight, @duel — карточка-вызов.
import { useEffect, useRef, useState } from 'react'
import { api } from '../../api/client'

export type InlineBot = { u: string; name: string; d: string; cmd?: string; color: string; glyph: string; results?: (q: string, reply?: string) => { title: string; sub: string; arg: string }[] }

const G = {
  gif: 'M4 6h16v12H4zM8 10.5H6.8v3H8v-1.4M11 10.5v3M14 13.5v-3h2M14 12h1.6',
  chess: 'M9 20h6M8 17h8l-1-5h-6zM10 12l-1-3h6l-1 3M12 4v5M10.5 5.5h3',
  fight: 'M7 4l5 5M4 7l5-5 1 1-5 5zM17 4l-5 5M20 7l-5-5-1 1 5 5zM6 18l4-4M18 18l-4-4M4 20l2-2M20 20l-2-2',
  duel: 'M4 5h10v8H8l-3 3v-3H4zM14 9h6v7h-1v3l-3-3h-2',
}

export const INLINE_BOTS: InlineBot[] = [
  { u: 'gif', name: 'GIF', d: 'Поиск гифок', color: '#00C2A8', glyph: G.gif },
  {
    u: 'chess', name: 'Шахматы', d: 'Партия прямо в чате', cmd: '/chess', color: '#8A78FF', glyph: G.chess,
    results: (_q, reply) => [reply
      ? { title: `Вызвать ${reply} на партию`, sub: 'Вы играете белыми, соперник получит вызов', arg: '' }
      : { title: 'Открытый вызов на партию', sub: 'Играет первый, кто нажмёт «Играть чёрными»', arg: '' }],
  },
  {
    u: 'fight', name: 'Сними маску', d: 'Вызов на бой', cmd: '/fight', color: '#FF6B5B', glyph: G.fight,
    results: (_q, reply) => [reply
      ? { title: `Вызвать ${reply} на бой`, sub: 'Бой откроется в «Сними маску»', arg: '' }
      : { title: 'Вызов любого желающего', sub: 'Кто первым нажмёт «В бой», тот и соперник', arg: '' }],
  },
  {
    u: 'duel', name: 'Дуэль EZ English', d: '10 слов на скорость', cmd: '/duel@s010_en_bot', color: '#3D8BFF', glyph: G.duel,
    results: (q) => {
      const lv = q.trim().toUpperCase()
      const all = ['A1', 'A2', 'B1', 'B2', 'C1']
      const list = lv ? all.filter(l => l.startsWith(lv)) : ['', ...all]
      return (list.length ? list : ['']).map(l => ({ title: l ? `Дуэль уровня ${l}` : 'Дуэль на английские слова', sub: l ? 'Играют первые двое, остальные смотрят счёт' : 'Уровень — по создателю дуэли', arg: l }))
    },
  },
]

export function BotGlyph({ b, size = 32 }: { b: InlineBot; size?: number }) {
  return (
    <span className="shrink-0 rounded-full grid place-items-center" style={{ width: size, height: size, background: b.color }}>
      <svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round"><path d={b.glyph} /></svg>
    </span>
  )
}

export function BotRow({ b, onPick }: { b: InlineBot; onPick: (b: InlineBot) => void }) {
  return (
    <button onMouseDown={e => e.preventDefault()} onClick={() => onPick(b)} className="w-full flex items-center gap-3 px-3 py-2 text-left active:bg-white/[.06]">
      <BotGlyph b={b} />
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-semibold text-fg truncate">{b.name}</div>
        <div className="text-[12.5px] text-gray truncate">@{b.u} · {b.d}</div>
      </div>
    </button>
  )
}

type Gif = { id: string; preview: string; send: string }

/** Панель результатов инлайн-бота над полем ввода. */
export function InlinePanel({ bot, q, reply, onGif, onCmd, firstRef }: {
  bot: InlineBot; q: string; reply?: string
  onGif: (url: string) => void; onCmd: (cmd: string) => void
  firstRef: React.MutableRefObject<(() => void) | null>
}) {
  const [gifs, setGifs] = useState<Gif[]>([])
  const [loading, setLoading] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    if (bot.u !== 'gif') return
    const n = ++seq.current
    setLoading(true)
    const t = window.setTimeout(() => {
      api.chatGif(q.trim()).then(r => { if (n === seq.current) setGifs(r.gifs || []) })
        .catch(() => { if (n === seq.current) setGifs([]) })
        .finally(() => { if (n === seq.current) setLoading(false) })
    }, 300)
    return () => window.clearTimeout(t)
  }, [bot.u, q])

  const res = bot.results ? bot.results(q, reply) : []
  firstRef.current = bot.u === 'gif'
    ? (gifs[0] ? () => onGif(gifs[0].send) : null)
    : (res[0] ? () => onCmd(bot.cmd! + (res[0].arg ? ' ' + res[0].arg : '')) : null)

  return (
    <div className="absolute left-0 right-0 bottom-full mb-2 z-30 rounded-[18px] overflow-hidden" style={{ background: 'rgba(16,17,21,.97)', boxShadow: '0 10px 32px rgba(0,0,0,.5)' }}
      onMouseDown={e => e.preventDefault()}>
      <div className="flex items-center gap-2 px-3 pt-2.5 pb-1.5">
        <BotGlyph b={bot} size={22} />
        <span className="text-[13px] font-semibold text-fg">@{bot.u}</span>
        <span className="text-[12px] text-gray truncate">{bot.u === 'gif' ? (q.trim() ? `«${q.trim()}»` : 'в тренде') : bot.d}</span>
      </div>
      {bot.u === 'gif' ? (
        <div className="max-h-[264px] overflow-y-auto px-1.5 pb-1.5" style={{ overscrollBehavior: 'contain' }}>
          {loading && !gifs.length && <div className="py-8 text-center text-[13px] text-gray">Ищу…</div>}
          {!loading && !gifs.length && <div className="py-8 text-center text-[13px] text-gray">Ничего не нашлось. Попробуй по-английски</div>}
          <div className="grid grid-cols-3 gap-1">
            {gifs.map(g => (
              <button key={g.id} onClick={() => onGif(g.send)} className="relative rounded-[10px] overflow-hidden bg-white/[.04] active:opacity-70" style={{ aspectRatio: '1 / 1' }}>
                <img src={g.preview} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="pb-1.5">
          {res.map((r, i) => (
            <button key={i} onClick={() => onCmd(bot.cmd! + (r.arg ? ' ' + r.arg : ''))} className="w-full flex items-center gap-3 px-3 py-2.5 text-left active:bg-white/[.06]">
              <BotGlyph b={bot} size={40} />
              <div className="flex-1 min-w-0">
                <div className="text-[14.5px] font-semibold text-fg truncate">{r.title}</div>
                <div className="text-[12.5px] text-gray truncate">{r.sub}</div>
              </div>
              <span className="shrink-0 h-8 px-3 rounded-full grid place-items-center text-[13px] font-semibold text-white" style={{ background: bot.color }}>Отправить</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
