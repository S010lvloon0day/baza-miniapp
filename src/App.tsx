import { useState, useEffect, useCallback, lazy, Suspense } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import SplashPage from './pages/SplashPage'
import HomePage from './pages/HomePage'
import CatsPage from './pages/CatsPage'
import SearchPage from './pages/SearchPage'
import SectionPage from './pages/SectionPage'
import MaterialPage from './pages/MaterialPage'
import LibraryPage from './pages/LibraryPage'
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const CompetePage = lazy(() => import('./pages/CompetePage'))
const ChatPage = lazy(() => import('./pages/ChatPage'))
const GiveawayPage = lazy(() => import('./pages/GiveawayPage'))
const MaskGamePage = lazy(() => import('./pages/mask/MaskGamePage'))
const SubmitPage = lazy(() => import('./pages/SubmitPage'))
const SkladPage = lazy(() => import('./pages/SkladPage'))
const TempMailPage = lazy(() => import('./pages/TempMailPage'))
const CoursesListPage = lazy(() => import('./pages/courses/CoursesListPage'))
const CourseDetailPage = lazy(() => import('./pages/courses/CourseDetailPage'))
const CoursePlayer = lazy(() => import('./pages/courses/CoursePlayer'))
const AdminPage = lazy(() => import('./pages/admin/AdminPage'))
const FeedbackPage = lazy(() => import('./pages/FeedbackPage'))
import { feedback } from './api/social'
import BottomNav from './components/BottomNav'
import type { Tab } from './components/BottomNav'
import Header from './components/Header'
import NotifySheet from './components/NotifySheet'
import SkeletonList from './components/Skeleton'
import NetBanner from './components/NetBanner'
import { WelcomeSheet } from './components/Popular'
import { api } from './api/client'
import type { Section } from './api/client'
import { isBookmarked, removeBookmarkRemote, saveBookmarkRemote, syncBookmarks } from './store/bookmarks'
import { isCourseFav, isSectionFav, toggleCourseFav, toggleSectionFav } from './store/favsExtra'

const tg = (window as any).Telegram?.WebApp

/** На десктопных клиентах Telegram открываем мини-апп во весь экран сразу.
 *  requestFullscreen — Bot API 8.0+; на старых/неподдерживающих клиентах просто
 *  приходит событие fullscreenFailed, ничего не ломается. На телефоне не трогаем
 *  (там работает обычный expand), на вебе нативного фуллскрина нет. */
function fullscreenSupported() {
  return (tg?.platform === 'tdesktop' || tg?.platform === 'macos')
    && tg?.isVersionAtLeast?.('8.0') === true && typeof tg?.requestFullscreen === 'function'
}

function enterFullscreenOnDesktop() {
  try {
    // Уважаем выбор пользователя: если он выбрал оконный режим — не разворачиваем.
    const pref = localStorage.getItem('fsPref')
    if (fullscreenSupported() && pref !== 'off' && !tg.isFullscreen) {
      tg.requestFullscreen()
    }
  } catch { /* не критично */ }
}

type View =
  | { type: 'tab'; tab: Tab }
  | { type: 'section'; section: Section; page: number }
  | { type: 'material'; id: number; sectionId: number; parent?: Section }
  | { type: 'giveaway' }
  | { type: 'submit' }
  | { type: 'courses'; section: Section }
  | { type: 'course'; courseId: number; title: string }
  | { type: 'player'; courseId: number }
  | { type: 'feedback' }
  | { type: 'compete' }
  | { type: 'mask' }
  | { type: 'sklad' }
  | { type: 'tempmail' }

/** Ссылка из бота: ?m=<id> / startapp=m<id> — материал, ?feedback=1 / startapp=feedback — лента. */
function readDeepLink(): { code?: string; pay?: boolean; material?: number; feedback?: boolean; chat?: boolean; chatMsg?: number; mask?: boolean; pvp?: string } {
  const qp = new URLSearchParams(location.search)
  const sp: string = tg?.initDataUnsafe?.start_param || ''
  const m = Number(qp.get('m') || (sp.match(/^m(\d+)$/)?.[1] ?? ''))
  return {
    material: Number.isInteger(m) && m > 0 ? m : undefined,
    pay: qp.get('pay') === '1',
    feedback: qp.get('feedback') === '1' || sp === 'feedback',
    chat: qp.get('chat') === '1' || sp === 'chat' || !!qp.get('chat_msg'),
    mask: qp.get('mask') === '1' || sp === 'mask' || /^pvpw?_[A-Za-z0-9]{4,20}$/.test(sp),
    pvp: sp.match(/^pvp_([A-Za-z0-9]{4,20})$/)?.[1] ?? (sp.match(/^pvpw_([A-Za-z0-9]{4,20})$/) ? 'w_' + sp.slice(5) : undefined),   // w_ — смотреть бой
    chatMsg: Number(qp.get('chat_msg')) || undefined,
    code: sp.match(/^code_([A-Za-z0-9]{10})$/)?.[1],
  }
}

export default function App() {
  const [deepLink] = useState(readDeepLink)
  const [started, setStarted] = useState(() => !!localStorage.getItem('started') || !!deepLink.pay || !!deepLink.material || !!deepLink.code || deepLink.feedback || !!deepLink.chat)
  const [tab, setTab] = useState<Tab>(deepLink.chat ? 'chat' : deepLink.pay ? 'prof' : 'home')
  const [stack, setStack] = useState<View[]>([])
  const [bmTick, setBmTick] = useState(0)
  const [notifyOpen, setNotifyOpen] = useState(false)
  const [botUsername, setBotUsername] = useState('')
  const [upgradePending, setUpgradePending] = useState(!!deepLink.pay)
  // Квест виден только когда сервер разрешил (включён или текущий юзер — админ)
  const [giveawayVisible, setGiveawayVisible] = useState(false)
  // Игра «Сними маску» — видимость решает сервер (сначала только админы)
  const [maskVisible, setMaskVisible] = useState(false)
  // Вкладка конструктора — только для админов, признак приходит с сервера
  const [isAdmin, setIsAdmin] = useState(false)
  // Новые комментарии и оценки с прошлого просмотра ленты (только у админа)
  const [fbUnread, setFbUnread] = useState(0)
  // Непрочитанные сообщения в чате (счётчик на вкладке «Чат»)
  const [chatUnread, setChatUnread] = useState(0)
  // Отступы под оверлей Telegram в полноэкранном режиме (на ПК), чтобы шапку не перекрывало.
  const [safeInset, setSafeInset] = useState({ top: 0, right: 0, left: 0 })
  // Полноэкранный/оконный режим на ПК: текущее состояние и признак поддержки.
  const [fs, setFs] = useState<boolean>(() => !!tg?.isFullscreen)
  const [fsSupported] = useState<boolean>(() => fullscreenSupported())

  /** Открыть материал, зная только id (из ссылки бота или ленты обсуждений). */
  const openMaterialById = (id: number, replace = false) => {
    api.material(id).then(d => {
      const view: View = { type: 'material', id, sectionId: d.section_id }
      setStack(s => (replace ? [view] : [...s, view]))
    }).catch(() => {})
  }


  // чат и анимации подгружаем заранее в фоне, чтобы вкладка открывалась сразу
  useEffect(() => {
    // Раньше грузили через 2,5 с — разбор большого модуля чата подвешивал анимацию глобуса.
    // Теперь: сразу при касании вкладки «Чат» или когда пользователь ушёл со страницы с глобусом/бездействует.
    let done = false
    const go = () => { if (done) return; done = true; import('./pages/ChatPage').catch(() => {}); import('lottie-web').catch(() => {}) }
    const onDown = (e: PointerEvent) => { const el = (e.target as HTMLElement)?.closest?.('button[aria-label="Чат"]'); if (el) go() }
    document.addEventListener('pointerdown', onDown, true)
    const t = window.setTimeout(go, 20000)
    return () => { window.clearTimeout(t); document.removeEventListener('pointerdown', onDown, true) }
  }, [])

  useEffect(() => {
    tg?.expand?.()
    // не закрывать миниапп случайным смахиванием вниз (листание, фото и т.п.); закрыть можно крестиком
    try { tg?.disableVerticalSwipes?.() } catch { /* старый клиент Telegram */ }
    tg?.ready?.()
    enterFullscreenOnDesktop()
    api.config().then(c => {
      if (c.bot_username) setBotUsername(c.bot_username)
      setGiveawayVisible(!!c.giveaway_visible)
      setMaskVisible(!!c.mask_visible)
      if (c.mask_visible && deepLink.mask) setStack([{ type: 'mask' }])
      setIsAdmin(!!c.is_admin)
      if (c.is_admin && deepLink.feedback) setStack([{ type: 'feedback' }])
    }).catch(() => {})
    if (deepLink.material) openMaterialById(deepLink.material, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const refreshUnread = useCallback(() => {
    feedback.unread().then(r => {
      if (r.ok) { setFbUnread(r.total) }
    })
  }, [])

  // Счётчик непрочитанных в чате: опрашиваем, пока чат закрыт; при открытии чата обнуляем
  useEffect(() => {
    if (tab === 'chat') { setChatUnread(0); return }
    let alive = true
    const load = () => { if (!document.hidden) api.chatUnread().then(r => { if (alive) setChatUnread(r.count || 0) }).catch(() => {}) }
    load()
    const t = window.setInterval(load, 30_000)
    document.addEventListener('visibilitychange', load)
    return () => { alive = false; window.clearInterval(t); document.removeEventListener('visibilitychange', load) }
  }, [tab])

  useEffect(() => {
    if (!isAdmin) return
    refreshUnread()
    const t = window.setInterval(refreshUnread, 60_000)
    return () => window.clearInterval(t)
  }, [isAdmin, refreshUnread])

  useEffect(() => {
    if (!started) return
    syncBookmarks().finally(() => setBmTick(t => t + 1))
  }, [started])

  // Следим за безопасной зоной контента — в фуллскрине на ПК Telegram рисует свои
  // кнопки поверх, и шапку надо сдвинуть. Вне фуллскрина инсеты нулевые (без изменений).
  useEffect(() => {
    const apply = () => {
      const i = tg?.contentSafeAreaInset
      if (i) setSafeInset({ top: i.top || 0, right: i.right || 0, left: i.left || 0 })
      setFs(!!tg?.isFullscreen)
    }
    apply()
    tg?.onEvent?.('contentSafeAreaChanged', apply)
    tg?.onEvent?.('safeAreaChanged', apply)
    tg?.onEvent?.('fullscreenChanged', apply)
    return () => {
      tg?.offEvent?.('contentSafeAreaChanged', apply)
      tg?.offEvent?.('safeAreaChanged', apply)
      tg?.offEvent?.('fullscreenChanged', apply)
    }
  }, [])

  // Show/hide Telegram back button
  useEffect(() => {
    if (!started) return
    if (stack.length > 0) {
      tg?.BackButton?.show?.()
      tg?.BackButton?.onClick?.(goBack)
    } else {
      tg?.BackButton?.hide?.()
    }
    return () => tg?.BackButton?.offClick?.(goBack)
  }, [stack, started])

  const startApp = () => {
    localStorage.setItem('started', '1')
    setStarted(true)
  }

  // «Назад» из материала, открытого не из раздела (главная, поиск, библиотека), ведёт в его раздел
  const goBack = useCallback(() => {
    // из раздела — вверх по дереву: в родительский раздел, пока не дойдём до верхнего уровня
    const cur = stack[stack.length - 1]
    const pid = cur?.type === 'section' ? (cur.section as { parent_id?: number | null }).parent_id : null
    if (pid && !stack.some(v => (v.type === 'section' || v.type === 'courses') && v.section.id === pid)) {
      const pop = () => setStack(s => s.slice(0, -1))
      api.sectionOne(pid).then(r => {
        const sec = r.section
        if (!sec || sec.section_type === 'courses') { pop(); return }
        setStack(s => [...s.slice(0, -1), { type: 'section', section: sec, page: 0 }])
      }).catch(pop)
      return
    }
    setStack(s => {
    const top = s[s.length - 1]
    if (top?.type === 'material' && top.parent && top.parent.section_type !== 'courses'
        && !s.some(v => v.type === 'section' && v.section.id === top.sectionId)) {
      return [...s.slice(0, -1), { type: 'section', section: top.parent, page: 0 }]
    }
    return s.slice(0, -1)
  }) }, [stack])

  // Переключение полноэкранного/оконного режима на ПК; выбор запоминаем в localStorage.
  const toggleFullscreen = useCallback(() => {
    try {
      if (tg?.isFullscreen) { tg.exitFullscreen?.(); localStorage.setItem('fsPref', 'off') }
      else { tg?.requestFullscreen?.(); localStorage.setItem('fsPref', 'on') }
    } catch { /* не критично */ }
  }, [])

  const openGiveaway = () => setStack(s => [...s, { type: 'giveaway' }])
  const openSubmit = () => setStack(s => [...s, { type: 'submit' }])
  const openSection = (section: Section) =>
    setStack(s => [
      ...s,
      section.section_type === 'courses'
        ? { type: 'courses', section }
        : { type: 'section', section, page: 0 },
    ])
  const openMaterial = (id: number, sectionId: number, page: number = 0) => {
    if (!stack.some(v => v.type === 'section' || v.type === 'courses' || v.type === 'course')) {
      api.sectionOne(sectionId).then(r => {
        const sec = r.section
        if (sec) setStack(s => s.map((v): View => v.type === 'material' && v.id === id && !v.parent ? { ...v, parent: sec } : v))
      }).catch(() => {})
    }
    setStack(s => {
      const updated = s.map(v =>
        v.type === 'section' && v.section.id === sectionId ? { ...v, page } : v
      )
      return [...updated, { type: 'material', id, sectionId }]
    })
  }

  const switchTab = (t: Tab) => {
    setTab(t)
    setStack([])
  }
  // «Обсудить в чате» из материала
  useEffect(() => {
    const h = () => { setTab('chat'); setStack([]) }
    window.addEventListener('baza:open-chat', h)
    return () => window.removeEventListener('baza:open-chat', h)
  }, [])
  // Ссылка с кодом доступа: активируем и сразу открываем выданный раздел
  useEffect(() => {
    if (!deepLink.code) return
    api.accessCode(deepLink.code).then(r => {
      if (r.ok && r.section_id) {
        tg?.showAlert?.(`🎟 Раздел «${r.section_title}» открыт ${r.until ? 'до ' + new Date(String(r.until).replace(' ', 'T') + 'Z').toLocaleDateString('ru-RU') : 'навсегда'}.`)
        window.dispatchEvent(new CustomEvent('baza:open-section', { detail: r.section_id }))
      } else tg?.showAlert?.(r.message || 'Код не подошёл.')
    }).catch(() => {})
  }, [])
  // «Открыть с Premium» из карточки курса — к тарифам в профиле
  useEffect(() => {
    const h = () => { setStack([]); setTab('prof'); setUpgradePending(true) }
    window.addEventListener('baza:open-premium', h)
    return () => window.removeEventListener('baza:open-premium', h)
  }, [])
  // Ссылки на материалы Базы в текстах — открываем здесь же, не выходя из приложения
  useEffect(() => {
    const onOpen = (e: Event) => { const id = Number((e as CustomEvent).detail); if (id > 0) openMaterialById(id) }
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.('a') as HTMLAnchorElement | null
      const href = a?.getAttribute('href') || ''
      const m = href.match(/t\.me\/[A-Za-z0-9_]+\/?\?startapp=m(\d+)/)
      if (m) { e.preventDefault(); e.stopPropagation(); openMaterialById(Number(m[1])); return }
      const s = href.match(/t\.me\/[A-Za-z0-9_]+\/?\?startapp=s(\d+)/)
      if (s) { e.preventDefault(); e.stopPropagation(); onOpenSec(new CustomEvent('x', { detail: Number(s[1]) })) }
    }
    const onOpenSec = (e: Event) => {
      const sid = Number((e as CustomEvent).detail)
      if (sid > 0) api.sections().then(d => { const sec = d.sections.find(x => x.id === sid); if (sec) openSection(sec) }).catch(() => {})
    }
    window.addEventListener('baza:open-section', onOpenSec)
    window.addEventListener('baza:open-material', onOpen)
    document.addEventListener('click', onClick, true)
    return () => { window.removeEventListener('baza:open-section', onOpenSec); window.removeEventListener('baza:open-material', onOpen); document.removeEventListener('click', onClick, true) }
  }, [])


  const openCompete = () => setStack(s => [...s, { type: 'compete' }])
  const openMask = () => setStack(s => [...s, { type: 'mask' }])
  const openSklad = () => setStack(s => [...s, { type: 'sklad' }])
  const openTempMail = () => setStack(s => [...s, { type: 'tempmail' }])

  const openCourse = (courseId: number, title = 'Курс') =>
    setStack(s => [...s, { type: 'course', courseId, title }])

  const openPlayer = (courseId: number) =>
    setStack(s => [...s, { type: 'player', courseId }])

  /** Из плеера возвращаемся к странице курса — там прогресс и отзывы. */
  const backToCourse = () =>
    setStack(s => {
      const idx = s.map(v => v.type).lastIndexOf('course')
      return idx === -1 ? [] : s.slice(0, idx + 1)
    })

  if (!started) {
    return <SplashPage onStart={startApp} />
  }

  const top = stack[stack.length - 1]
  const isMat = top?.type === 'material'

  const renderContent = () => {
    if (!top) {
      if (tab === 'home')   return <HomePage onSection={openSection} onMaterial={openMaterial} onTabCats={() => switchTab('cats')} onSubmit={openSubmit} onCompete={openCompete} onChat={() => switchTab('chat')} onMask={maskVisible ? openMask : undefined} onSklad={openSklad} onTempMail={openTempMail} onUpgrade={() => { setStack([]); setTab('prof'); setUpgradePending(true) }} />
      if (tab === 'cats')   return <CatsPage onSection={openSection} onGiveaway={giveawayVisible ? openGiveaway : undefined} />
      if (tab === 'search') return <SearchPage onMaterial={openMaterial} />
      if (tab === 'favs')   return <LibraryPage bmTick={bmTick} onMaterial={openMaterial} onSection={openSection} onCourse={openCourse} />
      if (tab === 'chat')   return <ChatPage onBack={() => switchTab('home')} initialMsg={deepLink.chatMsg} onOpenMaterial={id => openMaterialById(id)} />
      if (tab === 'prof')   return <ProfilePage scrollToPlans={upgradePending} onScrolled={() => setUpgradePending(false)} onCompete={openCompete} />
      if (tab === 'ctor') {
        if (!isAdmin) return null
        return <AdminPage fbUnread={fbUnread} onFeedbackSeen={() => { setFbUnread(0); refreshUnread() }} onOpenMaterial={id => openMaterialById(id)} />
      }
    }
    if (top?.type === 'feedback') {
      if (!isAdmin) return null
      return <FeedbackPage onOpenMaterial={id => openMaterialById(id)} onSeen={() => { setFbUnread(0); refreshUnread() }} />
    }
    if (top?.type === 'compete') {
      return <CompetePage />
    }
    if (top?.type === 'tempmail') {
      return <TempMailPage onUpgrade={() => { setStack([]); setTab('prof'); setUpgradePending(true) }} />
    }
    if (top?.type === 'sklad') {
      return <SkladPage onUpgrade={() => { setStack([]); setTab('prof'); setUpgradePending(true) }} />
    }
    if (top?.type === 'mask') {
      if (!maskVisible) return null
      return <Suspense fallback={null}><MaskGamePage pvpCode={deepLink.pvp} /></Suspense>
    }
    if (top?.type === 'courses') {
      return <CoursesListPage sectionId={top.section.id} onOpen={openCourse} />
    }
    if (top?.type === 'course') {
      return <CourseDetailPage courseId={top.courseId} onStart={() => openPlayer(top.courseId)} />
    }
    if (top?.type === 'player') {
      return <CoursePlayer courseId={top.courseId} onExit={backToCourse} />
    }
    if (top?.type === 'section') {
      return <SectionPage section={top.section} initialPage={top.page} onMaterial={openMaterial} onSubsection={openSection} onUpgrade={() => { setStack([]); setTab('prof'); setUpgradePending(true) }} />
    }
    if (top?.type === 'submit') {
      // Форма заявки доступна всем — сервер сам решит, можно ли автору сейчас.
      return <SubmitPage onDone={goBack} />
    }
    if (top?.type === 'giveaway') {
      // Защита: если квест скрыт (не админ / выключен) — не открываем экран
      if (!giveawayVisible) return null
      return <GiveawayPage />
    }
    if (top?.type === 'material') {
      return (
        <MaterialPage
          materialId={top.id}
          sectionId={top.sectionId}
          botUsername={botUsername}
          onUpgrade={() => { setStack([]); setTab('prof'); setUpgradePending(true) }}
          onNavId={(id) => setStack(s => {
            const prev = s.slice(0, -1)
            return [...prev, { type: 'material', id, sectionId: top.sectionId }]
          })}
        />
      )
    }
    return null
  }

  const renderHeader = () => {
    if (!top) {
      if (tab === 'chat' || tab === 'ctor') return null
      const titles: Record<Tab, string> = { home: '', cats: 'Разделы', search: 'Поиск', favs: 'Библиотека', recent: 'История', prof: 'Профиль', ctor: 'Админка', chat: 'Чат базы' }
      return <Header title={titles[tab]} onSearch={() => switchTab('search')} onBell={() => setNotifyOpen(true)} fullscreen={fs} onToggleFullscreen={fsSupported ? toggleFullscreen : undefined} />
    }
    if (top.type === 'feedback') {
      return <Header showBack fullscreen={fs} onToggleFullscreen={fsSupported ? toggleFullscreen : undefined} onBack={goBack} title="Обсуждения" />
    }
    if (top.type === 'compete') {
      return <Header showBack fullscreen={fs} onToggleFullscreen={fsSupported ? toggleFullscreen : undefined} onBack={goBack} title="Рейтинг" />
    }
    if (top.type === 'tempmail') {
      return <Header showBack fullscreen={fs} onToggleFullscreen={fsSupported ? toggleFullscreen : undefined} onBack={goBack} title="Временная почта" />
    }
    if (top.type === 'sklad') {
      return <Header showBack fullscreen={fs} onToggleFullscreen={fsSupported ? toggleFullscreen : undefined} onBack={goBack} title="Поиск курсов" />
    }
    if (top.type === 'mask') {
      return <Header showBack fullscreen={fs} onToggleFullscreen={fsSupported ? toggleFullscreen : undefined} onBack={goBack} title="Сними маску" />
    }
    if (top.type === 'courses') {
      const sid = top.section.id
      return (
        <Header
          showBack fullscreen={fs} onToggleFullscreen={fsSupported ? toggleFullscreen : undefined} onBack={goBack} title={top.section.title}
          bookmarked={isSectionFav(sid)}
          onBookmark={() => { toggleSectionFav(sid); setBmTick(t => t + 1) }}
        />
      )
    }
    if (top.type === 'course') {
      const courseId = top.courseId
      return (
        <Header
          showBack fullscreen={fs} onToggleFullscreen={fsSupported ? toggleFullscreen : undefined} onBack={goBack} title="Курс"
          bookmarked={isCourseFav(courseId)}
          onBookmark={() => { toggleCourseFav(courseId); setBmTick(t => t + 1) }}
        />
      )
    }
    if (top.type === 'player') {
      return <Header showBack fullscreen={fs} onToggleFullscreen={fsSupported ? toggleFullscreen : undefined} onBack={backToCourse} title="Обучение" />
    }
    if (top.type === 'giveaway') {
      return <Header showBack fullscreen={fs} onToggleFullscreen={fsSupported ? toggleFullscreen : undefined} onBack={goBack} title="Секретный розыгрыш" />
    }
    if (top.type === 'section') {
      const sid = top.section.id
      return (
        <Header
          showBack fullscreen={fs} onToggleFullscreen={fsSupported ? toggleFullscreen : undefined} onBack={goBack} title={top.section.title}
          bookmarked={isSectionFav(sid)}
          onBookmark={() => { toggleSectionFav(sid); setBmTick(t => t + 1) }}
        />
      )
    }
    if (top.type === 'material') {
      const bm = isBookmarked(top.id)
      return (
        <Header
          showBack fullscreen={fs} onToggleFullscreen={fsSupported ? toggleFullscreen : undefined} onBack={goBack}
          bookmarked={bm}
          onBookmark={() => {
            if (isBookmarked(top.id)) removeBookmarkRemote(top.id)
            else saveBookmarkRemote(top.id)
            setBmTick(t => t + 1)
          }}
        />
      )
    }
  }

  return (
    <div className="flex flex-col h-full bg-bg"
      style={{ paddingTop: safeInset.top, paddingRight: safeInset.right, paddingLeft: safeInset.left, overflowX: 'hidden', maxWidth: '100vw' }}>
      {renderHeader()}

      <AnimatePresence mode="wait">
        <motion.div
          key={`${tab}-${stack.length}-${top?.type === 'material' ? top.id : ''}`}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -8 }}
          transition={{ duration: 0.18 }}
          className="flex flex-col flex-1 overflow-hidden"
        >
          <Suspense fallback={<SkeletonList />}>{renderContent()}</Suspense>
        </motion.div>
      </AnimatePresence>

      {!isMat && <BottomNav active={tab} onChange={switchTab} showConstructor={isAdmin} badges={{ ctor: fbUnread, chat: chatUnread }} />}

      <NotifySheet open={notifyOpen} onClose={() => setNotifyOpen(false)} />

      <NetBanner />

      {!top && tab === 'home' && <WelcomeSheet onMaterial={openMaterial} onSections={() => switchTab('cats')} />}
    </div>
  )
}
