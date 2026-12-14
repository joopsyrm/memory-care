import { ThemeChooser } from './themes'
import { Disclosure } from './disclosure'
import { Lake } from './lake'
import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  BookOpen,
  CalendarCheck,
  Check,
  CircleHelp,
  ChevronLeft,
  ChevronRight,
  DoorOpen,
  HeartHandshake,
  Info,
  Menu,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { modes, t, type Mode, type Page } from './i18n'
import { useApp, dest } from './state'

type Children = { children: ReactNode }
export function Link({
  to,
  arg,
  children,
  kind = '',
  current = false,
  tourKey,
}: {
  to: Page
  arg?: string
  children?: ReactNode
  kind?: string
  current?: boolean
  tourKey?: string
}) {
  const { open, guarded, askExit } = useApp()
  const destination = dest(to, arg)
  return (
    <a
      href={destination}
      data-tour={tourKey}
      className={kind}
      aria-current={current ? 'page' : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        open(null)
        if (guarded.current && destination !== guarded.current) {
          e.preventDefault()
          askExit(destination)
        }
      }}
    >
      {children ?? t.pages[to]}
    </a>
  )
}
export function External({ url, children }: Children & { url: string }) {
  return (
    <a className="textlink" href={url} rel="noreferrer noopener" target="_blank">
      {children}
      <span className="sr-only"> (откроется в новой вкладке)</span>
    </a>
  )
}
export function Sources({ children, label = 'Источники' }: Children & { label?: string }) {
  return (
    <Disclosure className="sources" label={label}>
      <div className="flow tight">{children}</div>
    </Disclosure>
  )
}
export function Notice({
  children,
  privacy = false,
  testing = children == null,
}: {
  children?: ReactNode
  privacy?: boolean
  testing?: boolean
}) {
  const Icon = privacy ? ShieldCheck : Info
  return (
    <div className={privacy ? 'notice privacy' : testing ? 'notice testing-notice' : 'notice'}>
      <Icon aria-hidden="true" />
      <div>{children ?? t.notice}</div>
    </div>
  )
}
export function PageTitle({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="page-title">
      <h1>{title}</h1>
      {desc && <p>{desc}</p>}
    </div>
  )
}
export function Modal({
  title,
  close,
  children,
  wide = false,
  side = false,
}: Children & { title: string; close: () => void; wide?: boolean; side?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useId()
  useLayoutEffect(() => {
    const el = ref.current!
    // On devices that overlay the soft keyboard, keep the dialog in the visible area.
    const viewport = window.visualViewport
    const resize = () => {
      if (!viewport || Math.abs(viewport.scale - 1) > 0.01) {
        el.style.removeProperty('--visible-height')
        el.style.removeProperty('--visible-top')
        return
      }
      el.style.setProperty('--visible-height', viewport.height + 'px')
      el.style.setProperty('--visible-top', viewport.offsetTop + 'px')
    }
    resize()
    viewport?.addEventListener('resize', resize)
    viewport?.addEventListener('scroll', resize)
    el.showModal()
    return () => {
      viewport?.removeEventListener('resize', resize)
      viewport?.removeEventListener('scroll', resize)
      el.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={heading}
      className={side ? 'mode-drawer' : wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className={title.length > 32 ? 'sheet long-heading' : 'sheet'}>
        <div className="section-head">
          <h2 id={heading}>{title}</h2>
          <div className="dismiss">
            <button type="button" className="icon-btn" aria-label="Закрыть" onClick={close}>
              <span>Закрыть</span>
              {side ? <ChevronLeft aria-hidden="true" /> : <X aria-hidden="true" />}
            </button>
          </div>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Speak({
  text,
  localOnly = false,
  instruction = false,
}: {
  text: string
  localOnly?: boolean
  instruction?: boolean
}) {
  const { training } = useApp()
  const [active, set] = useState(false),
    [error, fail] = useState(false)
  const control = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const section = control.current?.closest('details')
    if (!active || !section) return
    const stopWhenClosed = () => {
      if (!section.open) {
        window.speechSynthesis?.cancel()
        set(false)
      }
    }
    section.addEventListener('toggle', stopWhenClosed)
    return () => section.removeEventListener('toggle', stopWhenClosed)
  }, [active])
  useEffect(
    () => () => {
      window.speechSynthesis?.cancel()
    },
    [text],
  )
  function speak() {
    if (!window.speechSynthesis) {
      fail(true)
      return
    }
    speechSynthesis.cancel()
    if (active) {
      set(false)
      return
    }
    const voice = new SpeechSynthesisUtterance(text)
    if (localOnly) {
      const local = speechSynthesis.getVoices().find((v) => v.localService && /^ru(-|_|$)/i.test(v.lang))
      if (!local) {
        fail(true)
        return
      }
      voice.voice = local
    }
    voice.lang = 'ru-RU'
    voice.rate = 0.89
    voice.onend = () => set(false)
    voice.onerror = (e) => {
      set(false)
      if (!['interrupted', 'canceled'].includes(e.error)) fail(true)
    }
    fail(false)
    set(true)
    speechSynthesis.speak(voice)
  }
  if (training && !instruction) return null
  return (
    <div>
      <button type="button" ref={control} className="tool speak" onClick={speak}>
        {active ? <VolumeX /> : <Volume2 />}
        {active ? 'Остановить' : 'Прослушать'}
      </button>
      {error && (
        <p role="status">
          {localOnly
            ? 'Нет доступного локального голоса. Для озвучивания без сети установите русский голос в системе.'
            : 'Браузер не смог озвучить текст. Проверьте, установлен ли русский голос в системе.'}
        </p>
      )}
    </div>
  )
}
export function Brand() {
  const { prefs } = useApp()
  return (
    <Link to={prefs.mode ? 'home' : 'welcome'} kind="brand">
      <svg
        aria-hidden="true"
        viewBox="0 0 56 56"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
      >
        <path d="M4 29a24 24 0 0 1 48 0M6 38q21 27 44 0" />
        <circle cx="29" cy="21" r="7.5" stroke="none" fill="#C6A75E" />
        <path d="M3 28C16 20 28 39 52 26M5 33C18 27 29 44 51 32M10 38C23 36 28 46 43 40" />
      </svg>
      <span>{t.brand}</span>
    </Link>
  )
}
export function Header() {
  const { prefs, page, open, mode, guide, popup, training, tourTarget } = useApp()
  const welcome = page === 'welcome' || !prefs.mode
  const captions = welcome || guide
  const nav: Page[] = ['home', 'memory', 'tips', 'library', 'history']
  return (
    <>
      <header className={welcome ? 'intro-header' : guide ? '' : 'icon-header'}>
        <div className="topline">
          <Brand />
          {!welcome && !guide && (
            <nav aria-label="Основное меню" className="desktop-nav">
              {nav.map((p) => (
                <Link key={p} to={p} current={page === p} />
              ))}
            </nav>
          )}
          <div className="tools">
            <ThemeChooser compact captions={captions} />
            <button
              className="tool"
              aria-label="Настройки вида"
              data-tour="settings"
              title="Настройки вида"
              onClick={() => open('settings')}
            >
              <Settings2 aria-hidden="true" />
              {captions && <span className="desktop-caption">Настройки вида</span>}
            </button>
            <button
              className="tool help-tool"
              data-tour="help"
              aria-label="Помощь"
              title="Помощь"
              onClick={() => open('help')}
            >
              <CircleHelp aria-hidden="true" />
              {captions && <span className="desktop-caption">Помощь</span>}
            </button>
            {!welcome && !guide && (
              <button
                className="tool menu-btn"
                data-tour="menu"
                aria-label="Меню · Все разделы"
                title="Все разделы"
                onClick={() => open('menu')}
              >
                <Menu aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>
      {!welcome && (!training || tourTarget === 'mode') && (
        <button
          type="button"
          className="mode-tab"
          data-tour="mode"
          title="Изменить режим"
          aria-label={'Изменить режим. Сейчас выбран ' + t.modes[mode].title.toLowerCase()}
          aria-haspopup="dialog"
          aria-expanded={popup === 'mode'}
          onClick={() => open('mode')}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      )}
    </>
  )
}
function ModeIcon({ mode }: { mode: Mode }) {
  return (
    <span aria-hidden="true" className="painting">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {mode === 'guide' ? (
          <>
            <path d="M5 36h11l9-4h13a4 4 0 0 1 0 8H27M42 37l10-6a4.25 4.25 0 0 1 5 7L37 52a8 8 0 0 1-7 1L16 49H5m9-13v13" />
            <path d="M31 27C29 14 37 8 51 7c-1 14-9 21-20 20Zm0 0 10-10" />
            <path d="M30 26c-8 0-13-5-14-14 8 0 14 5 14 14Z" stroke="var(--gold)" />
          </>
        ) : mode === 'standard' ? (
          <>
            <path d="M32 17C24 10 14 10 6 12v37c10-2 18-1 26 5 8-6 16-7 26-5V12c-8-2-18-2-26 5Zm0 0v37" />
            <path d="M14 22q6-.5 11 2m-11 7q6-.5 11 2m14 5q5-2.5 11-2" />
            <path d="M42 13v15l4-3 4 3V11" stroke="var(--gold)" />
          </>
        ) : (
          <>
            <circle cx="32" cy="32" r="26" />
            <path d="M32 11v3m0 36v3M11 32h3m36 0h3" />
            <path d="M27 27 46 18 37 37 18 46Z" />
            <path d="m27 27 19-9-9 19Z" fill="var(--gold)" stroke="var(--gold)" />
            <circle cx="32" cy="32" r="2" fill="var(--navy)" stroke="none" />
          </>
        )}
      </svg>
    </span>
  )
}
type ModeIntro = {
  selected: Mode | null
  select: (m: Mode) => void
  back: () => void
  confirm: (m: Mode) => void
  speech?: string
}
// The first visit has room for all three explanations. The side panel
// keeps them available to screen readers and reveals just one at a time.
export function ModePicker({ intro }: { intro?: ModeIntro }) {
  const { change, mode, open, training } = useApp()
  const [local, choose] = useState<Mode>(mode)
  const [hint, describe] = useState<Mode | null>(null)
  const pointer = useRef('')
  const id = useId()
  const selected = intro ? intro.selected : local
  function apply() {
    if (!selected) return
    if (intro) intro.confirm(selected)
    else if (!training) change({ mode: selected })
    open(null)
  }
  return (
    <div className={intro ? 'picker' : 'mode-list'}>
      <div
        className={intro ? 'modes' : 'mode-options'}
        role="radiogroup"
        aria-label="Режим интерфейса"
        aria-required={!!intro}
      >
        {modes.map((m) => (
          <label
            className={(intro ? 'mode-card' : 'mode-option') + (m === selected ? ' selected' : '')}
            key={m}
            onPointerDown={(e) => {
              pointer.current = e.pointerType
            }}
            onPointerMove={(e) => {
              if (intro || e.pointerType === 'touch') return
              pointer.current = e.pointerType
              const overLabel = (e.target as Element).closest('.painting, .mode-name, .mode-desc')
              describe(overLabel ? m : null)
            }}
            onPointerLeave={(e) => {
              if (!intro && e.pointerType !== 'touch') describe(null)
            }}
          >
            <input
              type="radio"
              name="interface"
              className="sr-only"
              checked={selected === m}
              aria-labelledby={id + m}
              aria-describedby={id + m + '-desc'}
              onClick={() => {
                if (!intro && pointer.current === 'touch') describe(m)
              }}
              onFocus={(e) => {
                if (!intro && e.currentTarget.matches(':focus-visible')) {
                  pointer.current = ''
                  describe(m)
                }
              }}
              onBlur={() => {
                if (!pointer.current) describe(null)
              }}
              onChange={() => (intro ? intro.select(m) : choose(m))}
            />
            <span className="selector" aria-hidden="true">
              {m === selected && <Check size={17} strokeWidth={2.6} />}
            </span>
            <ModeIcon mode={m} />
            <span id={id + m} className="mode-name">
              {t.modes[m].title}
            </span>
            <span id={id + m + '-desc'} className="mode-desc" hidden={!intro && hint !== m}>
              {t.modes[m].desc}
            </span>
          </label>
        ))}
      </div>
      <div className={intro ? 'welcome-actions' : 'mode-apply'}>
        {intro && (
          <button className="btn outline" onClick={intro.back}>
            <ArrowLeft aria-hidden="true" />
            Назад
          </button>
        )}
        {intro?.speech && <Speak text={intro.speech} />}
        <button className="btn primary" disabled={!selected} onClick={apply}>
          {intro ? 'Подтвердить выбор' : training ? 'Вернуться к обучению' : 'Применить режим'}
        </button>
      </div>
      {intro && !selected && (
        <p className="mode-hint" role="status">
          Чтобы продолжить, выберите один режим
        </p>
      )}
    </div>
  )
}
const benefits = [
  [Brain, 'Проверить память', 'Узнайте, как можно оценить память и внимание'],
  [ShieldCheck, 'Узнать факторы риска', 'Обратите внимание на особенности здоровья и привычек'],
  [HeartHandshake, 'Получить рекомендации', 'Выберите полезные действия и добавьте их в личный план'],
  [CalendarCheck, 'Следить за изменениями', 'Возвращайтесь к результатам и наблюдайте за изменениями'],
  [BookOpen, 'Узнавать новое', 'Читайте материалы о памяти и здоровье'],
  [CircleHelp, 'Получить поддержку', 'Найдите ответы на вопросы и информацию о специалистах'],
] as const
const intro = [
  'Мы создали это пространство, чтобы помочь вам лучше понимать свою память, замечать изменения и постепенно формировать привычки, поддерживающие когнитивное здоровье.',
  'Здесь вы можете двигаться в своём темпе и возвращаться к интересующим вас темам в удобное время.',
]
const titles = [
  'Добро пожаловать в «Сохранность памяти»!',
  'Чем мы можем быть вам полезны?',
  'Как вам удобнее пользоваться сайтом?',
  'Давайте освоимся вместе',
]
const welcomeNotice = 'Регистрация не требуется. Тестирование не заменяет консультацию врача.'
const modeSpeech = modes.map((m) => t.modes[m].title + '. ' + t.modes[m].desc).join('. ')

export function Welcome() {
  const { prefs, change, finishWelcome, startTour } = useApp()
  const [selected, select] = useState<Mode | null>(prefs.pendingMode ?? prefs.mode)
  const [step, move] = useState(prefs.pendingMode ? 3 : 0)
  const [confirm, ask] = useState(false)
  const [phone] = useState(() => window.matchMedia('(max-width: 38rem)'))
  const [compact, setCompact] = useState(phone.matches)
  useEffect(() => {
    const update = () => setCompact(phone.matches)
    phone.addEventListener('change', update)
    return () => phone.removeEventListener('change', update)
  }, [phone])
  const speakAbove = compact && step < 3
  const heading = useRef<HTMLHeadingElement>(null)
  const previous = useRef(step)
  const guide = selected === 'guide'
  const invitation =
    (guide
      ? 'Мы покажем, где найти проверку памяти, как посмотреть результаты, выбрать рекомендацию и снова открыть помощь.'
      : 'Мы можем показать, где находятся основные разделы сайта, как выбрать проверку памяти, посмотреть результаты и составить личный план.') +
    ' Знакомство займёт около двух минут. Вы сможете пропустить любой шаг.'
  const speech = [
    titles[step],
    [
      intro.join(' ') + ' ' + welcomeNotice,
      benefits.map(([, name, desc]) => name + '. ' + desc + '.').join(' '),
      modeSpeech,
      invitation,
    ][step],
  ].join(' ')
  useLayoutEffect(() => {
    if (previous.current === step) return
    previous.current = step
    heading.current?.focus({ preventScroll: true })
    // A shorter step must not inherit the previous step's scroll position.
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [step])
  function confirmMode(next: Mode) {
    if (next === 'advanced' || prefs.mode) {
      finishWelcome(next)
      return
    }
    change({ pendingMode: next })
    move(3)
  }
  function begin() {
    if (selected) startTour(selected)
  }
  return (
    <div className="welcome" data-step={step}>
      <div className="hero">
        <h1>
          Забота о памяти
          <br />
          начинается сегодня
        </h1>
        <Lake />
      </div>
      <section
        className={'selection intro-step step-' + step + (guide && step === 3 ? ' intro-guide' : '')}
        key={step}
        aria-labelledby="welcome-heading"
      >
        {step < 3 && (
          <div className="welcome-meta">
            <p id="welcome-step" className="welcome-step">
              Шаг {step + 1} из 3
            </p>
            {speakAbove && <Speak text={speech} />}
          </div>
        )}
        <h2
          id="welcome-heading"
          aria-describedby={step < 3 ? 'welcome-step' : undefined}
          tabIndex={-1}
          ref={heading}
        >
          <span aria-hidden="true" />
          {titles[step]}
          <span aria-hidden="true" />
        </h2>
        {step === 0 && (
          <div className="intro-copy">
            {intro.map((line) => (
              <p key={line}>{line}</p>
            ))}
            <p className="welcome-notice">
              <Info aria-hidden="true" />
              <span>{welcomeNotice}</span>
            </p>
          </div>
        )}
        {step === 1 && (
          <ul className="welcome-benefits">
            {benefits.map(([Icon, name, desc]) => (
              <li key={name}>
                <Icon aria-hidden="true" />
                <div>
                  <h3>{name}</h3>
                  <p>{desc}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {step === 2 && (
          <>
            <p className="mode-hint">Режим можно изменить в любой момент</p>
            <ModePicker
              intro={{
                selected,
                select,
                back: () => move(1),
                confirm: confirmMode,
                speech: speakAbove ? undefined : speech,
              }}
            />
          </>
        )}
        {step === 3 && (
          <div className="intro-copy">
            <p>{invitation}</p>
          </div>
        )}
        {step !== 2 && (
          <div className="welcome-actions">
            {step > 0 && (
              <button className="btn outline" onClick={() => move(step - 1)}>
                <ArrowLeft aria-hidden="true" />
                Назад
              </button>
            )}
            {!speakAbove && <Speak text={speech} />}
            {step < 2 ? (
              <button className="btn primary" onClick={() => move(step + 1)}>
                {step === 0 ? 'Познакомиться с возможностями' : 'Выбрать режим'}
                <ArrowRight aria-hidden="true" />
              </button>
            ) : (
              <>
                <button className="btn primary" onClick={begin}>
                  Пройти обучение
                </button>
                <button className="btn outline" onClick={() => ask(true)}>
                  Продолжить самостоятельно
                </button>
              </>
            )}
          </div>
        )}
      </section>
      {confirm && (
        <Modal title="Пропустить знакомство с сайтом?" close={() => ask(false)}>
          <div className={'flow' + (guide ? ' intro-guide' : '')}>
            <p>Вы всегда сможете вернуться к обучению через раздел «Помощь».</p>
            <div className="row">
              <button className="btn primary" onClick={begin}>
                Пройти обучение
              </button>
              <button
                className="btn outline"
                onClick={() => {
                  if (selected) finishWelcome(selected, 'skipped')
                }}
              >
                Перейти на главную
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
export function Appearance() {
  const {
    change,
    training,
    open,
    page,
    prefs: { zoom, contrast },
    systemReduced,
    reduceMotion,
  } = useApp()
  return (
    <div className="view-options">
      <div className="text-size">
        <b>Размер текста</b>
        <div className="text-size-actions">
          <button
            className="btn outline"
            disabled={zoom <= 90}
            aria-label="Уменьшить текст"
            onClick={() => change({ zoom: zoom - 10 })}
          >
            А−
          </button>
          <output aria-label="Размер текста">{zoom}%</output>
          <button
            className="btn outline"
            disabled={zoom >= 200}
            aria-label="Увеличить текст"
            onClick={() => change({ zoom: zoom + 10 })}
          >
            А+
          </button>
        </div>
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={contrast}
          onChange={(e) => change({ contrast: e.target.checked })}
        />
        Высокий контраст
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={!reduceMotion}
          disabled={systemReduced}
          onChange={(e) => change({ reduceMotion: !e.target.checked })}
        />
        {systemReduced ? 'Анимации (отключены в системе)' : 'Анимации'}
      </label>
      {training ? (
        <p className="muted">После закрытия окна вернутся ваши настройки.</p>
      ) : (
        <div className="view-actions">
          <button
            type="button"
            className="btn outline reset-view"
            onClick={() => change({ zoom: 100, contrast: false, reduceMotion: false })}
          >
            <RotateCcw aria-hidden="true" />
            Сбросить настройки вида
          </button>
          {page !== 'welcome' && (
            <Link to="welcome" kind="btn outline">
              <DoorOpen aria-hidden="true" />
              Вернуться к приветствию
            </Link>
          )}
          <button
            type="button"
            className="btn outline"
            aria-haspopup="dialog"
            onClick={() => open('restart')}
          >
            <Trash2 aria-hidden="true" />
            Сбросить данные сайта
          </button>
        </div>
      )}
    </div>
  )
}
export function MenuLinks({ preview = false }: { preview?: boolean }) {
  const { advanced } = useApp()
  const groups: { title: string; links: Page[] }[] = [
    {
      title: 'Мой раздел',
      links: [
        'home',
        'memory',
        'risk',
        'tips',
        'results',
        'history',
        ...(advanced ? ['diary' as const] : []),
        'add',
      ],
    },
    { title: 'Материалы', links: ['library', 'family', 'about', 'privacy', 'settings'] },
    { title: 'Поддержка', links: ['help', 'chat', 'hotlines', 'clinics'] },
  ]
  return (
    <nav className="menu-groups">
      {groups.map((g) => (
        <div key={g.title}>
          <h3>{g.title}</h3>
          {g.links.map((p) => (preview ? <p key={p}>{t.pages[p]}</p> : <Link key={p} to={p} />))}
        </div>
      ))}
    </nav>
  )
}
export function Footer() {
  const { guide, page } = useApp()
  const links: Page[] =
    page === 'welcome'
      ? ['about', 'privacy', 'help']
      : guide
        ? ['home', 'library', 'family', 'help', 'privacy', 'about']
        : ['about', 'family', 'privacy', 'settings', 'help', 'hotlines', 'clinics']
  return (
    <footer>
      <nav>
        {links.map((p) => (
          <Link key={p} to={p} />
        ))}
      </nav>
      {page !== 'welcome' && <p>Материалы не заменяют консультацию врача.</p>}
      <span className="author-mark" role="img" aria-label="Автор проекта — JPS" />
    </footer>
  )
}
export function Progress({ label, max, value }: { label: string; max: number; value: number }) {
  return (
    <div className="progress-track">
      <progress aria-label={label} max={max} value={value} />
      <span aria-hidden="true" style={{ transform: 'scaleX(' + value / max + ')' }} />
    </div>
  )
}
