/* Чат S010 отдельно от Базы: открывается из хаба экосистемы (?chatonly=1&topic=…&ret=…).
   Тот же ChatPage со всеми функциями; облачная синхронизация и остальное приложение не запускаются. */
import { lazy, Suspense, useEffect, useState } from 'react'
import { api, setChatTopic, setChatTopicAllow, setChatTitle, setHideTopicBar } from './api/client'

const ChatPage = lazy(() => import('./pages/ChatPage'))
const tg = (window as any).Telegram?.WebApp
const sp = new URLSearchParams(location.search)
const clean = (t: string) => (t || '').replace(/[^a-z0-9_-]/gi, '')
function applyRoom(topic: string, topics: string, title: string) {
  if (clean(topic)) setChatTopic(clean(topic))
  setChatTopicAllow((topics || '').split(',').map(clean).filter(Boolean))
  setChatTitle((title || '').slice(0, 40))
}
applyRoom(sp.get('topic') || '', sp.get('topics') || '', sp.get('title') || '')
setHideTopicBar(true)
const ret = sp.get('ret') || ''
const RET_OK = /^https:\/\/(bazabot|hub)\.s010lvloon\.com\//.test(ret)

// embed=1 — чат открыт поверх S010 (в рамке внутри хаба): «назад» просто закрывает рамку
const EMBED = sp.get('embed') === '1' && window.parent !== window
// warm=1 — рамка заранее загружена в фоне и ждёт команды хаба «покажи комнату X»: чат открывается мгновенно
const WARM = EMBED && sp.get('warm') === '1'

// заранее взятая лента: первый запрос открытого чата получает её сразу, без ожидания сети
let PRE: { topic: string; at: number; p: Promise<any> } | null = null
const prefetch = (topic: string) => {
  if (PRE && PRE.topic === topic && Date.now() - PRE.at < 10000) return
  setChatTopic(topic)
  const p = api.chat(); p.catch(() => {})
  PRE = { topic, at: Date.now(), p }
}
if (WARM) {
  const orig = api.chat
  ;(api as any).chat = (after?: number) => {
    const pre = PRE
    if (!after && pre) { PRE = null; if (Date.now() - pre.at < 45000) return pre.p.catch(() => orig()) }
    return orig(after)
  }
  prefetch(clean(sp.get('topic') || 's010'))
}

function exit() {
  if (EMBED) { window.parent.postMessage({ s010: 'chat_close' }, location.origin); return }
  if (RET_OK) location.replace(ret)
  else tg?.close?.()
}

export default function ChatOnly() {
  const [shown, setShown] = useState(!WARM)
  useEffect(() => {
    if (!WARM) return
    const onMsg = (e: MessageEvent) => {
      if (e.source !== window.parent || !e.data || typeof e.data !== 'object') return
      const d = e.data as any
      if (d.s010 === 'chat_warm') { prefetch(clean(sp.get('topic') || 's010')); return }
      if (d.s010 !== 'chat_show') return
      const t = clean(d.topic)
      if (PRE && PRE.topic !== t) PRE = null
      applyRoom(t, d.topics || '', d.title || '')
      setShown(true)
    }
    window.addEventListener('message', onMsg)
    window.parent.postMessage({ s010: 'chat_ready' }, location.origin)
    return () => window.removeEventListener('message', onMsg)
  }, [])
  useEffect(() => {
    if (!shown) return
    try { tg?.ready?.(); tg?.expand?.() } catch { /* */ }
    tg?.BackButton?.show?.()
    tg?.BackButton?.onClick?.(exit)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'F11') return
      e.preventDefault()
      try { if (tg?.isFullscreen) tg.exitFullscreen(); else tg?.requestFullscreen?.() } catch { /* */ }
    }
    window.addEventListener('keydown', onKey)
    return () => { tg?.BackButton?.offClick?.(exit); window.removeEventListener('keydown', onKey) }
  }, [shown])
  if (!shown) return null
  return (
    <Suspense fallback={null}>
      <ChatPage onBack={exit} onOpenMaterial={(id: number) => tg?.openTelegramLink?.(`https://t.me/s010lvloonbazabot?startapp=m${id}`)} />
    </Suspense>
  )
}
