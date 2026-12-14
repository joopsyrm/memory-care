import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Brain,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  GraduationCap,
  HeartHandshake,
  Leaf,
  List,
  MessageCircle,
  Phone,
  Search,
  Send,
  Settings2,
  Trash2,
} from 'lucide-react'
import {
  quickTopics,
  respond,
  roots,
  scenarios,
  suggestions,
  type ChatTurn,
  type Reply,
} from './assistant'
import { byId, materials, type Item } from './knowledge'
import { useApp } from './state'
import { External, Link, Sources, Speak } from './ui'

type Choose = (id: string) => void
const icons = [Brain, BookOpen, Leaf, ClipboardList, HeartHandshake, Settings2]
const cardTypes = { article: 'Статья', practice: 'Задание', research: 'Публикация' }
function TopicList({ ids, choose, hub = false }: { ids: string[]; choose: Choose; hub?: boolean }) {
  return (
    <div
      className={hub ? 'helper-topics' : 'helper-choices'}
      role="group"
      aria-label={hub ? 'Темы помощника' : 'Продолжить разговор'}
    >
      {ids.map((id) => {
        const Icon = icons[roots.indexOf(id)] ?? MessageCircle
        return (
          <button className="btn outline" type="button" key={id} onClick={() => choose(id)}>
            {hub && <Icon aria-hidden="true" />}
            <span>{scenarios[id].label}</span>
          </button>
        )
      })}
    </div>
  )
}

function Hit({ item, brief, choose }: { item: Item; brief?: boolean; choose?: Choose }) {
  const Icon =
    item.contentType === 'article'
      ? BookOpen
      : item.contentType === 'research'
        ? GraduationCap
        : CalendarCheck
  return (
    <div className={'helper-hit ' + item.contentType}>
      <Link to="library" arg={item.id} kind="helper-reading">
        <Icon aria-hidden="true" />
        <span>
          <span className="helper-kind">
            {cardTypes[item.contentType]}
            {item.contentType === 'article'
              ? ' · ' + item.minutes + ' мин'
              : item.contentType === 'research'
                ? ' · ' + item.year
                : ''}
          </span>
          <strong>{item.title}</strong>
          {!brief && <span className="helper-excerpt">{item.description}</span>}
        </span>
        <ChevronRight aria-hidden="true" />
      </Link>
      {!brief && choose && (
        <button
          type="button"
          className="textlink"
          aria-label={'Кратко в чате · ' + item.title}
          onClick={() => choose('read:' + item.id)}
        >
          Кратко в чате
        </button>
      )}
    </div>
  )
}

function Answer({ reply: r, choose }: { reply: Reply; choose?: Choose }) {
  const [limit, extend] = useState(3)
  if (r.urgent)
    return (
      <div role="alert" className="urgent flow tight">
        <a className="btn primary" href="tel:112">
          <Phone aria-hidden="true" />
          Позвонить 112
        </a>
        <strong>{r.text}</strong>
      </div>
    )
  return (
    <div className="helper-answer">
      <div className="helper-text">
        {r.id.startsWith('read:') && <strong>{r.label}</strong>}
        <span>{r.text}</span>
        {choose && <Speak text={r.text} localOnly />}
      </div>
      {r.actions.length > 0 && (
        <div className="row helper-actions">
          {r.actions.map((a, i) => (
            <Link key={a.label} to={a.to} arg={a.arg} kind={'btn ' + (i === 0 ? 'primary' : 'outline')}>
              {a.label}
            </Link>
          ))}
        </div>
      )}
      {choose && r.next.length > 0 && (
        <TopicList
          ids={r.next}
          choose={choose}
          hub={r.id === 'start' || r.id === 'intro' || r.id === 'fallback'}
        />
      )}
      {r.cards.length > 0 && (
        <div className="helper-matches">
          <strong className="helper-caption">
            <BookOpen aria-hidden="true" />
            Из библиотеки{r.search ? ' · ' + r.cards.length : ''}
          </strong>
          {r.cards.slice(0, limit).map((id) => {
            const item = byId.get(id)
            return item && <Hit key={id} item={item} choose={choose} brief={!choose} />
          })}
          {r.cards.length > limit && choose && (
            <button type="button" className="btn outline" onClick={() => extend((n) => n + 3)}>
              Ещё материалы ({r.cards.length - limit})
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function Chat({ windowed = false }: { windowed?: boolean }) {
  const store = useApp()
  const page = store.page
  const technical = page === 'risk' || page === 'prepare'
  const local = useState<ChatTurn[]>([])
  const techDraft = useState('')
  const [messages, setMessages] = technical ? local : ([store.messages, store.setMessages] as const)
  const [draft, setDraft] = technical ? techDraft : ([store.draft, store.setDraft] as const)
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const last = useRef<HTMLDivElement>(null)
  const shouldFocus = useRef(false)
  const current = messages.length - 1
  const previous = messages[current]?.reply
  const menu = !previous || previous.id === 'start'
  const [suggest, offer] = useState(true)
  const hints = useMemo(
    () => (!technical && suggest && draft.trim().length >= 3 ? suggestions(draft, previous) : []),
    [technical, suggest, draft, previous],
  )
  const welcome = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = log.current
    const response = last.current
    if (!box) return
    if (!response) {
      box.scrollTop = 0
      if (shouldFocus.current) {
        shouldFocus.current = false
        welcome.current?.focus({ preventScroll: true })
        welcome.current?.scrollIntoView({ block: 'nearest' })
      }
      return
    }
    // Keep the start of the reply visible even when the previous choices disappear.
    box.scrollTop += response.getBoundingClientRect().top - box.getBoundingClientRect().top - 6
    if (shouldFocus.current) {
      shouldFocus.current = false
      response.focus({ preventScroll: true })
      box.scrollIntoView({ block: 'nearest' })
    }
  }, [messages])
  function send(q: string, choice?: string) {
    const query = q.trim()
    if (!query) return
    const reply = respond(query, previous, choice, page)
    shouldFocus.current = true
    setMessages([...messages, { query, reply }])
    setDraft('')
    offer(true)
  }
  function choose(id: string) {
    send(scenarios[id].label, id)
  }
  function clear() {
    setMessages([])
    setDraft('')
    offer(true)
    input.current?.focus()
  }
  return (
    <div className={'chat helper ' + (windowed ? '' : 'panel')}>
      <div className="helper-intro">
        {technical
          ? 'Во время прохождения доступна техническая помощь. Ответы на задания не подсказываю.'
          : 'Работаю без интернета по материалам сайта. Не ставлю диагнозы. Не указывайте личные данные.'}
      </div>
      {previous && (
        <div className="helper-bar">
          <button
            className="textlink"
            type="button"
            onClick={() => {
              shouldFocus.current = true
              setMessages(messages.slice(0, -1))
              setDraft('')
              offer(true)
            }}
          >
            <ChevronLeft aria-hidden="true" />
            Назад
          </button>
          {!technical && !menu && (
            <button className="textlink" type="button" onClick={() => choose('start')}>
              <List aria-hidden="true" />К темам
            </button>
          )}
          <button className="textlink" type="button" onClick={clear}>
            <Trash2 aria-hidden="true" />
            Очистить чат
          </button>
        </div>
      )}
      {menu && (
        <div ref={welcome} className="helper-welcome" tabIndex={-1}>
          <strong>{technical ? 'Помощь при прохождении' : 'Что вы хотите узнать?'}</strong>
          {previous && <span role="status">{previous.text}</span>}
          {!technical && <TopicList ids={roots} choose={choose} hub />}
          <TopicList ids={quickTopics(page)} choose={choose} />
        </div>
      )}
      <div
        ref={log}
        className="chat-log"
        role="log"
        aria-relevant="additions"
        tabIndex={0}
        aria-label="Переписка"
        hidden={menu}
      >
        {!menu &&
          messages.map(({ query, reply }, i) => {
            const active = i === current
            return (
              <div key={i} className="helper-turn">
                <p className="question">{query}</p>
                <div
                  ref={active ? last : undefined}
                  tabIndex={-1}
                  className="helper-output"
                  role="group"
                  aria-label={reply.label}
                >
                  <Answer reply={reply} choose={active ? choose : undefined} />
                </div>
              </div>
            )
          })}
      </div>
      <div className="helper-compose">
        <form
          className="message-form"
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault()
            send(draft)
          }}
        >
          <label className="helper-input">
            <Search aria-hidden="true" />
            <input
              ref={input}
              enterKeyHint="send"
              placeholder={
                technical
                  ? 'Вопрос о работе сайта'
                  : previous?.id === 'library'
                    ? 'Тема или название'
                    : 'Вопрос или тема'
              }
              maxLength={400}
              aria-label="Ваш вопрос"
              value={draft}
              autoComplete="off"
              spellCheck={false}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && hints.length) {
                  event.preventDefault()
                  event.stopPropagation()
                  offer(false)
                }
              }}
              onChange={(event) => {
                setDraft(event.target.value)
                offer(true)
              }}
            />
          </label>
          <button type="submit" className="btn primary" aria-label="Отправить" disabled={!draft.trim()}>
            <Send aria-hidden="true" />
          </button>
        </form>
        {hints.length > 0 && (
          <div className="helper-hints" role="group" aria-label="Подсказки библиотеки">
            <div className="row between">
              <strong>В библиотеке</strong>
              <button type="button" className="textlink" onClick={() => offer(false)}>
                Скрыть подсказки
              </button>
            </div>
            {hints.map((item) => (
              <Hit key={item.id} item={item} brief />
            ))}
          </div>
        )}
        {!technical && menu && !hints.length && (
          <div className="helper-tip">
            Ищу по всей библиотеке · {materials.length}{' '}
            {materials.length % 10 === 1 && materials.length % 100 !== 11
              ? 'материал'
              : materials.length % 10 >= 2 &&
                  materials.length % 10 <= 4 &&
                  !(materials.length % 100 >= 12 && materials.length % 100 <= 14)
                ? 'материала'
                : 'материалов'}
          </div>
        )}
      </div>
      <div className="helper-links">
        {windowed && !technical && (
          <Link kind="textlink" to="chat">
            Открыть на странице
          </Link>
        )}
        {windowed && technical ? (
          <button className="textlink" onClick={() => store.open(null)}>
            Вернуться к заданию
          </button>
        ) : (
          <Link to="help" kind="textlink">
            Помощь
          </Link>
        )}
        {!technical && (
          <Sources>
            <Link to="about" kind="textlink">
              Материалы и публикации проекта
            </Link>
            <External url="https://www.nhs.uk/symptoms/confusion/">
              NHS о внезапной спутанности сознания
            </External>
            <External url="https://78.mchs.gov.ru/deyatelnost/propaganda/propaganda-sredi-naseleniya/polezno-znat/vyzov-ekstrennyh-sluzhb">
              МЧС Санкт-Петербурга о вызове 112
            </External>
          </Sources>
        )}
      </div>
    </div>
  )
}
