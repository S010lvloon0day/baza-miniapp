// Подписка S010 вместо оплаты внутри Бухты: оплата — на странице S010 (вне Telegram), доступ выдаётся сам.
import { useState, type Ref } from 'react'
import Icon from './Icon'

const tg = (window as any).Telegram?.WebApp
const HUB = 'https://bazabot.s010lvloon.com/hub'
const GETS: [string, string[]][] = [
  ['Пиратская бухта', ['Около 6 000 курсов и материалов', 'Поиск курсов: готовые — без лимита', 'Комментарии к материалам']],
  ['Кино', ['Фильмы онлайн прямо в Telegram', 'Два зеркала: если одно не грузит — работает другое']],
]

export default function S010Sub({ innerRef, premium }: { innerRef?: Ref<HTMLDivElement>; premium: boolean }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const buy = async (product = 's010.pass') => {
    if (busy) return
    setBusy(true); setErr('')
    try { tg?.HapticFeedback?.impactOccurred?.('light') } catch { /* */ }
    try {
      const r = await fetch(HUB + '/api/pay/link', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Init-Data': tg?.initData || '' },
        body: JSON.stringify({ product }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.url) throw new Error(j.detail || 'link')
      if (tg?.openLink) tg.openLink(j.url); else window.open(j.url, '_blank')
    } catch { setErr('Не получилось открыть оплату. Попробуйте ещё раз через минуту.') }
    setBusy(false)
  }
  return (
    <div ref={innerRef} className="scroll-mt-4 px-4 mt-6">
      <div className="rounded-[22px] p-5" style={{ background: 'linear-gradient(180deg, rgba(233,201,135,.10), rgba(255,255,255,.03))', border: '1px solid rgba(233,201,135,.22)' }}>
        <div className="font-display text-[20px] font-bold text-fg leading-tight">Подписка S010</div>
        <div className="text-[13.5px] text-gray mt-1">Один доступ ко всем платным сервисам S010.</div>
        <div className="mt-4 flex flex-col gap-4">
          {GETS.map(([title, items]) => (
            <div key={title}>
              <div className="text-[14px] font-semibold text-fg">{title}</div>
              <ul className="mt-1.5 flex flex-col gap-1.5">
                {items.map(i => (
                  <li key={i} className="flex items-start gap-2 text-[13.5px] leading-snug" style={{ color: '#D3D6DC' }}>
                    <span className="mt-[2px] shrink-0" style={{ color: '#E9C987' }}><Icon name="check" size={14} strokeWidth={2.6} /></span>{i}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <button onClick={() => buy()} disabled={busy} className="btn-gold gold-metal sheen w-full mt-5 disabled:opacity-60">
          {busy ? 'Открываем…' : premium ? 'Продлить подписку S010' : 'Оформить подписку S010'}
        </button>
        <button onClick={() => buy('bay.premium')} disabled={busy} className="w-full mt-2 h-11 rounded-[14px] text-[14px] font-semibold disabled:opacity-60"
          style={{ background: 'rgba(255,255,255,.06)', color: '#E9C987' }}>Только Пиратская бухта</button>
        <div className="text-[12px] text-gray text-center mt-2.5 leading-snug">Тарифы и оплата откроются на странице S010. После оплаты доступ появится здесь сам.</div>
        {err && <div className="text-[12.5px] text-center mt-2" style={{ color: '#FF9A9A' }}>{err}</div>}
      </div>
    </div>
  )
}
