import { useLayoutEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { MessageCircle } from 'lucide-react'
import { t, type Page } from './i18n'
import { AppContext, dest, useStore, useApp } from './state'
import { Appearance, Footer, Header, Link, MenuLinks, Modal, ModePicker, PageTitle, Welcome } from './ui'
import { About, Home, Family, Tips } from './education'
import { Assistance, Chat, ChatPage, Clinics, Privacy, Hotlines } from './support'
import { Library } from './library'
import './library.css'
import { Assessment, Prepare } from './assessment'
import { AddRecord, Diary, Results } from './records'
import './style.css'
import './pages.css'
import './test.css'
import './theme.css'
import './refinements.css'
import './motion.css'
import './themes.css'
import './disclosure.css'
import './mobile.css'
import './welcome.css'
import './assistant.css'
import './minute.css'
import { Tour } from './tour'
import './controls.css'
import './typography.css'

function PageContent() {
  const { guide, page, advanced, open } = useApp()
  const view: Record<Page, React.ReactNode> = {
    welcome: <Welcome />,
    home: <Home />,
    memory: <Assessment />,
    risk: <Assessment risk />,
    prepare: <Prepare />,
    library: <Library />,
    tips: <Tips />,
    family: <Family />,
    about: <About />,
    help: <Assistance />,
    settings: (
      <>
        <PageTitle title="Настройки доступности" />
        <section className="panel">
          <Appearance />
        </section>
      </>
    ),
    chat: <ChatPage />,
    clinics: <Clinics />,
    hotlines: <Hotlines />,
    privacy: <Privacy />,
    history: <Results history />,
    results: <Results />,
    add: <AddRecord />,
    diary: <Diary />,
  }
  if ((page === 'diary' && !advanced) || (guide && ['add', 'chat'].includes(page)))
    return (
      <>
        <PageTitle
          title={t.pages[page]}
          desc={
            page === 'diary'
              ? 'Дневник доступен в расширенном режиме.'
              : 'Этот раздел доступен в стандартном и расширенном режимах.'
          }
        />
        <button className="btn primary" onClick={() => open('mode')}>
          Изменить режим
        </button>
      </>
    )
  return view[page]
}
function App() {
  const store = useStore()
  const { page, mode, prefs, popup, open, guide, warning, arg } = store
  // Keep the shared switch mounted. Results resets its private list per tab.
  const pageKey = page === 'clinics' ? page : page === 'history' && !arg ? 'results' : page + arg
  const lastTheme = useRef(prefs.theme)
  const sloganShown = useRef(false)
  useLayoutEffect(() => {
    if (sloganShown.current) return
    const title = document.querySelector('main :is(.hero, .home-hero) h1')
    if (!title) return
    sloganShown.current = true
    if (store.reduceMotion) return
    const entrance = title.animate?.(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 900, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)' },
    )
    return () => entrance?.cancel()
  }, [page, store.reduceMotion])
  useLayoutEffect(() => {
    if (lastTheme.current === prefs.theme) return
    lastTheme.current = prefs.theme
    const root = document.documentElement
    root.classList.add('theme-shift')
    const stop = () => root.classList.remove('theme-shift')
    const id = window.setTimeout(stop, 225)
    return () => {
      window.clearTimeout(id)
      stop()
    }
  }, [prefs.theme])
  const welcome = page === 'welcome'
  const close = () => open(null)
  const modal = {
    help: ['Помощь', <Assistance short />],
    settings: ['Настройки вида', <Appearance />],
    restart: [
      'Сбросить данные сайта?',
      <div className="flow">
        <p>
          В этом браузере удалятся результаты, PDF, план, дневник, избранное, переписка и настройки.
          Незавершённые задания будут потеряны. Отменить удаление нельзя.
        </p>
        <div className="row">
          <button type="button" className="btn outline" onClick={close}>
            Отмена
          </button>
          <button type="button" className="btn primary" onClick={store.restart}>
            Да, удалить всё и начать заново
          </button>
        </div>
      </div>,
    ],
    mode: ['Выберите режим', <ModePicker />],
    menu: ['Все разделы', <MenuLinks />],
    chat: ['Информационный помощник', <Chat windowed />],
  } as const
  useLayoutEffect(() => {
    document.documentElement.style.fontSize = prefs.zoom + '%'
    document.documentElement.classList.toggle('high', prefs.contrast)
    document.documentElement.classList.toggle('reduce-motion', store.reduceMotion)
    document.documentElement.dataset.theme = prefs.theme
    document.documentElement.classList.toggle('night', prefs.theme === 'night')
    document
      .querySelector('meta[name=theme-color]')
      ?.setAttribute('content', { night: '#141F22', sage: '#FAF7F2', sunset: '#FBF4E9' }[prefs.theme])
    document.body.className = (welcome ? 'on-welcome' : mode) + (prefs.zoom > 120 ? ' larger' : '')
  }, [mode, prefs.contrast, prefs.theme, prefs.zoom, welcome, store.reduceMotion])
  useLayoutEffect(() => {
    if (store.training) return
    document.title = t.pages[page] + ' — ' + t.brand
    // Keep the selected tab in view when switching partway down the page.
    if (!document.activeElement?.matches('.result-switch a[aria-current]')) {
      // Match native fragment navigation on initial render and browser Back as well.
      const target = page === 'clinics' && arg ? document.getElementById(dest(page, arg).slice(1)) : null
      const content = target ?? document.getElementById('content')
      content?.focus({ preventScroll: true })
      if (target) target.scrollIntoView({ block: 'start' })
      else window.scrollTo(0, 0)
    }
    return () => {
      window.speechSynthesis?.cancel()
    }
  }, [page, arg, store.session, store.training])
  if (store.training)
    return (
      <AppContext.Provider key={store.session} value={store}>
        <Tour>
          <PageContent />
        </Tour>
      </AppContext.Provider>
    )
  return (
    <AppContext.Provider key={store.session} value={store}>
      <button className="skip" onClick={() => document.getElementById('content')?.focus()}>
        К содержанию
      </button>
      <Header />
      <main id="content" tabIndex={-1} className={welcome ? '' : 'container-main flow'}>
        {warning && (
          <div role="alert" className="notice">
            {warning}
          </div>
        )}
        {!welcome && page !== 'home' && page !== 'prepare' && page !== 'risk' && (
          <div className="breadcrumb">
            <Link to={prefs.mode ? 'home' : 'welcome'} kind="textlink" />
            <span aria-hidden="true">/</span>
            {t.pages[page]}
          </div>
        )}
        <PageContent key={pageKey} />
      </main>
      <Footer />
      {!guide && prefs.mode && !welcome && page !== 'chat' && page !== 'prepare' && page !== 'risk' && (
        <button
          className="floating"
          title="Открыть чат"
          aria-label="Чат с помощником"
          onClick={() => open('chat')}
        >
          <MessageCircle />
        </button>
      )}
      {store.pendingExit !== null && (
        <Modal title="Выйти из опроса?" close={() => store.askExit(null)}>
          <div className="flow">
            <p>При выходе все ответы текущего прохождения будут потеряны. Результат не сохранится.</p>
            <div className="row">
              <button className="btn primary" onClick={() => store.askExit(null)}>
                Продолжить прохождение
              </button>
              <button className="btn outline" onClick={store.leave}>
                Выйти без сохранения
              </button>
            </div>
          </div>
        </Modal>
      )}
      {popup && (
        <Modal
          key={popup}
          title={modal[popup][0]}
          wide={popup === 'menu'}
          side={popup === 'mode'}
          close={close}
        >
          {modal[popup][1]}
        </Modal>
      )}
    </AppContext.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
