import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import Icon from '../../components/Icon'
import { maskApi } from '../../api/mask'
import type { RunTop, FightTop } from '../../api/mask'

const RunnerGame = lazy(() => import('./RunnerGame'))
const FightGame = lazy(() => import('./FightGame'))
const PvpLobby = lazy(() => import('./PvpLobby'))

const medal = ['🥇', '🥈', '🥉']
const fmtT = (t: number) => { const s = Math.round(t / 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') }
const RUN_MODEL = { v0: 14, a: 0.3, vmax: 110 }

function Board<T extends { rank: number; name: string; is_me: boolean }>({ rows, value, empty }: { rows: T[] | null; value: (r: T) => string; empty: string }) {
  if (!rows) return <p className="text-[12.5px] text-gray2 px-1 py-2">Загрузка…</p>
  if (!rows.length) return <p className="text-[12.5px] text-gray2 px-1 py-2">{empty}</p>
  return (
    <div className="rounded-[14px] bg-white/[.04] mt-2 overflow-hidden">
      {rows.map(r => (
        <div key={r.rank} className={`flex items-center gap-2 px-3 h-9 text-[13.5px] ${r.is_me ? 'text-green bg-white/[.04]' : ''}`}>
          <span className="w-6 text-center tabular-nums">{medal[r.rank - 1] ?? r.rank}</span>
          <span className="flex-1 min-w-0 truncate">{r.name}{r.is_me ? ' (ты)' : ''}</span>
          <b className="w-[84px] text-right tabular-nums">{value(r)}</b>
        </div>
      ))}
    </div>
  )
}

/** Игры Бухты: забег и драка с боссами — играем на рекорд. */
export default function GamesPage({ pvpCode }: { pvpCode?: string } = {}) {
  const [run, setRun] = useState<RunTop | null>(null)
  const [fight, setFight] = useState<FightTop | null>(null)
  const [lv, setLv] = useState<1 | 2>(1)
  const [runOpen, setRunOpen] = useState(false)
  const [fightOpen, setFightOpen] = useState<0 | 1 | 2>(0)
  const [lobby, setLobby] = useState(false)
  const [pvpFight, setPvpFight] = useState<string | null>(() => {
    if (!pvpCode) return null
    try { if (sessionStorage.getItem('pvp_' + pvpCode)) return null; sessionStorage.setItem('pvp_' + pvpCode, '1') } catch { /* */ }
    return pvpCode
  })

  const loadRun = useCallback(() => { maskApi.runTop().then(setRun).catch(() => setRun({ top: [], my_best: 0, my_pos: null, my_runs: 0 })) }, [])
  const loadFight = useCallback((l: 1 | 2) => { setFight(null); maskApi.fightTop(l).then(setFight).catch(() => setFight({ lv: l, top: [], my_best: 0, my_pos: null })) }, [])
  useEffect(() => { loadRun() }, [loadRun])
  useEffect(() => { loadFight(lv) }, [lv, loadFight])

  const mine = (best: string, pos: number | null) => (
    <div className="flex items-center justify-between mt-3 rounded-[14px] bg-white/[.06] px-3 h-11">
      <span className="text-[13px] text-gray">Мой рекорд</span>
      <span className="text-[14px]"><b className="tabular-nums">{best}</b>{pos ? <span className="text-gray"> · {pos} место</span> : null}</span>
    </div>
  )

  return (
    <div className="flex-1 overflow-y-auto pb-navsafe">
      {runOpen && <Suspense fallback={null}><RunnerGame model={RUN_MODEL} target={50000} onClose={() => { setRunOpen(false); loadRun() }} /></Suspense>}
      {fightOpen > 0 && <Suspense fallback={null}><FightGame startLv={fightOpen as 1 | 2} onClose={() => { setFightOpen(0); loadFight(lv) }} /></Suspense>}
      {lobby && <Suspense fallback={null}><PvpLobby onClose={() => setLobby(false)} onFight={c => { setLobby(false); setPvpFight(c) }} onWatch={c => { setLobby(false); setPvpFight('w_' + c) }} /></Suspense>}
      {pvpFight && <Suspense fallback={null}><FightGame key={pvpFight} pvp={pvpFight.replace(/^w_/, '')} watch={pvpFight.startsWith('w_')} onClose={() => setPvpFight(null)} /></Suspense>}

      <div className="px-4 pt-3 flex flex-col gap-3">
        {/* Забег */}
        <section className="card px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="tile-violet w-[44px] h-[44px] rounded-[13px] shrink-0 grid place-items-center"><Icon name="trophy" size={22} accent="#fff" /></span>
            <div className="flex-1 min-w-0">
              <div className="font-display font-semibold text-[16px]">Забег</div>
              <div className="text-[12.5px] text-gray">Беги дальше всех — скорость растёт</div>
            </div>
          </div>
          {mine(run && run.my_best ? run.my_best.toLocaleString('ru') : '—', run?.my_pos ?? null)}
          <button onClick={() => setRunOpen(true)} className="btn-primary w-full mt-3">Бежать</button>
          <div className="text-[12px] text-gray uppercase tracking-wide mt-4">Топ-10</div>
          <Board rows={run?.top ?? null} value={r => r.score.toLocaleString('ru')} empty="Рекордов пока нет — стань первым." />
        </section>

        {/* Драка */}
        <section className="card px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="tile-violet w-[44px] h-[44px] rounded-[13px] shrink-0 grid place-items-center"><Icon name="trophy" size={22} accent="#fff" /></span>
            <div className="flex-1 min-w-0">
              <div className="font-display font-semibold text-[16px]">Драка</div>
              <div className="text-[12.5px] text-gray">Победи босса как можно быстрее</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1 mt-3 p-1 rounded-[12px] bg-white/[.05]" role="tablist" aria-label="Соперник">
            {([1, 2] as const).map(k => (
              <button key={k} role="tab" aria-selected={lv === k} onClick={() => setLv(k)}
                className={`h-9 rounded-[9px] text-[13px] font-medium ${lv === k ? 'bg-white/[.14] text-white' : 'text-gray'}`}>{k === 1 ? 'Оба босса подряд' : 'Призрак'}</button>
            ))}
          </div>
          {mine(fight && fight.lv === lv && fight.my_best ? fmtT(fight.my_best) : '—', fight && fight.lv === lv ? fight.my_pos : null)}
          <button onClick={() => setFightOpen(lv)} className="btn-primary w-full mt-3">{lv === 1 ? 'В бой' : 'Бой с Призраком'}</button>
          <button onClick={() => setLobby(true)} className="btn-secondary w-full mt-2 h-11">Бой с другом</button>
          <div className="text-[12px] text-gray uppercase tracking-wide mt-4">Самые быстрые победы</div>
          <Board rows={fight && fight.lv === lv ? fight.top : null} value={r => fmtT(r.ticks)} empty="Пока никто не победил — стань первым." />
        </section>
        <p className="text-[12px] text-gray2 text-center px-4">Засчитываются только результаты, которые проверил сервер.</p>
      </div>
    </div>
  )
}
