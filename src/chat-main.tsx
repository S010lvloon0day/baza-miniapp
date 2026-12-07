// Отдельная лёгкая точка входа: только чат S010 (без всего приложения Бухты) — открывается из хаба в разы быстрее
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import ChatOnly from './ChatOnly'
import './pages/ChatPage'   // экран чата и всё нужное ему — в первой волне загрузки (modulepreload)
import ErrorBoundary from './components/ErrorBoundary'

try {
  const tg = (window as any).Telegram?.WebApp
  tg?.setHeaderColor?.('#07080A'); tg?.setBackgroundColor?.('#07080A'); tg?.setBottomBarColor?.('#07080A')
} catch { /* старый клиент */ }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary><ChatOnly /></ErrorBoundary>
  </StrictMode>
)
