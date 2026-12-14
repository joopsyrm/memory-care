import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  Bird,
  Check,
  CircleCheck,
  Clock3,
  Copy,
  Fish,
  Flower2,
  Leaf,
  Moon,
  Play,
  RotateCcw,
  ScanSearch,
  Shell,
  Sun,
  TreePine,
  WholeWord,
  type LucideIcon,
} from 'lucide-react'
import { gameForDay, games, oddRound, pairRound, wordRound, type Game } from './minute'
import { createStep, stepNote, usePlan } from './plan'
import { today, useApp } from './state'
import { Modal, Speak } from './ui'
import eucalyptus from './art/eucalyptus.webp'
import autumn from './art/autumn.webp'
import pine from './art/pine.webp'
import lavender from './art/lavender.webp'
import oats from './art/oats.webp'
import mint from './art/mint.webp'

const plants = [
  [eucalyptus, 'Эвкалипт'],
  [autumn, 'Рябина'],
  [pine, 'Сосна'],
  [lavender, 'Лаванда'],
  [oats, 'Овёс'],
  [mint, 'Мята'],
] as const
const pictures: [LucideIcon, string][] = [
  [Bird, 'Птица'],
  [Fish, 'Рыба'],
  [Flower2, 'Цветок'],
  [Leaf, 'Лист'],
  [Shell, 'Ракушка'],
  [TreePine, 'Ель'],
  [Sun, 'Солнце'],
  [Moon, 'Луна'],
]
const gameIcons: Record<Game, LucideIcon> = { words: WholeWord, odd: ScanSearch, pairs: Copy }
const topic = 'Когнитивная активность'
const activity = (game: Game) => 'Минутка для ума · ' + games[game].title

// Refresh an idle tab at local midnight. A round already in progress keeps its original date.
export function useHomeDate() {
  const [date, setDate] = useState(() => today())
  useEffect(() => {
    let timer: number
    function sync() {
      window.clearTimeout(timer)
      const now = new Date()
      setDate(today(now))
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      timer = window.setTimeout(sync, next.getTime() - now.getTime() + 50)
    }
    sync()
    window.addEventListener('focus', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  return date
}

function GameIcon({ game }: { game: Game }) {
  const Icon = gameIcons[game]
  return <Icon className="minute-icon" aria-hidden="true" />
}

type RoundProps = { level: number; finish: () => void }

function Words({ level, finish }: RoundProps) {
  const [{ targets, options }] = useState(() => wordRound(level))
  const [recall, setRecall] = useState(false)
  const [chosen, setChosen] = useState<string[]>([])
  const [hint, setHint] = useState('')
  const prompt = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    prompt.current?.focus({ preventScroll: true })
    prompt.current?.closest('dialog')?.scrollTo(0, 0)
  }, [recall])
  function toggle(word: string) {
    if (chosen.includes(word)) {
      setChosen(chosen.filter((w) => w !== word))
    } else if (chosen.length < targets.length) {
      setChosen([...chosen, word])
    } else {
      setHint('Чтобы заменить слово, сначала нажмите на него ещё раз.')
      return
    }
    setHint('')
  }
  function check() {
    const found = chosen.filter((w) => targets.includes(w))
    if (found.length === targets.length) return finish()
    setChosen(found)
    setHint(
      found.length
        ? 'Подходящие слова остались отмеченными. Выберите остальные.'
        : 'Попробуйте ещё раз. Можно снова посмотреть слова.',
    )
    prompt.current?.scrollIntoView({ block: 'nearest' })
  }
  return (
    <>
      <p tabIndex={-1} ref={prompt} className="minute-prompt">
        {recall
          ? 'Выберите слова, которые вы только что видели.'
          : 'Запомните слова в любом порядке. Не спешите.'}
      </p>
      {!recall ? (
        <>
          <ul className="minute-targets">
            {targets.map((word) => (
              <li key={word}>{word}</li>
            ))}
          </ul>
          <button className="btn primary" onClick={() => setRecall(true)}>
            Перейти к выбору
          </button>
        </>
      ) : (
        <>
          <div className="minute-words" role="group" aria-label="Список слов">
            {options.map((word) => (
              <button key={word} aria-pressed={chosen.includes(word)} onClick={() => toggle(word)}>
                {word}
                <Check aria-hidden="true" />
              </button>
            ))}
          </div>
          <div role="status" className="minute-status">
            Выбрано {chosen.length} из {targets.length}
            {hint && <p>{hint}</p>}
          </div>
          <div className="minute-actions">
            <button className="btn primary" disabled={chosen.length !== targets.length} onClick={check}>
              Проверить выбор
            </button>
            <button
              className="textlink"
              onClick={() => {
                setRecall(false)
                setChosen([])
                setHint('')
              }}
            >
              Снова посмотреть слова
            </button>
          </div>
        </>
      )}
    </>
  )
}

function Pairs({ level, finish }: RoundProps) {
  const [deck] = useState(() => pairRound(level))
  const [turned, turn] = useState<number[]>([])
  const [found, match] = useState<number[]>([])
  const message =
    turned.length === 2
      ? 'Выберите новую пару'
      : turned.length === 1
        ? 'Откройте вторую'
        : found.length
          ? 'Пара найдена!'
          : 'Откройте две карточки'
  function reveal(i: number) {
    if (found.includes(deck[i])) return
    if (turned.length !== 1) {
      turn([i])
      return
    }
    const first = turned[0]
    if (first === i) return
    if (deck[first] !== deck[i]) {
      turn([first, i])
      return
    }
    const next = [...found, deck[i]]
    match(next)
    turn([])
    if (next.length * 2 === deck.length) finish()
  }
  return (
    <>
      <p role="status" className="minute-status">
        Найдено пар — {found.length} из {deck.length / 2}
        <span className="minute-hint">
          <span aria-hidden="true">Откройте две карточки</span>
          <span>{message}</span>
        </span>
      </p>
      <div
        className="minute-pairs"
        role="group"
        aria-label="Карточки с растениями"
        data-count={deck.length}
      >
        {deck.map((id, i) => {
          const [image, name] = plants[id]
          const paired = found.includes(id)
          const visible = paired || turned.includes(i)
          const label = 'Карточка ' + (i + 1) + (visible ? ', ' + name : ', закрыта')
          return (
            <button
              key={i}
              className="minute-card"
              aria-disabled={paired || (turned.length === 1 && visible)}
              aria-label={label + (paired ? ', пара найдена' : '')}
              data-open={visible}
              data-paired={paired}
              onClick={() => reveal(i)}
            >
              <span aria-hidden="true" className="minute-card-back">
                <Leaf />
                {i + 1}
              </span>
              <span aria-hidden="true" className="minute-card-front">
                <img alt="" src={image} draggable="false" />
                {paired && <Check />}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

function OddOne({ level, finish }: RoundProps) {
  const [{ side, common, other, target }] = useState(() => oddRound(level, pictures.length))
  const [tried, mark] = useState<number[]>([])
  return (
    <>
      <p className="minute-status minute-hint" role="status">
        <span aria-hidden="true">Нажмите на непохожий рисунок</span>
        <span>{tried.length ? 'Попробуйте ещё раз' : 'Нажмите на непохожий рисунок'}</span>
      </p>
      <div
        className="minute-odd"
        style={{ gridTemplateColumns: 'repeat(' + side + ', minmax(0, 1fr))' }}
        role="group"
        aria-label="Поле рисунков"
      >
        {Array.from({ length: side * side }, (_, i) => {
          const [Icon, name] = pictures[i === target ? other : common]
          const seen = tried.includes(i)
          return (
            <button
              key={i}
              aria-disabled={seen}
              aria-label={
                name +
                ', ряд ' +
                (Math.floor(i / side) + 1) +
                ', место ' +
                ((i % side) + 1) +
                (seen ? ', уже выбрано' : '')
              }
              onClick={() => {
                if (i === target) finish()
                else if (!seen) mark([...tried, i])
              }}
            >
              <Icon aria-hidden="true" />
              {seen && <span aria-hidden="true" />}
            </button>
          )
        })}
      </div>
    </>
  )
}

const rounds = { words: Words, odd: OddOne, pairs: Pairs }

function GameWindow({ date, close }: { date: string; close: () => void }) {
  const game = gameForDay(date)
  const info = games[game]
  const Round = rounds[game]
  const { guide, prefs, setData } = useApp()
  const { steps } = usePlan()
  const [level, choose] = useState(1)
  const [stage, show] = useState<'intro' | 'playing' | 'done'>('intro')
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    const el = heading.current
    if (el && el.closest('dialog[open]')) {
      el.closest('dialog')?.scrollTo(0, 0)
      el.focus({ preventScroll: true })
    }
  }, [stage])
  const existing = steps.find((s) => s.date === date && s.topic === topic && s.action === activity(game))
  function record() {
    const step = { ...createStep(topic, activity(game)), date, done: true }
    setData((d) => {
      // Keep any previously planned cognitive activity, including a suggested one.
      const current = d.notes.find(
        (n) => n.step?.date === date && n.step.topic === topic && n.step.action === step.action,
      )
      const note = stepNote(current?.step ? { ...current.step, done: true } : step, current?.activity)
      return {
        ...d,
        goals: d.goals.includes(topic) ? d.goals : [...d.goals, topic],
        notes: [note, ...d.notes.filter((n) => n.id !== note.id)],
      }
    })
  }
  return (
    <Modal title="Минутка для ума" close={close}>
      <div className="minute-game">
        {stage === 'intro' && <GameIcon game={game} />}
        {stage === 'done' && <CircleCheck className="minute-success" aria-hidden="true" />}
        <h3 ref={heading} tabIndex={-1}>
          {stage === 'done' ? 'Готово!' : info.title}
        </h3>
        {stage === 'intro' && (
          <>
            <p>{info.instruction}</p>
            {guide && <Speak text={info.instruction + ' Выберите вариант игры и нажмите «Начать».'} />}
            <fieldset>
              <legend>Выберите вариант</legend>
              <div className="minute-options">
                {info.choices.map((label, i) => (
                  <button key={label} aria-pressed={level === i} onClick={() => choose(i)}>
                    <Check aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
            <button className="btn primary" onClick={() => show('playing')}>
              <Play aria-hidden="true" />
              Начать
            </button>
            <p className="minute-aside">Игра без таймера и оценок. Ответы не сохраняются.</p>
          </>
        )}
        {stage === 'playing' && <Round level={level} finish={() => show('done')} />}
        {stage === 'done' && (
          <>
            <p>{info.finish} Спасибо, что уделили время себе!</p>
            <div className="minute-note">
              {existing?.done ? (
                <p role="status">
                  <Check aria-hidden="true" /> Выполнение отмечено в плане
                </p>
              ) : (
                <>
                  <button className="btn primary" onClick={record}>
                    Отметить в плане
                  </button>
                  <p className="minute-aside">
                    {prefs.remember
                      ? 'В план и дневник попадёт только отметка о выполнении игры.'
                      : 'Без сохранения на устройстве отметка исчезнет при обновлении страницы.'}
                  </p>
                </>
              )}
            </div>
            <div className="minute-actions">
              <button className="btn outline" onClick={() => show('intro')}>
                <RotateCcw aria-hidden="true" />
                Сыграть ещё
              </button>
              <button className="textlink" onClick={close}>
                На главную
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}

export function DailyMinute({ date }: { date: string }) {
  const [active, setActive] = useState<string | null>(null)
  const game = gameForDay(date)
  const { steps } = usePlan()
  const done = steps.some(
    (s) => s.date === date && s.topic === topic && s.action === activity(game) && s.done,
  )
  return (
    <section className="panel minute" aria-labelledby="daily-minute">
      <GameIcon game={game} />
      <div className="minute-copy">
        <h2 id="daily-minute">Минутка для ума</h2>
        <p>Сегодня — «{games[game].title}»</p>
        <span className="minute-duration">
          {done ? (
            <>
              <CircleCheck aria-hidden="true" />
              Выполнено
            </>
          ) : (
            <>
              <Clock3 aria-hidden="true" />
              1–2 минуты
            </>
          )}
        </span>
      </div>
      <button className="btn primary" aria-haspopup="dialog" onClick={() => setActive(today())}>
        <Play aria-hidden="true" />
        {done ? 'Сыграть ещё' : 'Начать игру'}
      </button>
      {active && <GameWindow date={active} close={() => setActive(null)} />}
    </section>
  )
}
