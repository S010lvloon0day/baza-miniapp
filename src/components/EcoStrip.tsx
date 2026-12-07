// «Ещё в S010»: другие сервисы экосистемы — чтобы человек знал, что есть не только этот бот
const ECO = [
  { bot: 'S010_ECOBOT', t: 'Все сервисы S010', s: 'Одно приложение', c: '#2A7FD4', e: '🧩' },
  { bot: 's010kinobot', t: 'Кино', s: 'Фильмы и сериалы', c: '#C0473A', e: '🎬' },
  { bot: 's010_en_bot', t: 'Английский', s: 'Учим вместе, дуэли', c: '#3A78C0', e: '🇬🇧' },
  { bot: 'gmail_s010lvloon_bot', t: 'Почта', s: 'Временные ящики', c: '#6A5AC0', e: '✉️' },
  { bot: 'garantS010_bot', t: 'Гарант', s: 'Безопасные сделки', c: '#3A8A5A', e: '🛡' },
]

export default function EcoStrip() {
  const open = (b: string) => {
    const u = 'https://t.me/' + b
    const tg = (window as any).Telegram?.WebApp
    if (tg?.openTelegramLink) tg.openTelegramLink(u); else window.open(u, '_blank')
  }
  return (
    <section className="mt-6">
      <div className="px-4 mb-2 flex items-baseline justify-between">
        <h3 className="text-[17px] font-bold text-white">Ещё в S010</h3>
        <span className="text-[12px] text-gray2">другие наши сервисы</span>
      </div>
      <div className="flex gap-2.5 overflow-x-auto px-4 pb-1" style={{ scrollbarWidth: 'none' }}>
        {ECO.map((x) => (
          <button key={x.bot} onClick={() => open(x.bot)} className="shrink-0 w-[136px] text-left rounded-2xl p-3"
            style={{ background: `linear-gradient(160deg, ${x.c}38, rgba(255,255,255,.04))`, border: '1px solid rgba(255,255,255,.08)' }}>
            <span className="text-[24px] leading-none">{x.e}</span>
            <b className="block mt-2 text-[14px] text-white">{x.t}</b>
            <span className="block text-[12px] text-gray2 mt-0.5">{x.s}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
