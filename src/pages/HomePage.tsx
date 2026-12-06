import { useEffect, useState, useRef } from 'react'
import SkeletonList from '../components/Skeleton'
import { api } from '../api/client'
import MediaTypeIcon from '../components/MediaTypeIcon'
import type { Section, Material, Banner, ContinueItem, Compete } from '../api/client'
import BannerCard from '../components/BannerCard'
import Icon from '../components/Icon'
import FeaturedCard from '../components/FeaturedCard'
import PremiumBadge from '../components/PremiumBadge'
import LevelMark from '../components/LevelMark'
import { PopularBlock } from '../components/Popular'
import Globe from '../components/Globe'
import SectionArt, { POSTER_PAL, assignArts, artColors, artIndexFor } from '../components/SectionArt'
import type { ProgressData } from '../api/client'
import { sklad } from '../api/sklad'
import type { SkladStatus } from '../api/sklad'

interface Props {
  onSection: (s: Section) => void
  onMaterial: (id: number, sectionId: number) => void
  onTabCats: () => void
  onSubmit?: () => void
  onCompete?: () => void
  onChat?: () => void
  onMask?: () => void
  onSklad?: () => void
  onTempMail?: () => void
  onUpgrade?: () => void
}

const FEATURED_TITLE = 'Знания S010lvloon'
const MK_TITLE = 'Знания Маркаряна'

/* ── Пользовательский контент: кастом-эмодзи в сообщениях чата ── */
function HeroEmoji({ k, fid }: { k: string; fid: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const url = api.chatStickerUrl(fid, k === 'v' ? 'video' : k === 'a' ? 'animated' : 'image')
  useEffect(() => {
    if (k !== 'a' || !ref.current) return
    let anim: { destroy: () => void } | null = null, cancelled = false
    // анимации грузим только когда они реально нужны — не утяжеляем первый экран
    Promise.all([fetch(url).then(r => r.arrayBuffer()), import('lottie-web'), import('pako')]).then(([buf, lm, pk]) => {
      const lottie = lm.default, pakoInflate = pk.inflate
      if (cancelled || !ref.current) return
      try { const b = new Uint8Array(buf); const raw = (b[0] === 0x1f && b[1] === 0x8b) ? pakoInflate(b) : b; const data = JSON.parse(new TextDecoder().decode(raw)); anim = lottie.loadAnimation({ container: ref.current, renderer: 'svg', loop: true, autoplay: true, animationData: data }) } catch { /* */ }
    }).catch(() => {})
    return () => { cancelled = true; try { anim?.destroy() } catch { /* */ } }
  }, [url, k])
  const st = { display: 'inline-block', width: 16, height: 16, verticalAlign: '-0.2em', objectFit: 'contain' as const }
  if (k === 'a') return <span ref={ref} style={st} />
  if (k === 'v') return <video src={url} autoPlay loop muted playsInline style={st} />
  return <img src={url} alt="" style={st} />
}

function renderRich(text: string) {
  const re = /\{e:([avi]):([A-Za-z0-9_#-]+)\}/g
  const out: React.ReactNode[] = []; let last = 0, m: RegExpExecArray | null, key = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(<span key={key++}>{text.slice(last, m.index)}</span>)
    if (m[2].indexOf('#') >= 0) out.push(<span key={key++}>🙂</span>)
    else out.push(<HeroEmoji key={key++} k={m[1]} fid={m[2]} />)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(<span key={key++}>{text.slice(last)}</span>)
  return out
}

/* ── Аватары с инициалами: стабильная приглушённая палитра ── */
const AV = [
  ['linear-gradient(135deg,#00F0E0,#2F6BFF)', '#07080A', '#3DFFC8'], ['linear-gradient(135deg,#B45CFF,#FF2D8A)', '#07080A', '#D07BFF'], ['linear-gradient(135deg,#FFB000,#FF2D5F)', '#07080A', '#FFB000'],
  ['linear-gradient(135deg,#3D8BFF,#7A4DFF)', '#fff', '#8FB4FF'], ['linear-gradient(135deg,#FF5CC8,#7A4DFF)', '#fff', '#FF9DD8'], ['linear-gradient(135deg,#5CFF2E,#00C2A8)', '#07080A', '#7CF75C'],
]
const avIdx = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % AV.length }
const initials = (n: string) => {
  const p = n.replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '•'
  if (p.length > 1) return (p[0][0] + p[1][0]).toUpperCase()
  const w = n.trim()
  return (/[_\-.0-9]/.test(w) ? w.replace(/[^\p{L}]/gu, '').slice(0, 2) || w[0] : w[0]).toUpperCase()
}

function Avatar({ name, size = 28, src }: { name: string; size?: number; src?: string }) {
  const [bad, setBad] = useState(!src)
  const c = AV[avIdx(name)]
  return (
    <div className="rounded-[35%] shrink-0 grid place-items-center overflow-hidden font-extrabold"
      style={{ width: size, height: size, background: c[0], color: c[1], fontSize: Math.round(size * 0.38) }}>
      {bad ? initials(name) : <img src={src} alt="" className="w-full h-full object-cover" onError={() => setBad(true)} />}
    </div>
  )
}

/* ── Время до конца недели (вс 23:59:59 МСК) ── */
function weekLeft() {
  const MSK = 3 * 3600_000
  const now = Date.now()
  const m = new Date(now + MSK)
  const dow = m.getUTCDay() // 0 = вс
  const daysToSun = (7 - dow) % 7
  const end = Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), m.getUTCDate() + daysToSun, 23, 59, 59) - MSK
  const left = Math.max(0, end - now)
  return { d: Math.floor(left / 86400_000), h: Math.floor(left / 3600_000) % 24, min: Math.floor(left / 60_000) % 60 }
}


/* ── Мелкие помощники нового дизайна ── */
const fmtT = (s: number) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + ':' + String(x).padStart(2, '0') }
const plural = (n: number, a: string, b: string, c: string) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c }
function weekDays(streak: number) {
  const today = (new Date().getDay() + 6) % 7
  return 'ПВСЧПСВ'.split('').map((l, k) => ({ l, s: k <= today && today - k < streak ? 'on' : k === today ? 'today' : '' }))
}
function CountUp({ to }: { to: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    let raf = 0; const t0 = performance.now() + 500
    const f = (now: number) => { const p = Math.min(1, Math.max(0, (now - t0) / 1200)); setV(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(f) }
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf)
  }, [to])
  return <span>{v}</span>
}
const HINTS = ['OSINT: поиск по фото', 'Python с нуля', 'Пентест веб-приложений', 'Linux для админа', 'Нейросети без цензуры', 'Figma и дизайн']
function TypingHint() {
  const [txt, setTxt] = useState<string | null>(null)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let alive = true, wi = -1, to = 0
    const wait = (ms: number) => new Promise<void>(r => { to = window.setTimeout(r, ms) })
    ;(async () => {
      await wait(2600)
      while (alive) {
        wi = (wi + 1) % (HINTS.length + 1)
        if (wi === HINTS.length) { setTxt(null); await wait(2800); continue }
        const w = HINTS[wi]
        for (let i = 1; i <= w.length && alive; i++) { setTxt(w.slice(0, i)); await wait(55) }
        await wait(1500)
        for (let i = w.length - 1; i >= 0 && alive; i--) { setTxt(w.slice(0, i)); await wait(22) }
        await wait(250)
      }
    })()
    return () => { alive = false; window.clearTimeout(to) }
  }, [])
  return <span className="sbar-t">{txt === null ? <>Поиск по <b>100 000+</b> курсов</> : <>{txt}<i className="caret" /></>}</span>
}

/* ── Живой чат ── */
type LiveMsg = { id: number; name: string; text: string; uid: number }
function LiveChat({ onOpen }: { onOpen?: () => void }) {
  const [msgs, setMsgs] = useState<LiveMsg[]>([])
  const [online, setOnline] = useState(0)
  const [typing, setTyping] = useState<string[]>([])
  const seen = useRef<Set<number>>(new Set())
  const first = useRef(true)
  useEffect(() => {
    let alive = true
    const load = () => api.chat().then(r => {
      if (!alive) return
      const list = r.messages.filter(m => !m.deleted && (m.text || m.has_media)).slice(-3)
        .map(m => ({ id: m.id, name: m.name, uid: m.user_id, text: m.text || (m.type === 'voice' ? 'Голосовое сообщение' : m.type === 'sticker' ? 'Стикер' : m.type === 'gif' ? 'GIF' : 'Фото') }))
      setMsgs(list); setOnline(r.online); setTyping(r.typing ?? [])
    }).catch(() => {})
    load()
    const t = window.setInterval(() => { if (!document.hidden) load() }, 3500)
    return () => { alive = false; window.clearInterval(t) }
  }, [])
  useEffect(() => {
    const t = window.setTimeout(() => { msgs.forEach(m => seen.current.add(m.id)); first.current = false }, 500)
    return () => window.clearTimeout(t)
  }, [msgs])

  return (
    <div className="card-violet px-3.5 pt-3.5 pb-3 cursor-pointer" onClick={onOpen}>
      <div className="flex items-center gap-2.5 mb-3">
        <span className="tile-violet w-[34px] h-[34px] shrink-0"><Icon name="chat" size={17} accent="#fff" /></span>
        <div className="flex-1 min-w-0">
          <div className="font-display font-semibold text-[15px] leading-tight">Чат базы</div>
          <div className="flex items-center gap-1.5 mt-1 text-[12.5px] text-[#B9B0E6] tabular-nums">
            <span className="pulse-dot" />{online} в сети
          </div>
        </div>
        <div className="flex">
          {Array.from(new Set(msgs.map(m => m.name))).slice(0, 3).map((n, i) => (
            <div key={n} style={{ marginLeft: i ? -7 : 0 }} className="rounded-full border-2 border-[#15123A]"><Avatar name={n} size={24} /></div>
          ))}
        </div>
      </div>

      <div className={`flex flex-col justify-end gap-1.5 ${msgs.length ? 'min-h-[120px]' : ''}`}>
        {msgs.length === 0 ? (
          <div className="text-[13.5px] text-[#B9B0E6] py-2 text-center">Здесь пока тихо. Напишите первым.</div>
        ) : msgs.map(m => {
          const c = AV[avIdx(m.name)]
          return (
            <div key={m.id} className={`flex items-end gap-2 ${seen.current.has(m.id) || first.current ? '' : 'anim-in'}`}>
              <Avatar name={m.name} size={26} src={api.chatAvatarUrl(m.uid)} />
              <div className="max-w-[85%] min-w-0 rounded-[14px] rounded-bl-[5px] bg-white/[.07] px-2.5 py-1.5 text-[13.5px] leading-snug">
                <div className="text-[12px] font-semibold mb-px truncate" style={{ color: c[2] }}>{m.name}</div>
                <div className="break-words line-clamp-2">{renderRich(m.text)}</div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="h-4 mt-2 mb-2.5 px-0.5 flex items-center gap-1.5 text-[12px] text-[#B9B0E6]">
        {typing.length > 0 && <><span className="typing-dots"><i /><i /><i /></span>{typing[0]}{typing.length > 1 ? ` и ещё ${typing.length - 1}` : ''} печатает</>}
      </div>

      <div className="flex items-center justify-between h-[42px] rounded-full pl-3.5 pr-1 bg-white/[.07] border border-white/10 text-[14px] text-[#A99CD9]">
        <span>Написать в чат…</span>
        <span className="w-[34px] h-[34px] rounded-full bg-purple grid place-items-center text-white">
          <Icon name="send" size={16} accent="#fff" style={{ transform: 'translate(-1px,1px)' }} />
        </span>
      </div>
    </div>
  )
}

/* ── Рейтинг недели ── */
const RING: Record<number, string> = {
  1: 'conic-gradient(from 200deg,#FFF0BE,#E9C987,#C8912B,#F3DDA6,#FFF0BE)',
  2: 'conic-gradient(from 200deg,#F4F7FD,#AEB9CF,#7C88A3,#DDE4F2,#F4F7FD)',
  3: 'conic-gradient(from 200deg,#FFD2A8,#D88B4E,#9A5424,#F0B07A,#FFD2A8)',
}
const MEDAL: Record<number, [string, string]> = {
  1: ['linear-gradient(135deg,#FFDF80,#F2B43A 55%,#D9911A)', '#2B1A02'],
  2: ['linear-gradient(180deg,#E3E9F5,#9AA6BF)', '#141A28'],
  3: ['linear-gradient(180deg,#EDB07D,#A8622E)', '#2A1404'],
}

function Seg({ v, u }: { v: number; u: string }) {
  return (
    <span className="flex items-baseline gap-px h-5 px-[5px] rounded-md bg-gold/[.12]" style={{ boxShadow: 'inset 0 1px 0 rgba(255,236,170,.12)' }}>
      <b className="font-display font-semibold text-[11.5px] leading-5 tabular-nums bg-clip-text text-transparent"
        style={{ backgroundImage: 'linear-gradient(180deg,#FFF1C2,#E9C987)' }}>{v}</b>
      <i className="not-italic text-[9.5px] font-medium text-[#C9B27A]">{u}</i>
    </span>
  )
}

function MaskCard({ onOpen }: { onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="card w-full text-left px-3.5 py-3.5 flex items-center gap-3 active:scale-[.99] transition-transform"
      style={{ background: 'radial-gradient(120% 140% at 0% 0%, rgba(118,87,255,.30), transparent 65%), radial-gradient(90% 120% at 100% 100%, rgba(138,120,255,.14), transparent 60%), #121318', borderColor: 'rgba(160,135,255,.32)' }}>
      <span className="tile-violet w-[44px] h-[44px] shrink-0"><Icon name="mask" size={22} accent="#fff" /></span>
      <span className="flex-1 min-w-0">
        <span className="block font-display font-semibold text-[15px]">Сними маску</span>
        <span className="block text-[12.5px] text-gray mt-0.5">Пройди испытания — первый получает приз</span>
      </span>
      <span className="gold-metal sheen rounded-full px-2.5 h-7 flex items-center text-[12px] font-semibold text-[#2B1A02] relative shrink-0"><span className="relative z-[1]">80 USDT</span></span>
    </button>
  )
}

function WeekRating({ c, onOpen, onPlay }: { c: Compete; onOpen?: () => void; onPlay: () => void }) {
  const [left, setLeft] = useState(weekLeft)
  useEffect(() => { const t = window.setInterval(() => setLeft(weekLeft()), 30_000); return () => window.clearInterval(t) }, [])
  const top = c.board_week.slice(0, 3)
  const order = [top[1], top[0], top[2]].filter(Boolean)
  const pos = c.pos_week
  const ahead = pos && pos > 1 ? c.board_week.find(r => r.rank === pos - 1) : undefined
  const gap = ahead ? Math.max(1, ahead.xp - c.week_xp + 1) : 0
  const pct = ahead && ahead.xp > 0 ? Math.min(100, Math.round((c.week_xp / ahead.xp) * 100)) : pos === 1 ? 100 : 0

  return (
    <div className="card-gold px-3.5 pt-4 pb-3.5">
      <button onClick={onOpen} className="w-full flex items-center gap-2.5 text-left">
        <span className="gold-metal sheen sheen-d2 w-[34px] h-[34px] rounded-[11px] grid place-items-center shrink-0">
          <Icon name="crown" size={17} accent="#3A2300" className="relative z-[1]" />
        </span>
        <div className="flex-1 min-w-0">
          <div className="font-display font-semibold text-[15px] leading-tight whitespace-nowrap">Рейтинг недели</div>
          <div className="flex items-center gap-2 mt-1.5">
            <span className="text-[12px] text-[#CDBB8E]">до финиша</span>
            <span className="flex items-center gap-0.5" aria-label={`До конца недели ${left.d} д ${left.h} ч ${left.min} мин`}>
              <Seg v={left.d} u="д" /><span className="font-display text-[10px] text-gold/50">:</span>
              <Seg v={left.h} u="ч" /><span className="font-display text-[10px] text-gold/50">:</span>
              <Seg v={left.min} u="м" />
            </span>
          </div>
        </div>
        <Icon name="chevR" size={16} className="text-gray2" />
      </button>

      {order.length > 0 ? (
        <div className="grid grid-cols-[1fr_1.15fr_1fr] items-end mt-4 mb-1">
          {[top[1], top[0], top[2]].map((r, i) => r ? (
            <div key={r.rank} className="flex flex-col items-center text-center gap-[3px] min-w-0">
              {r.rank === 1 && <Icon name="crown" size={20} className="text-gold mb-0.5" accent="#E9C987" />}
              <div className="relative rounded-full p-[3px]" style={{ background: RING[r.rank] }}>
                <div className="rounded-full border-2 border-[#14120A]"><Avatar name={r.name} size={r.rank === 1 ? 60 : 48} /></div>
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 min-w-[22px] h-[22px] rounded-full grid place-items-center text-[11.5px] font-bold border-2 border-[#14120A]"
                  style={{ background: MEDAL[r.rank][0], color: MEDAL[r.rank][1] }}>{r.rank}</span>
              </div>
              <b className={`mt-1.5 font-semibold truncate max-w-full px-1 ${r.rank === 1 ? 'text-[14.5px]' : 'text-[13px]'} ${r.is_me ? 'text-green' : ''}`}>{r.is_me ? 'Вы' : r.name}</b>
              <small className={`text-[12px] tabular-nums ${r.rank === 1 ? 'text-gold font-semibold' : 'text-gray'}`}>{r.xp.toLocaleString('ru-RU')} XP</small>
              {!!c.week?.prizes?.[r.rank - 1] && <span className="mt-0.5 h-[20px] px-2 rounded-full grid place-items-center text-[10.5px] font-semibold text-gold bg-gold/[.12]">+{c.week.prizes[r.rank - 1]} дн. Premium</span>}
            </div>
          ) : <div key={`e${i}`} />)}
        </div>
      ) : (
        <div className="text-[13px] text-gray text-center py-5">Неделя только началась. Первый урок — и вы в таблице.</div>
      )}

      <div className="relative mt-3.5 rounded-2xl px-3 py-2.5 border border-[rgba(160,135,255,.45)]"
        style={{ background: 'radial-gradient(120% 140% at 0% 0%,rgba(108,76,255,.28),transparent 70%),rgba(255,255,255,.03)' }}>
        <div className="flex items-center gap-3">
          <span className="w-7 h-7 rounded-full grid place-items-center font-display font-semibold text-[12.5px] bg-purple/20 text-violet tabular-nums shrink-0">{pos ?? '—'}</span>
          <div className="flex-1 min-w-0">
            <b className="text-[14px] font-semibold tabular-nums">Вы · {c.week_xp.toLocaleString('ru-RU')} XP</b>
            <div className="mt-[7px] h-[6px] rounded-full bg-white/[.08] overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'linear-gradient(90deg,#6E4CF5,#A58BFF)' }} />
            </div>
          </div>
          <div className="text-right leading-tight shrink-0">
            {ahead ? (<><b className="text-gold text-[14px] tabular-nums">{gap} XP</b><br /><small className="text-[11.5px] text-gray">до {ahead.rank}-го</small></>)
              : pos === 1 ? <small className="text-[12px] text-gold font-semibold">Вы лидер</small>
              : <small className="text-[11.5px] text-gray">вне таблицы</small>}
          </div>
        </div>
      </div>

      <button onClick={onPlay} className="btn-primary w-full mt-2.5 !h-[50px] !justify-start !gap-2.5 pl-2 pr-2">
        <span className="w-[34px] h-[34px] rounded-[11px] bg-[#241770] grid place-items-center text-[#A596FF] shrink-0" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,.12)' }}>
          <Icon name="play" size={12} accent="#A596FF" />
        </span>
        <span className="flex-1 text-left text-[14px]">Пройти урок</span>
        <span className="gold-metal rounded-[10px] h-[30px] px-2.5 grid place-items-center font-display font-semibold text-[12px] text-[#3A2300]" style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,.6),inset 0 -1px 0 rgba(90,50,0,.45)' }}>
          +{gap > 0 && gap <= 200 ? gap : 20} XP
        </span>
      </button>
    </div>
  )
}

export default function HomePage({ onSection, onMaterial, onTabCats, onCompete, onChat, onMask, onSklad, onTempMail, onUpgrade }: Props) {
  const [quota, setQuota] = useState<SkladStatus | null>(null)
  const [prog, setProg] = useState<ProgressData | null>(null)
  const [sections, setSections] = useState<Section[]>([])
  const [recent, setRecent] = useState<Material[]>([])
  const [banners, setBanners] = useState<Banner[]>([])
  const [todayCount, setTodayCount] = useState(0)
  const [totalMats, setTotalMats] = useState(0)
  const [loading, setLoading] = useState(true)
  const [cont, setCont] = useState<ContinueItem[]>([])
  const [, setName] = useState('')
  const [premium, setPremium] = useState(false)
  const [compete, setCompete] = useState<Compete | null>(null)

  useEffect(() => {
    api.watchContinue().then(d => setCont(d.items ?? [])).catch(() => {})
    api.profile().then(p => { setName((p.name || '').split(' ')[0]); setPremium(!!p.is_premium) }).catch(() => {})
    api.compete().then(setCompete).catch(() => {})
    sklad.status().then(setQuota).catch(() => {})
    api.myProgress().then(setProg).catch(() => {})
  }, [])

  useEffect(() => {
    let alive = true
    ;(async () => {
      const [d, b, rd] = await Promise.all([
        api.sections().catch(() => ({ sections: [] as Section[] })),
        api.banner().catch(() => ({ banners: [] as Banner[] })),
        api.recent().catch(() => ({ materials: [] as Material[], today_count: 0, today_sections: [], total_count: 0 })),
      ])
      if (!alive) return
      setSections(d.sections.filter(s => !s.parent_id))
      setBanners(b.banners ?? [])
      setRecent((rd.materials ?? []).slice(0, 4))
      setTodayCount(rd.today_count ?? 0)
      setTotalMats((rd as { total_count?: number }).total_count ?? 0)
      setLoading(false)
    })()
    return () => { alive = false }
  }, [])

  if (loading) return (
    <SkeletonList />
  )

  const featured = sections.find(s => s.title === FEATURED_TITLE)
  const mkSec = sections.find(s => s.title === MK_TITLE)
  const shelf = sections.filter(s => s !== featured && s !== mkSec)
  const c0 = cont[0]
  const minute = c0 ? Math.floor(c0.position / 60) : 0
  const playNext = () => { if (c0) onMaterial(c0.id, c0.section_id); else onTabCats() }

  return (
    <div className="flex-1 overflow-y-auto pb-navsafe">
      <div className="px-3.5 pt-1 flex flex-col gap-3">

        {/* Поиск курсов — строка с печатающимися примерами и квотой */}
        {onSklad && (() => {
          const isPrem = quota ? quota.premium : premium
          const limit = quota?.limit ?? (isPrem ? 5 : 1)
          const used = Math.min(limit, quota?.used_today ?? 0)
          const left = Math.max(0, limit - used)
          return (
            <div className="anim-up flex flex-col gap-2" style={{ animationDelay: '.04s' }}>
              <button onClick={onSklad} className="sbar">
                <Icon name="search" size={20} accent="current" />
                <TypingHint />
                <span className={`sbar-q ${isPrem ? 'p' : ''}`}>
                  <i>{Array.from({ length: limit }, (_, k) => <u key={k} className={k < left ? 'a' : ''} style={{ animationDelay: `${0.9 + k * 0.15}s` }} />)}</i>
                  {left}/{limit}
                </span>
              </button>
              <div className="sbar-note">
                <span>Новых курсов сегодня: <b>{left}</b> из {limit} · {isPrem ? 'готовые ⚡ без лимита' : 'готовых ⚡ 5 в день'}</span>
                {!isPrem && <button onClick={onUpgrade ?? onSklad} className="sbar-up"><Icon name="crown" size={12} accent="current" />5 новых с Premium</button>}
              </div>
            </div>
          )
        })()}

        {/* Временная почта — заметный промо-блок сразу под поиском */}
        {onTempMail && (
          <button onClick={onTempMail} className="anim-up relative w-full overflow-hidden rounded-[20px] p-[1.5px] text-left active:scale-[.99] transition-transform" style={{ animationDelay: '.07s', background: 'linear-gradient(120deg,#7657FF,#3D8BFF 55%,#3DFFC8)' }}>
            <span className="relative flex items-center gap-3.5 rounded-[19px] px-4 py-4" style={{ background: 'radial-gradient(420px 140px at 0% 0%, rgba(118,87,255,.28), transparent 70%), #101116' }}>
              <span className="shrink-0 w-[52px] h-[52px] rounded-2xl flex items-center justify-center text-white" style={{ background: 'linear-gradient(135deg,#7657FF,#3D8BFF)', boxShadow: '0 8px 24px rgba(118,87,255,.45)' }}>
                <Icon name="send" size={24} accent="#fff" />
              </span>
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-2">
                  <span className="text-[16.5px] font-bold text-white">Временная почта</span>
                  <span className="px-1.5 py-[1px] rounded-md text-[10px] font-bold tracking-wide text-[#0B0C10]" style={{ background: '#3DFFC8' }}>НОВОЕ</span>
                </span>
                <span className="block mt-0.5 text-[12.5px] leading-snug text-white/70">Свой адрес @s010lvloon.com за секунду — письма и коды прямо здесь</span>
              </span>
              <span className="shrink-0 flex flex-col items-end gap-1">
                {!premium && <span className="flex items-center gap-1 text-[10.5px] text-[#FFC94D]"><Icon name="crown" size={11} accent="current" />Premium</span>}
                <span className="w-8 h-8 rounded-full bg-white/[.08] flex items-center justify-center text-white text-[16px]">→</span>
              </span>
            </span>
          </button>
        )}

        {/* Глобус + продолжить */}
        <div className="hero-v2 anim-up" style={{ animationDelay: '.1s' }}>
          <i className="hv-g1" /><i className="hv-g2" /><i className="hv-g3" />
          <div className="hv-globe"><Globe labels={shelf.slice(0, 8).map(s => s.title)} onPick={i => shelf[i] && onSection(shelf[i])} /></div>
          <i className="hv-shade" />
          <div className="hv-top">
            <span />
            {premium && <PremiumBadge />}
          </div>
          <div className="hv-body">
            {c0 ? (() => {
              const words = c0.title.split(' ')
              const cut = Math.max(1, Math.ceil(words.length / 2))
              const dur = c0.duration || 0
              const pos = Math.min(c0.position, dur || c0.position)
              const segs = 14, filled = dur ? (pos / dur) * segs : 0
              return (<>
                <span className="hv-lesson"><b>{c0.section_title}</b>{minute >= 1 && <><s />{minute}-я минута</>}</span>
                <h1 className="hv-title">{words.slice(0, cut).join(' ')}{words.length > 1 && <><br /><span>{words.slice(cut).join(' ')}</span></>}</h1>
                {dur > 0 && (
                  <div>
                    <div className="segs">{Array.from({ length: segs }, (_, k) => <i key={k} className={k + 1 <= filled ? 'f' : k < filled ? 'h' : ''} style={{ animationDelay: `${0.6 + k * 0.08}s`, ...(k < filled && k + 1 > filled ? { ['--p' as string]: `${(filled - k) * 100}%` } : {}) } as React.CSSProperties} />)}</div>
                    <div className="segs-t"><span>{fmtT(pos)}</span><span>{fmtT(dur)}</span></div>
                  </div>
                )}
                <div className="flex items-center gap-2.5">
                  <button onClick={() => onMaterial(c0.id, c0.section_id)} className="btn-primary flex-1 !h-[56px] !text-[16px] !rounded-[20px]">
                    <Icon name="play" size={14} accent="#fff" />Продолжить
                  </button>
                  <button onClick={onTabCats} aria-label="Разделы" className="hv-ghost"><Icon name="sections" size={21} accent="current" /></button>
                </div>
              </>)
            })() : (<>
              <h1 className="hv-title">Чему научимся<br /><span>сегодня?</span></h1>
              <p className="hv-sub">{sections.length} разделов: курсы, OSINT, Linux, пентест, ИИ и многое другое.</p>
              <button onClick={onTabCats} className="btn-primary w-full !h-[56px] !text-[16px] !rounded-[20px]">Выбрать раздел</button>
            </>)}
          </div>
        </div>

        {/* Серия и прогресс */}
        {(compete || prog) && (
          <div className="bento">
            <div className="bcard anim-up" style={{ animationDelay: '.22s' }} onClick={onCompete} role="button">
              <i className="flame" />
              <span className="lab">Серия</span>
              <div className="big"><CountUp to={compete?.streak ?? 0} /><small>{plural(compete?.streak ?? 0, 'день', 'дня', 'дней')} подряд</small></div>
              <div className="week">{weekDays(compete?.streak ?? 0).map((d, k) => <span key={k} className={`d ${d.s}`}><i style={{ animationDelay: `${0.8 + k * 0.1}s` }} />{d.l}</span>)}</div>
            </div>
            <div className="bcard anim-up" style={{ animationDelay: '.3s' }} onClick={onTabCats} role="button">
              <span className="lab">Пройдено</span>
              {(() => {
                const done = prog?.done_total ?? 0, open = Math.max(done, totalMats || (prog?.opened_total ?? 0))
                const pct = open ? Math.round((done / open) * 100) : 0
                return (<>
                  <div className="ringw">
                    <svg width="96" height="96" viewBox="0 0 104 104" style={{ transform: 'rotate(-90deg)' }}>
                      <defs><linearGradient id="hrg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3DFFC8" /><stop offset="1" stopColor="#3D8BFF" /></linearGradient></defs>
                      <circle cx="52" cy="52" r="44" fill="none" stroke="#1B1D23" strokeWidth="9" />
                      <circle className="ringp" cx="52" cy="52" r="44" fill="none" stroke="url(#hrg)" strokeWidth="9" strokeLinecap="round" strokeDasharray="276.5" strokeDashoffset={276.5 * (1 - pct / 100)} />
                    </svg>
                    <b><CountUp to={pct} /><small>%</small></b>
                  </div>
                  <div className="sub">{done} из {open.toLocaleString('ru-RU')} материалов</div>
                </>)
              })()}
            </div>
          </div>
        )}

        {banners.length > 0 && (
          <div className="mt-1"><BannerCard banners={banners} /></div>
        )}

        {/* Разделы — полка постеров */}
        <section className="mt-4">
          <div className="hd2 anim-up"><h2><small>КАТАЛОГ · {sections.length} РАЗДЕЛОВ</small>Разделы</h2><button onClick={onTabCats}>Все <Icon name="chevR" size={14} accent="current" /></button></div>
          <div className="-mx-3.5 px-3.5 flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
            {(() => { const arts = assignArts(sections); return shelf.map((s, i) => {
              const ai = arts.get(s.id) ?? i
              const { c, bg } = artColors(ai)
              return (
                <button key={s.id} onClick={() => onSection(s)} style={{ ['--cv' as string]: c, ['--pbg' as string]: bg, animationDelay: `${0.12 + Math.min(i, 6) * 0.07}s` } as React.CSSProperties}
                  className="poster-v2 anim-up relative shrink-0 w-[158px] h-[226px] rounded-[26px] text-left overflow-hidden">
                  <SectionArt index={ai} />
                  <i className="pv-fade" />
                  <span className="pv-idx">{String(i + 1).padStart(2, '0')}</span>
                  {s.locked && <span className="absolute top-3 left-3.5 opacity-90"><Icon name="lock" size={14} accent="current" style={{ color: c }} /></span>}
                  <span className="pv-meta">
                    <b lang="ru" className="pv-t line-clamp-2 break-words" style={{ hyphens: 'auto' }}>{s.title}</b>
                    {s.description && <small className="pv-d line-clamp-2">{s.description}</small>}
                    <span className="pv-go">Открыть <Icon name="chevR" size={11} accent="current" /></span>
                  </span>
                </button>
              )
            }) })()}
          </div>
        </section>

        <PopularBlock onMaterial={onMaterial} />

        {/* Авторское */}
        {featured && (
          <FeaturedCard title={featured.title} onClick={() => onSection(featured)} />
        )}
        {mkSec && (
          <div className="mt-2.5"><FeaturedCard title={mkSec.title} variant="mk" onClick={() => onSection(mkSec)} /></div>
        )}

        {/* Новое */}
        {recent.length > 0 && (
          <section className="mt-4">
            <div className="hd2 anim-up"><h2><small>{todayCount > 0 ? `СЕГОДНЯ · ${todayCount} МАТЕРИАЛОВ` : 'ПОСЛЕДНИЕ ПОСТУПЛЕНИЯ'}</small>Новое</h2></div>
            <div className="nl anim-up" style={{ animationDelay: '.1s' }}>
              {recent.map((m, i) => {
                const sec = sections.find(x => x.id === m.section_id)
                const [c, bg] = sec ? (() => { const k = artColors(artIndexFor(sec)); return [k.c, k.bg] })() : POSTER_PAL[(m.section_id ?? i) % POSTER_PAL.length]
                return (
                  <button key={m.id} onClick={() => onMaterial(m.id, m.section_id)} className="nl-i" style={{ ['--c' as string]: c, ['--bg2' as string]: bg } as React.CSSProperties}>
                    <span className="nl-th" style={{ animationDelay: `${i * 0.5}s` }}><MediaTypeIcon type={m.media_type} size={30} radius={9} iconSize={16} /></span>
                    <span className="flex-1 min-w-0">
                      <b className="nl-t"><LevelMark level={(m as { title_level?: string }).title_level} />{m.title}</b>
                      <span className="nl-m"><i />{m.section_title}</span>
                    </span>
                    {m.locked ? ((m as any).paid ? <span className="shrink-0 text-[10.5px] font-semibold px-2 py-0.5 rounded-full text-gold" style={{ background: 'rgba(240,200,90,.14)' }}>Отдельно</span> : <PremiumBadge small />)
                      : i === 0 && todayCount > 0 ? <span className="nl-new">NEW</span> : null}
                    <Icon name="chevR" size={16} className="text-gray2 shrink-0" />
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {/* Игра «Сними маску» */}
        {onMask && <MaskCard onOpen={onMask} />}

        {/* Живой чат */}
        {onChat && <LiveChat onOpen={onChat} />}

        {/* Рейтинг недели */}
        {compete && <WeekRating c={compete} onOpen={onCompete} onPlay={playNext} />}

        {/* Реклама — тихая строка */}
        <button
          onClick={() => {
            const tg = (window as any).Telegram?.WebApp
            if (tg?.openTelegramLink) tg.openTelegramLink('https://t.me/S010lvloon_bot')
            else window.open('https://t.me/S010lvloon_bot', '_blank')
          }}
          className="self-start px-1 mt-3 text-[13px] text-gray2 active:text-gray"
        >
          Реклама в базе · <span className="text-gray">@S010lvloon_bot</span>
        </button>
      </div>
    </div>
  )
}
