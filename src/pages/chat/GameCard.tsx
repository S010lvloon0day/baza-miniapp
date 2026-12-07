/* Игры и вызовы в чате: дуэль EZ English, бой «Сними маску», шахматы. Состояние — /api/chat/game/{id}. */
import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../../api/client'

const tg = (window as any).Telegram?.WebApp
const FightGame = lazy(() => import('../mask/FightGame'))
const VIOLET = '#8A78FF'
const btn = 'h-9 px-3.5 rounded-full text-[13.5px] font-semibold active:opacity-80 disabled:opacity-40'

/** Подсказки команд при вводе «/» — как список команд ботов в Telegram. */
export const CHAT_CMDS: [string, string][] = [
  ['/chess', 'Шахматы — вызвать на партию'],
  ['/fight', 'Бой в «Сними маску»'],
  ['/duel@s010_en_bot', 'Дуэль на английские слова'],
  ['/duelstop@s010_en_bot', 'Отменить дуэль'],
  ['/chessstop', 'Сдаться в своей партии'],
  ['/help', 'Все команды'],
]

export function CmdHints({ q, onPick }: { q: string; onPick: (c: string) => void }) {
  const list = CHAT_CMDS.filter(([c]) => c.startsWith(q.toLowerCase()))
  if (!list.length) return null
  return (
    <div className="absolute left-0 right-0 bottom-full mb-2 z-30 rounded-[14px] overflow-hidden" style={{ background: '#1A1C22', boxShadow: '0 8px 28px rgba(0,0,0,.45)' }}>
      {list.map(([c, d]) => (
        <button key={c} onMouseDown={e => e.preventDefault()} onClick={() => onPick(c)}
          className="w-full flex items-baseline gap-2 px-3.5 py-2.5 text-left active:bg-white/10">
          <span className="text-[14px] font-semibold" style={{ color: VIOLET }}>{c}</span>
          <span className="text-[12.5px] text-gray truncate">{d}</span>
        </button>
      ))}
    </div>
  )
}

export default function GameCard({ gid }: { gid: number }) {
  const [g, setG] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [full, setFull] = useState(false)
  const active = useRef(true)
  const noteT = useRef(0)

  const load = async () => { try { const r = await api.chatGame(gid); setG(r.game); active.current = !!r.game?.active } catch { /* тихо */ } }
  useEffect(() => {
    let alive = true
    load()
    const t = window.setInterval(() => { if (alive && active.current && !document.hidden) load() }, 1500)
    return () => { alive = false; window.clearInterval(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gid])

  const say = (t: string) => { setNote(t); window.clearTimeout(noteT.current); noteT.current = window.setTimeout(() => setNote(''), 2500) }
  const act = async (action: string, value?: string | number) => {
    if (busy) return
    setBusy(true)
    try { tg?.HapticFeedback?.impactOccurred?.('light') } catch { /* */ }
    try {
      const r = await api.chatGameAct(gid, action, value)
      if (r.game) { setG(r.game); active.current = !!r.game.active }
      if (r.error) say(r.error); else if (r.toast) say(r.toast)
    } catch { say('Нет связи, попробуй ещё раз') }
    setBusy(false)
  }
  const open = (url: string) => { if (tg?.openTelegramLink) tg.openTelegramLink(url); else window.open(url, '_blank') }
  // бой «Сними маску» запускается прямо здесь, поверх чата — без перехода в другое приложение
  const [pvp, setPvp] = useState<string | null>(null)
  const play = (url: string) => {
    const m = url.match(/startapp=(pvpw?)_([A-Za-z0-9]+)/)
    if (!m) return open(url)
    try { tg?.HapticFeedback?.impactOccurred?.('medium') } catch { /* */ }
    wasFs.current = !!tg?.isFullscreen
    setPvp((m[1] === 'pvpw' ? 'w_' : '') + m[2])
  }
  const wasFs = useRef(false)
  // after the fight: back to portrait and to the window mode the chat had before
  const endFight = () => {
    setPvp(null); load()
    const restore = () => { try { tg?.unlockOrientation?.(); if (!wasFs.current) tg?.exitFullscreen?.(); tg?.enableVerticalSwipes?.() } catch { /* */ } }
    restore(); window.setTimeout(restore, 350); window.setTimeout(restore, 1200)
  }

  if (!g) return <div className="px-3 py-3 text-[13px] text-gray" style={{ minWidth: 220 }}>Загрузка игры…</div>
  return (
    <div className="px-3 pt-2.5 pb-2" style={{ width: 'min(78vw, 320px)' }} onClick={e => e.stopPropagation()}>
      {g.kind === 'duel' && <Duel g={g} act={act} busy={busy} />}
      {g.kind === 'fight' && <Fight g={g} open={play} />}
      {g.kind === 'chess' && <Chess g={g} act={act} busy={busy} sel={sel} setSel={setSel} />}
      {g.kind === 'chess' && g.status !== 'done' && (
        <button onClick={() => setFull(true)} className={btn + ' w-full mt-2'} style={{ background: 'rgba(138,120,255,.16)', color: '#E2DCFF' }}>Открыть доску на весь экран</button>
      )}
      {full && g.kind === 'chess' && createPortal(
        <div className="fixed inset-0 z-[97] flex flex-col" style={{ background: '#0B0B10', paddingTop: 'env(safe-area-inset-top,0px)', paddingBottom: 'env(safe-area-inset-bottom,0px)' }}>
          <div className="flex items-center justify-between px-4 h-14 shrink-0">
            <div className="text-[16px] font-bold text-fg">Шахматы</div>
            <button onClick={() => setFull(false)} className="h-9 px-4 rounded-full text-[14px] font-semibold" style={{ background: 'rgba(255,255,255,.08)', color: '#E2DCFF' }}>Свернуть</button>
          </div>
          <div className="flex-1 flex items-center justify-center px-3 pb-4 overflow-y-auto">
            <div style={{ width: 'min(100%, 62vh)' }}><Chess g={g} act={act} busy={busy} sel={sel} setSel={setSel} big /></div>
          </div>
          {note && <div className="pb-4 text-[13px] text-center" style={{ color: '#E2DCFF' }}>{note}</div>}
        </div>, document.body)}
      {note && <div className="mt-2 text-[12.5px] text-center" style={{ color: '#E2DCFF' }}>{note}</div>}
      {pvp && createPortal(
        <Suspense fallback={<div className="fixed inset-0 z-[98] grid place-items-center text-[14px] text-gray" style={{ background: '#07080A' }}>Загружаю бой…</div>}>
          <FightGame key={pvp} pvp={pvp.replace(/^w_/, '')} watch={pvp.startsWith('w_')} onClose={endFight} />
        </Suspense>, document.body)}
    </div>
  )
}

function Title({ icon, text, sub }: { icon: string; text: string; sub?: string }) {
  return (
    <div className="mb-2">
      <div className="text-[15px] font-bold text-fg">{icon} {text}</div>
      {sub && <div className="text-[12.5px] text-gray mt-0.5">{sub}</div>}
    </div>
  )
}

function Duel({ g, act, busy }: { g: any; act: (a: string, v?: any) => void; busy: boolean }) {
  const score = g.players.map((p: any) => `${p.name} ${p.score}`).join(' · ')
  if (g.status === 'joining' || g.status === 'starting') return (
    <div>
      <Title icon="⚔️" text="Открытая дуэль на слова" sub={`Создал ${g.creator} · 10 слов уровня ${g.level}`} />
      <div className="text-[13px] text-gray mb-2">Играют первые двое, остальные смотрят счёт.</div>
      <div className="flex flex-wrap gap-1.5 mb-2.5">
        {g.levels.map((l: string) => (
          <button key={l} disabled={!g.is_creator || busy} onClick={() => act('level', l)}
            className="h-7 px-2.5 rounded-full text-[12px] font-semibold" style={{ background: l === g.level ? VIOLET : 'rgba(255,255,255,.08)', color: '#fff', opacity: g.is_creator || l === g.level ? 1 : 0.5 }}>{l}</button>
        ))}
      </div>
      <div className="flex gap-2">
        {!g.is_player && <button disabled={busy || g.status === 'starting'} onClick={() => act('join')} className={btn} style={{ background: VIOLET, color: '#fff' }}>⚔️ Сразиться</button>}
        {g.is_player && <span className="text-[13px] text-gray self-center">{g.status === 'starting' ? 'Готовим вопросы…' : 'Ждём соперника…'}</span>}
        {g.is_creator && <button disabled={busy} onClick={() => act('stop')} className={btn} style={{ background: 'rgba(255,255,255,.08)', color: '#D3D6DC' }}>Отменить</button>}
      </div>
    </div>
  )
  if (g.status === 'playing' && g.q) return (
    <div>
      <Title icon="⚔️" text={g.players.map((p: any) => p.name).join(' vs ')} sub={`Вопрос ${g.q.n}/${g.q.total} · Счёт: ${score}`} />
      <div className="text-center my-2.5">
        <div className="text-[22px] font-bold text-fg">{g.q.word}</div>
        {g.q.ipa && <div className="text-[13px] text-gray">{g.q.ipa}</div>}
      </div>
      <div className="grid gap-1.5">
        {g.q.options.map((o: string, i: number) => (
          <button key={i} disabled={busy || !g.is_player || g.q.mine != null} onClick={() => act('answer', i)}
            className="min-h-9 px-3 py-1.5 rounded-[12px] text-[14px] text-left"
            style={{ background: g.q.mine === i ? 'rgba(138,120,255,.35)' : 'rgba(255,255,255,.07)', color: '#F2F3F5' }}>{o}</button>
        ))}
      </div>
      <div className="mt-2 text-[12px] text-gray">
        {g.is_player ? (g.q.mine != null ? 'Ответ принят, ждём соперника' : 'Выбери перевод') : 'Отвечают только игроки 👀'}
        {g.q.answered.length > 0 && ` · ответили: ${g.q.answered.join(', ')}`}
      </div>
      {g.prev && <div className="mt-1.5 text-[12px] text-gray">Прошлое: {g.prev.word} — {g.prev.right} · {Object.entries(g.prev.res).map(([n, ok]) => `${n} ${ok ? '✅' : '❌'}`).join(' ')}</div>}
    </div>
  )
  return (
    <div>
      <Title icon="⚔️" text={g.status === 'done' ? 'Дуэль завершена' : 'Дуэль'} />
      <div className="text-[14px] text-fg whitespace-pre-wrap">{g.result}</div>
      <div className="mt-1.5 text-[12px] text-gray">/duel@s010_en_bot — новая дуэль</div>
    </div>
  )
}

function Fight({ g, open }: { g: any; open: (u: string) => void }) {
  const head = g.target ? `${g.owner} вызывает ${g.target} на бой!` : `${g.owner} вызывает на бой любого желающего!`
  const sub = { open: g.target ? 'Бойцы жмут «В бой», остальные — «Смотреть»' : 'Кто первым нажмёт «В бой», тот и соперник', live: `Идёт бой: ${g.names.filter(Boolean).join(' vs ')}`, done: 'Бой завершён', expired: 'Вызов истёк' } as Record<string, string>
  return (
    <div>
      <Title icon="🥊" text="Сними маску" sub={sub[g.status] || ''} />
      <div className="text-[14px] text-fg mb-2">{head}</div>
      {g.note && <div className="text-[13px] text-gray mb-2 whitespace-pre-wrap">{g.note}</div>}
      {(g.status === 'open' || g.status === 'live') && (
        <div className="flex gap-2">
          {g.status === 'open' && <button onClick={() => open(g.link)} className={btn} style={{ background: VIOLET, color: '#fff' }}>⚔️ В бой</button>}
          <button onClick={() => open(g.watch)} className={btn} style={{ background: 'rgba(255,255,255,.08)', color: '#D3D6DC' }}>👁 Смотреть</button>
        </div>
      )}
    </div>
  )
}

const GLYPH: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
function boardOf(fen: string): (string | null)[][] {
  return fen.split(' ')[0].split('/').map(row => {
    const out: (string | null)[] = []
    for (const ch of row) { if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) out.push(null); else out.push(ch) }
    return out
  })
}

function Chess({ g, act, busy, sel, setSel, big }: { g: any; act: (a: string, v?: any) => void; busy: boolean; sel: string | null; setSel: (s: string | null) => void; big?: boolean }) {
  const rows = boardOf(g.fen)
  const flip = g.me === 'b'
  const files = 'abcdefgh'
  const legal: string[] = g.legal || []
  const targets = sel ? legal.filter(m => m.startsWith(sel)).map(m => m.slice(2, 4)) : []
  const tap = (sq: string, piece: string | null) => {
    if (!g.my_turn || busy) return
    if (sel && targets.includes(sq)) { const mv = legal.find(m => m.startsWith(sel + sq)) || sel + sq; setSel(null); act('move', mv); return }
    const mineP = piece && ((g.me === 'w') === (piece === piece.toUpperCase()))
    setSel(mineP && legal.some(m => m.startsWith(sq)) ? sq : null)
  }
  const turnName = g.turn === 'w' ? g.white : g.black
  const status = g.status === 'waiting'
    ? (g.target ? `Ждём ${g.target}` : 'Ждём соперника — играет первый, кто нажмёт')
    : g.status === 'playing' ? `${g.my_turn ? 'Твой ход' : `Ход: ${turnName || '—'}`}${g.check ? ' · Шах!' : ''}` : g.result
  const order = [0, 1, 2, 3, 4, 5, 6, 7]
  return (
    <div>
      <Title icon="♟" text="Шахматы" sub={`⬜ ${g.white}  vs  ⬛ ${g.black || '…'}`} />
      <div className="grid grid-cols-8 rounded-[10px] overflow-hidden select-none mx-auto" style={{ width: '100%', aspectRatio: '1 / 1' }}>
        {(flip ? [...order].reverse() : order).map(r => (flip ? [...order].reverse() : order).map(c => {
          const sq = files[c] + (8 - r)
          const p = rows[r][c]
          const light = (r + c) % 2 === 0
          const isSel = sel === sq, isT = targets.includes(sq), isLast = g.last && (g.last[0] === sq || g.last[1] === sq)
          return (
            <button key={sq} onClick={() => tap(sq, p)} className="relative grid place-items-center"
              style={{ background: isSel ? '#B9A6FF' : isLast ? (light ? '#E8D98A' : '#BCA94F') : (light ? '#E9E3D3' : '#8C7BB8'), aspectRatio: '1 / 1' }}>
              {p && <span style={{ fontSize: big ? 'min(10.5vw, 6.6vh)' : 'min(7.4vw, 30px)', lineHeight: 1, color: p === p.toUpperCase() ? '#FFFFFF' : '#15151A',
                textShadow: p === p.toUpperCase() ? '0 0 2px #000, 0 1px 1px #000' : '0 0 1px rgba(255,255,255,.5)' }}>{GLYPH[p.toLowerCase()]}{'︎'}</span>}
              {isT && <span className="absolute rounded-full" style={{ width: p ? '86%' : '30%', height: p ? '86%' : '30%', border: p ? '3px solid rgba(60,40,140,.55)' : 'none', background: p ? 'transparent' : 'rgba(60,40,140,.45)' }} />}
            </button>
          )
        }))}
      </div>
      <div className="mt-2 text-[13px] text-center" style={{ color: g.status === 'playing' && g.my_turn ? '#E2DCFF' : '#A6AAB4' }}>{status}</div>
      {g.moves.length > 0 && <div className="mt-1 text-[11.5px] text-gray text-center truncate">{g.moves.map((m: string, i: number) => `${(g.n - g.moves.length + i) % 2 === 0 ? `${Math.floor((g.n - g.moves.length + i) / 2) + 1}. ` : ''}${m}`).join(' ')}</div>}
      <div className="flex flex-wrap gap-2 justify-center mt-2">
        {g.can_join && <button disabled={busy} onClick={() => act('join')} className={btn} style={{ background: VIOLET, color: '#fff' }}>♟ Играть чёрными</button>}
        {g.status === 'waiting' && g.me === 'w' && <button disabled={busy} onClick={() => act('cancel')} className={btn} style={{ background: 'rgba(255,255,255,.08)', color: '#D3D6DC' }}>Отменить</button>}
        {g.status === 'playing' && g.me && <>
          <button disabled={busy || g.draw_mine} onClick={() => act('draw')} className={btn} style={{ background: g.draw_offer ? VIOLET : 'rgba(255,255,255,.08)', color: '#fff' }}>{g.draw_offer ? '🤝 Принять ничью' : g.draw_mine ? 'Ничья предложена' : '🤝 Ничья?'}</button>
          <button disabled={busy} onClick={() => { if (!tg?.showConfirm) return act('resign'); tg.showConfirm('Сдаться?', (ok: boolean) => ok && act('resign')) }} className={btn} style={{ background: 'rgba(255,255,255,.08)', color: '#FF9A9A' }}>🏳 Сдаться</button>
        </>}
      </div>
    </div>
  )
}
