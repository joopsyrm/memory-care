import { type ReactNode, type MouseEvent, useLayoutEffect, useState, useRef } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { AppContext, useApp, dest } from './state'
import { Header, Modal, Appearance, ModePicker, MenuLinks, Speak, Progress } from './ui'
import { ThemeChooser } from './themes'
import { Lake } from './lake'
import { tourStages, type TourStop } from './tourSteps'
import { useSpotlight } from './spotlight'
import { t } from './i18n'
import './tour.css'

function TourFinish() {
  const { endTour, mode, change } = useApp()
  const title = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    change({ mode, pendingMode: undefined, introduction: 'completed' })
    document.title = 'Знакомство завершено — ' + t.brand
    window.scrollTo(0, 0)
    title.current?.focus({ preventScroll: true })
  }, [])
  return (
    <main className="tour-finish">
      <Lake />
      <section className="panel flow">
        <h1 tabIndex={-1} ref={title}>
          Теперь вы готовы начать
        </h1>
        <p>
          Вы познакомились с основными возможностями сайта. Выбирайте то, что важно для вас сегодня, и
          двигайтесь в комфортном темпе.
        </p>
        <button className="btn primary" onClick={() => endTour(true)}>
          Перейти на главную
        </button>
        <p className="muted">Повторить знакомство можно в разделе «Помощь»</p>
      </section>
    </main>
  )
}

function ToolPreview({ name, close, replay }: { name: string; close: () => void; replay: () => void }) {
  const views: Record<string, [string, ReactNode]> = {
    mode: ['Выберите режим', <ModePicker />],
    theme: [
      'Тема оформления',
      <>
        <ThemeChooser />
        <p>В обучении можно примерить тему. После закрытия окна вернётся выбранное ранее оформление.</p>
      </>,
    ],
    settings: ['Настройки вида', <Appearance />],
    menu: [
      'Все разделы',
      <>
        <p>Здесь можно выбрать раздел. Во время обучения доступен обзор меню.</p>
        <MenuLinks preview />
      </>,
    ],
    help: [
      'Помощь',
      <>
        <p>Здесь можно вернуться к экскурсии с первой подсказки.</p>
        <button className="btn primary" onClick={replay}>
          Повторить обучение
        </button>
      </>,
    ],
    import: [
      'Добавить результат',
      <p>
        В разделе «Мои результаты» выберите «Добавить результат», укажите методику, дату и результат. В
        расширенном режиме можно приложить PDF. Во время обучения файлы не открываются.
      </p>,
    ],
  }
  const [title, content] = views[name]
  return (
    <Modal title={title} close={close} wide={name === 'menu'} side={name === 'mode'}>
      <div className="flow">
        {content}
        {name !== 'mode' && (
          <button className="btn outline" onClick={close}>
            Вернуться к обучению
          </button>
        )}
      </div>
    </Modal>
  )
}

export function Tour({ children }: { children: ReactNode }) {
  const base = useApp()
  const { mode, prefs, endTour } = base
  const [surveyed] = useState(() => base.data.results.some((r) => r.entry === 'risk-survey'))
  const stages = tourStages(mode, surveyed)
  const [{ i, j }, move] = useState({ i: 0, j: 0 })
  const [popup, pop] = useState('')
  const [preview, apply] = useState({ ...prefs, mode })
  const stage = stages[i]
  const stop = stage?.stops[j]
  const [paused, pause] = useState(false)
  const nextStage = j + 1 === stage?.stops.length
  const final = nextStage && i === stages.length - 1
  function close() {
    pop('')
    apply({ ...prefs, mode })
  }
  function next() {
    move(nextStage ? { i: i + 1, j: 0 } : { i, j: j + 1 })
  }
  function back() {
    if (j) move({ i, j: j - 1 })
    else if (i) move({ i: i - 1, j: stages[i - 1].stops.length - 1 })
  }
  useLayoutEffect(() => {
    // Native dialogs own focus and Escape while open, including the method and step editor.
    const watch = () => {
      const modal = !!document.querySelector('dialog[open]')
      if (modal) window.speechSynthesis?.cancel()
      pause(modal)
    }
    const observer = new MutationObserver(watch)
    observer.observe(document.getElementById('root')!, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
    })
    watch()
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    if (!stop) return
    document.title = 'Обучение · ' + t.pages[stop.page] + ' — ' + t.brand
    history.replaceState({ tour: true }, '', dest(stop.page, 'tour'))
  }, [stop?.page])
  useLayoutEffect(() => {
    if (!popup) return
    const root = document.documentElement
    const classes = root.className,
      scale = root.style.fontSize,
      theme = root.dataset.theme
    const larger = document.body.classList.contains('larger')
    root.dataset.theme = preview.theme
    root.classList.toggle('night', preview.theme === 'night')
    root.classList.toggle('high', preview.contrast)
    root.classList.toggle('reduce-motion', preview.reduceMotion || base.systemReduced)
    document.body.classList.toggle('larger', preview.zoom > 120)
    root.style.fontSize = preview.zoom + '%'
    return () => {
      root.className = classes
      root.style.fontSize = scale
      root.dataset.theme = theme
      document.body.classList.toggle('larger', larger)
    }
  }, [popup, preview, base.systemReduced])
  if (!stop) return <TourFinish />
  function click(e: MouseEvent) {
    const el = e.target as Element
    if (el.closest('dialog[open]')) return
    const chosen = el.closest('[data-tour]')
    if (chosen?.getAttribute('data-tour') === stop.target) {
      if (stop.kind === 'practice') return
      e.preventDefault()
      e.stopPropagation()
      if (stop.kind === 'popup') pop(stop.target)
      else next()
    } else {
      e.preventDefault()
      e.stopPropagation()
    }
  }
  // This provider exposes no personal records and has no path to a persistent write.
  const sandbox: typeof base = {
    ...base,
    page: stop.page,
    arg: '',
    popup: null,
    tourTarget: stop.target,
    tourSurveyed: surveyed,
    data: { goals: [], results: [], notes: [], favorites: [] },
    messages: [],
    draft: '',
    prefs: { ...preview, remember: false },
    change: (patch) => apply((p) => ({ ...p, ...patch, mode })),
    reduceMotion: preview.reduceMotion || base.systemReduced,
    open: () => close(),
    setData: () => {},
    add: () => {},
    clear: () => {},
    restart: () => {},
    setMessages: () => {},
    setDraft: () => {},
    askExit: () => {},
    leave: () => {},
    startTour: () => {},
    finishWelcome: () => {},
    canTrain: false,
  }
  return (
    <AppContext.Provider value={sandbox}>
      <div
        className="tour-scene"
        onClickCapture={click}
        onAuxClickCapture={(e) => e.preventDefault()}
        onContextMenu={(e) => {
          if ((e.target as Element).closest('a')) e.preventDefault()
        }}
      >
        <Header />
        <main id="content" className="container-main flow" key={stop.page}>
          {children}
        </main>
      </div>
      {!paused && !popup && (
        <Hint
          stop={stop}
          title={stage.title}
          step={i + 1}
          count={stages.length}
          first={!i && !j}
          final={final}
          next={next}
          back={back}
          exit={() => endTour(false)}
        />
      )}
      {popup && (
        <ToolPreview
          name={popup}
          close={close}
          replay={() => {
            close()
            move({ i: 0, j: 0 })
          }}
        />
      )}
    </AppContext.Provider>
  )
}
type HintProps = {
  stop: TourStop
  title: string
  step: number
  count: number
  first: boolean
  final: boolean
  next: () => void
  back: () => void
  exit: () => void
}
function Hint({ stop, title, step, count, first, final, next, back, exit }: HintProps) {
  const panel = useRef<HTMLElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const absent = useSpotlight(stop.target, panel, ring, exit)
  const label = 'Шаг ' + step + ' из ' + count
  const hint = absent ? 'Эта возможность сейчас недоступна.' : stop.hint
  const action = absent ? 'Можно перейти дальше или вернуться назад.' : stop.action
  return (
    <>
      <div className="tour-light" ref={ring} aria-hidden="true" />
      <aside
        className="tour-panel"
        ref={panel}
        tabIndex={-1}
        aria-labelledby="tour-name"
        aria-describedby="tour-instruction"
      >
        <div className="tour-head">
          <strong>{label}</strong>
          <button className="tour-exit" onClick={exit}>
            <X aria-hidden="true" />
            Завершить обучение
          </button>
        </div>
        <Progress label="Ход обучения" max={count} value={step} />
        <div aria-live="polite" aria-atomic="true">
          <span className="sr-only">{label}</span>
          <h2 id="tour-name">{title}</h2>
          <div id="tour-instruction">
            <p>{hint}</p>
            <p className="tour-task">{action}</p>
          </div>
        </div>
        <div className="tour-actions">
          <Speak instruction key={stop.target} text={[label, title + '.', hint, action].join(' ')} />
          <div className="tour-nav">
            <button className="btn outline" disabled={first} onClick={back}>
              <ArrowLeft aria-hidden="true" />
              Назад
            </button>
            <button className="btn primary" onClick={next}>
              {final ? 'Готово' : 'Далее'}
              {final ? <Check aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
