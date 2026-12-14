import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { type Mode, type Page, pages, modes } from './i18n'
import { methods } from './methods'
import type { ChatTurn } from './assistant'

export type Method = (typeof methods)[number]['id']
export type TestAnswer = {
  title: string
  answer: string
  filledFields?: number
  drawing?: string[]
  path?: number[]
  segments?: number[]
}
// Keep previously saved examples readable without offering retired tests.
const previous = { cogdrisk: 'CogDrisk (архив)', xpresso: 'XpressO by MoCA (архив)' }
export type RecordEntry = {
  id: string
  method: Method | 'demo' | 'example' | 'risk-note' | keyof typeof previous
  entry?: 'ukr-form' | 'onsite' | 'risk-survey'
  impact?: 'independent' | 'effort' | 'help'
  interference?: 'sleep' | 'stress' | 'senses' | 'interface'
  sageFocus?: 'words' | 'numbers' | 'planning' | 'time' | 'recall'
  responses?: TestAnswer[]
  date: string
  raw: string
  variant?: string
  pdf?: string
}
export type PlanStep = {
  id: string
  topic: string
  action: string
  date: string
  time: string
  minutes: string
  done: boolean
  reason?: string
  fallback?: string
  why?: string
  suggested?: boolean
}
export type Note = { id: string; date: string; text: string; activity: string; step?: PlanStep }
type Data = { results: RecordEntry[]; notes: Note[]; goals: string[]; favorites?: string[] }
export type Theme = 'sage' | 'sunset' | 'night'
type Preferences = {
  mode: Mode | null
  pendingMode?: 'standard' | 'guide'
  introduction?: 'completed' | 'skipped'
  reduceMotion: boolean
  theme: Theme
  contrast: boolean
  zoom: number
  remember: boolean
}
const defaults: Preferences = {
  mode: null,
  reduceMotion: false,
  theme: 'sage',
  contrast: false,
  zoom: 100,
  remember: false,
}
const empty: Data = { results: [], notes: [], goals: [] }
const prefKey = 'memory:prefs:1'
const dataKey = 'memory:demo:1'
export function today(d = new Date()) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export function displayDate(s: string) {
  return s.split('-').reverse().join('.')
}
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
export function methodName(m: RecordEntry['method']) {
  if (m === 'cogdrisk' || m === 'xpresso') return previous[m]
  if (m === 'risk-note') return 'Факторы риска и профилактика'
  if (m === 'demo') return 'Открытка с озера'
  if (m === 'example') return 'Шкала А (пример)'
  return methods.find((v) => v.id === m)?.name ?? 'Архивная запись'
}
export const dest = (page: Page, arg = '') => '#/' + page + (arg ? '/' + arg : '')
export function go(page: Page, arg = '') {
  location.hash = dest(page, arg)
}
function route() {
  const [p, arg = ''] = location.hash.replace(/^#\/?/, '').split('/')
  return { page: pages.find((k) => k === p), arg }
}
function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') || fallback
  } catch {
    return fallback
  }
}
function savedPreferences(): Preferences {
  const p = read<(Partial<Preferences> & { dark?: boolean }) | null>(prefKey, null)
  if (!p) return defaults
  // Versions through v9 stored a binary day/night preference. Manual pause
  // settings are obsolete and should never override automatic playback.
  const theme: Theme =
    p.theme === 'night' || p.theme === 'sage' || p.theme === 'sunset'
      ? p.theme
      : p.dark
        ? 'night'
        : 'sage'
  return {
    theme,
    pendingMode:
      !p.mode && (p.pendingMode === 'standard' || p.pendingMode === 'guide') ? p.pendingMode : undefined,
    introduction:
      p.introduction === 'completed' || p.introduction === 'skipped' ? p.introduction : undefined,
    mode: p.mode && modes.includes(p.mode) ? p.mode : null,
    reduceMotion: p.reduceMotion ?? false,
    contrast: p.contrast ?? false,
    zoom: p.zoom ?? defaults.zoom,
    remember: p.remember ?? false,
  }
}
function savedRecords() {
  const prev = read(dataKey, empty)
  return { ...prev, results: prev.results.filter((r) => r.method !== 'example' && r.method !== 'demo') }
}
export function useStore() {
  const [motionPreference] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)'))
  const [systemReduced, setSystemReduced] = useState(motionPreference.matches)
  useEffect(() => {
    const sync = () => setSystemReduced(motionPreference.matches)
    motionPreference.addEventListener('change', sync)
    return () => motionPreference.removeEventListener('change', sync)
  }, [motionPreference])
  const guarded = useRef('')
  const [pendingExit, askExit] = useState<string | null>(null)
  function leave() {
    const hash = pendingExit
    guarded.current = ''
    askExit(null)
    if (hash !== null) location.hash = hash
  }
  const [prefs, setPrefs] = useState<Preferences>(savedPreferences)
  const [data, setData] = useState<Data>(() => (prefs.remember ? savedRecords() : empty))
  const [warning, warn] = useState('')
  const [path, setPath] = useState(route)
  const [popup, open] = useState<'menu' | 'chat' | 'mode' | 'settings' | 'restart' | 'help' | null>(null)
  const [messages, setMessages] = useState<ChatTurn[]>([])
  const [draft, setDraft] = useState('')
  const [session, setSession] = useState(0)
  const [training, setTraining] = useState<Mode | null>(null)
  const mode = training ?? prefs.mode ?? 'standard'
  const guide = mode === 'guide',
    advanced = mode === 'advanced'
  // Direct links to the main features also start with an explicit mode choice.
  const requested = training || path.arg === 'tour' ? 'home' : (path.page ?? 'home')
  const page =
    training ||
    prefs.mode ||
    ['about', 'privacy', 'help', 'hotlines', 'clinics', 'family', 'settings'].includes(requested)
      ? requested
      : 'welcome'
  const change = (patch: Partial<Preferences>) => setPrefs((p) => ({ ...p, ...patch }))
  function finishWelcome(next: Mode, decision?: Preferences['introduction']) {
    history.replaceState(null, '', dest('home'))
    setPath(route())
    change({ mode: next, pendingMode: undefined, introduction: decision ?? prefs.introduction })
  }
  const canTrain = !training && !!prefs.mode && page !== 'prepare' && page !== 'risk'
  function startTour(first?: Mode) {
    if (guarded.current || training || (!first && !canTrain)) return
    window.speechSynthesis?.cancel()
    open(null)
    history.pushState({ tour: true }, '', dest('home', 'tour'))
    window.scrollTo({ top: 0, behavior: 'instant' })
    setTraining(first ?? mode)
    setPath(route())
  }
  function endTour(completed: boolean) {
    if (!training) return
    window.speechSynthesis?.cancel()
    open(null)
    finishWelcome(training, completed || prefs.introduction === 'completed' ? 'completed' : 'skipped')
    setTraining(null)
  }
  function restart() {
    setTraining(null)
    guarded.current = ''
    askExit(null)
    open(null)
    setData(empty)
    setMessages([])
    setDraft('')
    setPrefs(defaults)
    history.replaceState(null, '', dest('welcome'))
    setPath(route())
    // Discard any open form or in-progress welcome step, even on the welcome page itself.
    setSession((value) => value + 1)
  }
  useEffect(() => {
    try {
      if (prefs === defaults) localStorage.removeItem(prefKey)
      else localStorage.setItem(prefKey, JSON.stringify(prefs))
      if (prefs.remember) localStorage.setItem(dataKey, JSON.stringify(data))
      else localStorage.removeItem(dataKey)
      warn('')
    } catch {
      warn(
        'Не удалось обновить хранилище браузера. Изменения действуют в этой вкладке. Для полного удаления очистите данные сайта в браузере.',
      )
    }
  }, [prefs, data, session])
  useEffect(() => {
    function navigate() {
      if (training) {
        endTour(false)
        return
      }
      if (guarded.current && location.hash !== guarded.current) {
        const destination = location.hash
        // Reinsert the test entry after browser Back so repeated cancellations
        // keep the previous page and the current set of answers.
        history.pushState(null, '', guarded.current)
        open(null)
        askExit(destination)
        return
      }
      setPath(route())
      open(null)
    }
    // Keep an older tab from restoring records removed in a second tab.
    function sync(event: StorageEvent) {
      if (event.key === prefKey && event.newValue === null && localStorage.getItem(prefKey) === null) {
        restart()
        return
      }
      if (event.key === prefKey || event.key === dataKey || event.key === null) {
        const latest = savedPreferences()
        if (latest.remember) setData(savedRecords())
        else if (prefs.remember || event.key === null) setData(empty)
        setPrefs(latest)
      }
    }
    window.addEventListener('hashchange', navigate)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('storage', sync)
    }
  }, [prefs.remember, training])
  const clear = () => {
    setData(empty)
    setMessages([])
    setDraft('')
    change({ remember: false })
  }
  const add = (...entries: RecordEntry[]) =>
    setData((d) => ({ ...d, results: [...entries, ...d.results] }))
  return {
    prefs,
    systemReduced,
    reduceMotion: prefs.reduceMotion || systemReduced,
    guarded,
    pendingExit,
    askExit,
    leave,
    mode,
    guide,
    advanced,
    change,
    training,
    tourTarget: '',
    tourSurveyed: false,
    startTour,
    endTour,
    canTrain,
    finishWelcome,
    session,
    restart,
    page,
    arg: path.arg,
    popup,
    open,
    warning,
    data,
    setData,
    add,
    clear,
    messages,
    setMessages,
    draft,
    setDraft,
  }
}
export const AppContext = createContext<ReturnType<typeof useStore>>(null!)
export const useApp = () => useContext(AppContext)
export function useExitGuard(active: boolean) {
  const { guarded } = useApp()
  useEffect(() => {
    if (!active) return
    guarded.current = location.hash
    function confirm(e: BeforeUnloadEvent) {
      if (guarded.current) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', confirm)
    return () => {
      guarded.current = ''
      window.removeEventListener('beforeunload', confirm)
    }
  }, [active, guarded])
  return () => {
    guarded.current = ''
  }
}
