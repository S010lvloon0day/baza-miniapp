import { useCallback, useEffect, useRef, useState } from 'react'
import Icon from '../components/Icon'
import { tempmail } from '../api/tempmail'
import type { TmBox, TmMsg, TmMsgShort, TmStatus } from '../api/tempmail'

interface TgWebApp {
  showConfirm?: (text: string, cb: (ok: boolean) => void) => void
  HapticFeedback?: { notificationOccurred?: (t: string) => void }
  openLink?: (url: string) => void
}
const tg = (window as unknown as { Telegram?: { WebApp?: TgWebApp } }).Telegram?.WebApp
const confirmBox = (text: string): Promise<boolean> =>
  new Promise(resolve => { if (tg?.showConfirm) tg.showConfirm(text, ok => resolve(ok)); else resolve(window.confirm(text)) })

const copy = async (s: string) => {
  try { await navigator.clipboard.writeText(s) } catch {
    const t = document.createElement('textarea'); t.value = s; document.body.appendChild(t); t.select()
    try { document.execCommand('copy') } catch { /* */ } t.remove()
  }
  tg?.HapticFeedback?.notificationOccurred?.('success')
}

const left = (exp: number) => {
  const s = Math.max(0, exp - Date.now() / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h} ч ${m} мин` : `${m} мин`
}
const when = (ms: number) => {
  const d = new Date(ms), now = new Date()
  const hm = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  return d.toDateString() === now.toDateString() ? hm : `${d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}, ${hm}`
}
/** Коды подтверждения из письма: 4–8 цифр, отдельным словом. */
const findCodes = (m: TmMsg) => {
  const src = `${m.subject}\n${m.text || m.html.replace(/<[^>]+>/g, ' ')}`
  const out = new Set<string>()
  for (const x of src.matchAll(/(?<![\d#])(\d{4,8})(?!\d)/g)) { if (!/^(19|20)\d\d$/.test(x[1])) out.add(x[1]); if (out.size >= 3) break }
  return [...out]
}

const Dice = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none" /><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none" /><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
  </svg>
)

const card = 'rounded-2xl border border-white/[.07] bg-[#121318]'

function Toast({ text }: { text: string }) {
  return <div className="fixed left-1/2 -translate-x-1/2 bottom-[96px] z-50 px-4 py-2.5 rounded-xl bg-[#1E2028] border border-white/10 text-[13px] text-white shadow-lg">{text}</div>
}

function MessageView({ box, mid, onBack, onToast }: { box: TmBox; mid: string; onBack: () => void; onToast: (s: string) => void }) {
  const [m, setM] = useState<TmMsg | null>(null)
  const [err, setErr] = useState('')
  const frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    tempmail.message(box.id, mid).then(r => { if (r.message) setM(r.message); else setErr('Письмо не найдено') }).catch(() => setErr('Нет связи'))
  }, [box.id, mid])
  const fit = () => { const f = frame.current; const d = f?.contentDocument; if (f && d?.body) { f.style.height = '60px'; f.style.height = Math.min(4000, Math.max(80, d.body.scrollHeight + 28)) + 'px'; d.querySelectorAll('img').forEach(i => i.addEventListener('load', fit, { once: true })) } }

  if (err) return <div className="px-4 pt-4 text-gray text-[14px]">{err}</div>
  if (!m) return <div className="px-4 pt-6 text-center text-gray text-[13px]">Загружаю письмо…</div>
  const codes = findCodes(m)
  const doc = `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;padding:12px;font:14px/1.5 -apple-system,system-ui,sans-serif;color:#111;background:#fff;word-wrap:break-word}img{max-width:100%;height:auto}table{max-width:100%}</style></head><body>${m.html}</body></html>`
  return (
    <div className="px-4 pt-3 pb-28 flex flex-col gap-3">
      <button onClick={onBack} className="self-start flex items-center gap-1.5 text-[13px] text-green"><Icon name="back" size={14} accent="current" />Все письма</button>
      <div className={`${card} px-4 py-3`}>
        <div className="text-[16px] font-semibold text-white leading-snug break-words">{m.subject}</div>
        <div className="mt-1.5 text-[12px] text-gray break-all">от <span className="text-white/80">{m.from}</span> · {when(m.received_at)}</div>
      </div>
      {codes.length > 0 && (
        <div className={`${card} px-4 py-3`}>
          <div className="text-[11px] uppercase tracking-wide text-gray mb-2">Похоже на код подтверждения</div>
          <div className="flex flex-wrap gap-2">
            {codes.map(c => (
              <button key={c} onClick={() => { copy(c); onToast(`Код ${c} скопирован`) }}
                className="flex items-center gap-2 px-3.5 h-10 rounded-xl bg-green/15 text-green text-[18px] font-bold tracking-[.12em]">
                {c}<Icon name="copy" size={14} accent="current" />
              </button>
            ))}
          </div>
        </div>
      )}
      {m.html
        ? <iframe ref={frame} title="Письмо" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" srcDoc={doc} onLoad={fit}
            className="w-full rounded-2xl bg-white border-0" style={{ height: 420 }} />
        : <pre className={`${card} px-4 py-3 whitespace-pre-wrap break-words text-[13.5px] text-white/90 font-sans`}>{m.text || '(пустое письмо)'}</pre>}
    </div>
  )
}

function BoxView({ box, onBack, onToast, onDeleted }: { box: TmBox; onBack: () => void; onToast: (s: string) => void; onDeleted: () => void }) {
  const [msgs, setMsgs] = useState<TmMsgShort[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [, tick] = useState(0)
  const load = useCallback(() => tempmail.messages(box.id).then(r => { if (r.messages) setMsgs(r.messages) }).catch(() => { /* */ }), [box.id])
  useEffect(() => {
    load()
    const t = window.setInterval(() => { if (!document.hidden) load(); tick(x => x + 1) }, 5000)
    return () => window.clearInterval(t)
  }, [load])

  if (open) return <MessageView box={box} mid={open} onBack={() => setOpen(null)} onToast={onToast} />

  const del = async () => {
    if (!(await confirmBox(`Удалить ящик ${box.email} вместе с письмами?`))) return
    await tempmail.remove(box.id); onToast('Ящик удалён'); onDeleted()
  }
  return (
    <div className="px-4 pt-3 pb-28 flex flex-col gap-3">
      <button onClick={onBack} className="self-start flex items-center gap-1.5 text-[13px] text-green"><Icon name="back" size={14} accent="current" />Мои ящики</button>
      <div className={`${card} px-4 py-3.5`}>
        <button onClick={() => { copy(box.email); onToast('Адрес скопирован') }} className="w-full flex items-center gap-2 text-left">
          <span className="flex-1 min-w-0 text-[16px] font-semibold text-white break-all">{box.email}</span>
          <Icon name="copy" size={18} accent="current" />
        </button>
        <div className="mt-2 flex items-center gap-3 text-[12px] text-gray">
          <span className="flex items-center gap-1"><Icon name="clock" size={12} accent="current" />ещё {left(box.expires_at)}</span>
          <span className="flex items-center gap-1.5"><i className="w-[7px] h-[7px] rounded-full bg-green animate-pulse" />ждём письма</span>
          <button onClick={del} className="ml-auto flex items-center gap-1 text-[#FF8A5C]"><Icon name="trash" size={13} accent="current" />Удалить</button>
        </div>
      </div>
      {msgs === null && <div className="text-center text-gray text-[13px] pt-4">Загружаю…</div>}
      {msgs?.length === 0 && (
        <div className={`${card} px-4 py-6 text-center`}>
          <div className="text-[14px] text-white/85">Писем пока нет</div>
          <div className="mt-1 text-[12px] text-gray">Используйте адрес при регистрации — письмо появится здесь само, обычно за 5–30 секунд.</div>
        </div>
      )}
      {msgs?.map(m => (
        <button key={m.id} onClick={() => setOpen(m.id)} className={`${card} px-4 py-3 text-left active:bg-[#16181E]`}>
          <div className="flex items-center gap-2">
            <span className="flex-1 min-w-0 truncate text-[12px] text-gray">{m.from}</span>
            <span className="shrink-0 text-[11px] text-gray">{when(m.received_at)}</span>
          </div>
          <div className="mt-0.5 text-[14px] text-white font-semibold truncate">{m.subject}</div>
        </button>
      ))}
    </div>
  )
}

export default function TempMailPage({ onUpgrade }: { onUpgrade?: () => void }) {
  const [st, setSt] = useState<TmStatus | null>(null)
  const [err, setErr] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [ttl, setTtl] = useState<1 | 24>(24)
  const [rolling, setRolling] = useState(false)
  const [openBox, setOpenBox] = useState<TmBox | null>(null)
  const [toast, setToast] = useState('')
  const showToast = (s: string) => { setToast(s); window.setTimeout(() => setToast(''), 2200) }
  const load = useCallback(() => tempmail.status().then(r => { if (r.error) setErr(r.error); else setSt(r) }).catch(() => setErr('network')), [])
  useEffect(() => { load() }, [load])

  const create = async () => {
    setBusy(true)
    const r = await tempmail.create(name.trim().toLowerCase(), ttl).catch(() => ({ error: 'network', text: 'Нет связи' } as const))
    setBusy(false)
    if ('box' in r && r.box) { setName(''); showToast('Ящик создан'); await load(); setOpenBox(r.box); copy(r.box.email) }
    else showToast(r.text || 'Не удалось создать ящик')
  }

  const roll = async () => {
    setRolling(true)
    const r = await tempmail.suggest().catch(() => null)
    setRolling(false)
    if (r?.name) { setName(r.name); tg?.HapticFeedback?.notificationOccurred?.('success') }
  }

  return (
    <>
      {toast && <Toast text={toast} />}
      {openBox ? (
        <BoxView box={openBox} onBack={() => { setOpenBox(null); load() }} onToast={showToast} onDeleted={() => { setOpenBox(null); load() }} />
      ) : err ? (
        <div className="px-4 pt-6 text-center text-gray text-[14px]">{err === 'network' ? 'Нет связи с сервером' : 'Временная почта сейчас недоступна'}</div>
      ) : !st ? (
        <div className="px-4 pt-6 text-center text-gray text-[13px]">Загружаю…</div>
      ) : !st.premium ? (
        <div className="px-4 pt-4 pb-28">
          <div className={`${card} px-5 py-6 text-center`}>
            <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-green/15 text-green flex items-center justify-center"><Icon name="lock" size={22} accent="current" /></div>
            <div className="text-[17px] font-semibold text-white">Временная почта — в Premium</div>
            <div className="mt-2 text-[13px] text-gray leading-relaxed">Одноразовые адреса <b className="text-white/80">@{st.domain}</b> для регистраций и проверок: письма и коды приходят прямо сюда. До {st.max} ящиков, каждый живёт {st.ttl_h} ч.</div>
            {onUpgrade && <button onClick={onUpgrade} className="btn-primary w-full mt-4 !h-[50px] !rounded-[16px]"><Icon name="crown" size={14} accent="#fff" />Оформить Premium</button>}
          </div>
        </div>
      ) : (
        <div className="px-4 pt-3 pb-28 flex flex-col gap-3">
          <div className={`${card} px-4 py-3.5`}>
            <div className="text-[15px] font-semibold text-white">Новый ящик</div>
            <div className="mt-0.5 text-[12px] text-gray">Впишите своё имя или нажмите на кубик — подставим случайное. Пустое поле тоже даст случайный адрес.</div>
            <div className="mt-3 flex items-center rounded-xl bg-[#0C0D11] border border-white/[.08] overflow-hidden">
              <input value={name} onChange={e => setName(e.target.value.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 30))}
                placeholder="случайное имя" autoCapitalize="none" autoCorrect="off" spellCheck={false}
                className="flex-1 min-w-0 bg-transparent px-3 h-11 text-[14px] text-white outline-none placeholder:text-white/30" />
              <span className="shrink-0 pr-2 text-[13px] text-gray">@{st.domain}</span>
              <button onClick={roll} disabled={rolling} aria-label="Случайное имя" title="Случайное имя"
                className={`shrink-0 w-11 h-11 border-l border-white/[.08] text-green flex items-center justify-center active:bg-white/[.06] ${rolling ? 'animate-spin' : ''}`}><Dice /></button>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="whitespace-nowrap text-[12px] text-gray mr-1">Живёт:</span>
              {([1, 24] as const).filter(h => h <= st.ttl_h).map(h => (
                <button key={h} onClick={() => setTtl(h)}
                  className={`whitespace-nowrap px-3 h-8 rounded-lg text-[12.5px] font-semibold ${ttl === h ? 'bg-green/20 text-green' : 'bg-white/[.05] text-white/70'}`}>{h === 1 ? '1 час' : `${h} часа`}</button>
              ))}
              <span className="ml-auto text-right text-[11px] leading-tight text-gray">затем удалится<br />вместе с письмами</span>
            </div>
            <button onClick={create} disabled={busy || st.boxes.length >= st.max}
              className="btn-primary w-full mt-3 !h-[48px] !rounded-[14px] disabled:opacity-50">
              <Icon name="plus" size={14} accent="#fff" />{st.boxes.length >= st.max ? `Максимум ${st.max} ящика` : busy ? 'Создаю…' : 'Создать адрес'}
            </button>
          </div>

          <div className="flex items-center justify-between px-1 pt-1">
            <span className="text-[12px] uppercase tracking-wide text-gray">Мои ящики</span>
            <span className="text-[12px] text-gray">{st.boxes.length} из {st.max}</span>
          </div>
          {st.boxes.length === 0 && <div className={`${card} px-4 py-5 text-center text-[13px] text-gray`}>Ящиков пока нет</div>}
          {st.boxes.map(b => (
            <div key={b.id} className={`${card} px-4 py-3 flex items-center gap-3`}>
              <button onClick={() => setOpenBox(b)} className="flex-1 min-w-0 text-left">
                <div className="text-[14.5px] text-white font-semibold break-all">{b.email}</div>
                <div className="mt-0.5 text-[11.5px] text-gray">ещё {left(b.expires_at)} · открыть письма</div>
              </button>
              <button onClick={() => { copy(b.email); showToast('Адрес скопирован') }} aria-label="Скопировать" className="shrink-0 w-10 h-10 rounded-xl bg-white/[.05] text-white/80 flex items-center justify-center"><Icon name="copy" size={16} accent="current" /></button>
            </div>
          ))}
          <div className="px-1 text-[11.5px] text-gray leading-relaxed">Не используйте временные адреса для важных аккаунтов: после удаления ящика восстановить доступ через почту не получится.</div>
        </div>
      )}
    </>
  )
}
