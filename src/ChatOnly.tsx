/* Чат S010 отдельно от Базы: открывается из хаба экосистемы (?chatonly=1&topic=…&ret=…).
   Тот же ChatPage со всеми функциями; облачная синхронизация и остальное приложение не запускаются. */
import { lazy, Suspense, useEffect } from 'react'
import { setChatTopic, setChatTopicAllow, setChatTitle, setHideTopicBar } from './api/client'

const ChatPage = lazy(() => import('./pages/ChatPage'))
const tg = (window as any).Telegram?.WebApp
const sp = new URLSearchParams(location.search)
const topic = (sp.get('topic') || '').replace(/[^a-z0-9_-]/gi, '')
if (topic) setChatTopic(topic)
setChatTopicAllow((sp.get('topics') || '').split(',').map(t => t.replace(/[^a-z0-9_-]/gi, '')).filter(Boolean))
setChatTitle((sp.get('title') || '').slice(0, 40))
setHideTopicBar(true)
const ret = sp.get('ret') || ''
const RET_OK = /^https:\/\/(bazabot|hub)\.s010lvloon\.com\//.test(ret)

// embed=1 — чат открыт поверх S010 (в рамке внутри хаба): «назад» просто закрывает рамку
const EMBED = sp.get('embed') === '1' && window.parent !== window

function exit() {
  if (EMBED) { window.parent.postMessage({ s010: 'chat_close' }, location.origin); return }
  if (RET_OK) location.replace(ret)
  else tg?.close?.()
}

export default function ChatOnly() {
  useEffect(() => {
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
  }, [])
  return (
    <Suspense fallback={null}>
      <ChatPage onBack={exit} onOpenMaterial={(id: number) => tg?.openTelegramLink?.(`https://t.me/s010lvloonbazabot?startapp=m${id}`)} />
    </Suspense>
  )
}
