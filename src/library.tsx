import { useState, useRef } from 'react'
import { BookOpen, Bookmark, Check, Clock, ClipboardList, GraduationCap, Search } from 'lucide-react'
import { useApp, go } from './state'
import { PageTitle, Link, External, Modal, Sources, Speak } from './ui'
import { references, sections, type Section } from './catalog'
import { Workbook } from './exercises'
import { exercises } from './practices'
import { materials, findMaterials, related, type Item } from './knowledge'

const picks = ['forget', 'sleep', 'motion', 'visit', 'talk']
const featured = picks.map((id) => materials.find((m) => m.id === id)!)
const topicKeys = Object.keys(sections) as Section[]
function SourceList({ item }: { item: Item }) {
  return (
    <Sources label={item.contentType === 'research' ? 'Источник и публикация' : 'Источники'}>
      {item.sources.map((key, i) => {
        const s = references[key]
        return (
          <div key={key} className="flow tight">
            {item.contentType === 'research' && !i ? (
              <>
                <p>
                  {item.author} · {item.year} · {item.publication} · {s.language}
                </p>
                <External url={s.sourceUrl}>
                  {key === 'N03'
                    ? 'Открыть исследование'
                    : key === 'N01'
                      ? 'Открыть руководство'
                      : 'Открыть публикацию'}
                </External>
              </>
            ) : (
              <External url={s.sourceUrl}>
                {s.sourceName} · {s.language}
              </External>
            )}
          </div>
        )
      })}
    </Sources>
  )
}
function SaveButton({ item, full = false }: { item: Item; full?: boolean }) {
  const { data, setData } = useApp()
  const favorites = data.favorites ?? []
  const saved = favorites.includes(item.id)
  const action = saved ? 'Убрать из избранного' : 'В избранное'
  return (
    <button
      className={full ? 'btn outline' : 'bookmark'}
      title={action}
      aria-pressed={saved}
      aria-label={action + ' — ' + item.title}
      onClick={() => {
        setData((d) => ({
          ...d,
          favorites: saved ? favorites.filter((x) => x !== item.id) : [...favorites, item.id],
        }))
      }}
    >
      <Bookmark fill={saved ? 'currentColor' : 'none'} />
      {full && action}
    </button>
  )
}
function MaterialView({
  item,
  close,
  choose,
}: {
  item: Item
  close: () => void
  choose: (item: Item) => void
}) {
  const { guide, advanced } = useApp()
  const tool = exercises.find((t) => t.id === related[item.id])
  return (
    <Modal title={item.title} close={close}>
      <div className="flow reading">
        {item.contentType === 'article' && (
          <>
            <p className="row muted">
              <Clock />
              {item.minutes} мин чтения · Сверка с источниками {item.reviewed}
            </p>
            {item.paragraphs.map((text, i) => (
              <div className="flow tight" key={i}>
                {item.related && i === (item.id === 'stress' ? 0 : 1) && <h3>{item.related}</h3>}
                <p>{text}</p>
              </div>
            ))}
            {guide && <Speak text={item.paragraphs.join(' ')} />}
            {tool && (
              <button className="btn secondary" onClick={() => choose(tool)}>
                <ClipboardList />
                {tool.title}
              </button>
            )}
            {item.id === 'change' && (
              <Link to="risk" kind="textlink">
                Выбрать темы для консультации
              </Link>
            )}
            {item.id === 'visit' && (
              <Link to="clinics" kind="textlink">
                Клиники Санкт-Петербурга
              </Link>
            )}
          </>
        )}
        {item.contentType === 'research' && <p>{item.description}</p>}
        {item.contentType === 'practice' && <Workbook item={item} />}
        <SourceList item={item} />
        <div className="row">
          <button className="btn outline" onClick={close}>
            К библиотеке
          </button>
          {advanced && <SaveButton item={item} full />}
        </div>
      </div>
    </Modal>
  )
}
export function Library() {
  const { arg, guide, advanced, data, prefs } = useApp()
  const direct = materials.find((m) => m.id === arg)
  const initial = topicKeys.find((k) => k === arg)
  const [query, search] = useState('')
  const [category, choose] = useState<Section | 'all'>(initial ?? 'all')
  const [all, show] = useState(!guide || !!initial)
  const [favorite, only] = useState(false)
  const [limit, extend] = useState(8)
  const [active, view] = useState<Item | undefined>(direct)
  const list = useRef<HTMLDivElement>(null)
  const full = !guide || all
  const saved = advanced && favorite
  const ids = data.favorites ?? []
  function reset() {
    choose('all')
    search('')
    only(false)
    extend(8)
  }
  const rows = full
    ? findMaterials(query).filter(
        (m) => (!saved || ids.includes(m.id)) && (category === 'all' || m.category === category),
      )
    : featured
  function close() {
    view(undefined)
    if (direct) go('library')
  }
  return (
    <>
      <PageTitle
        title="Библиотека знаний"
        desc={
          full
            ? 'Выберите тему или найдите статью, публикацию или практическое задание.'
            : 'Пять коротких материалов для начала. Откройте статью, чтобы прочитать или прослушать её.'
        }
      />
      {full && (
        <section aria-label="Поиск и фильтры" className="panel flow tight library-filter">
          <div className="search-bar">
            <label className="field">
              <span className="row">
                <Search />
                Поиск по материалам
              </span>
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  search(e.target.value)
                  extend(8)
                }}
                placeholder="Например, сон или давление"
              />
            </label>
            {advanced && (
              <button
                className="btn outline tab"
                aria-pressed={saved}
                onClick={() => {
                  reset()
                  only(!saved)
                }}
              >
                <Bookmark />
                Избранное ({ids.length})
              </button>
            )}
          </div>
          <label className="field compact-filter">
            Раздел библиотеки
            <select
              value={category}
              onChange={(e) => {
                choose(e.target.value as Section | 'all')
                extend(8)
              }}
            >
              <option value="all">Все темы</option>
              {topicKeys.map((key) => (
                <option key={key} value={key}>
                  {sections[key]}
                </option>
              ))}
            </select>
          </label>
          <div className="row themes" role="group" aria-label="Раздел библиотеки">
            {(['all', ...topicKeys] as const).map((key) => (
              <button
                key={key}
                className="btn outline tab"
                aria-pressed={category === key}
                onClick={() => {
                  choose(key)
                  extend(8)
                }}
              >
                {category === key && <Check />}
                {key === 'all' ? 'Все темы' : sections[key]}
              </button>
            ))}
          </div>
          {saved && (
            <p className="muted">
              {prefs.remember
                ? 'Избранное сохраняется в этом браузере.'
                : 'Избранное доступно до обновления страницы. Для постоянного хранения включите сохранение записей в настройках конфиденциальности.'}{' '}
              <Link kind="textlink" to="privacy">
                Управление данными
              </Link>
            </p>
          )}
        </section>
      )}
      {full && (
        <div className="section-head">
          <strong role="status">Найдено материалов — {rows.length}</strong>
          {(query || category !== 'all' || saved) && (
            <button className="textlink" onClick={reset}>
              Сбросить фильтры
            </button>
          )}
        </div>
      )}
      {!rows.length && (
        <p role="status" className="panel">
          {saved && !ids.length
            ? 'В избранном пока пусто. Нажмите на закладку у нужной карточки.'
            : 'Попробуйте другое слово или выберите «Все темы».'}
        </p>
      )}
      <div ref={list} className={(guide ? 'flow' : 'twocol') + ' reading-list'}>
        {rows.slice(0, limit).map((m) => {
          const paper = m.contentType === 'research',
            practice = m.contentType === 'practice'
          const Icon = paper ? GraduationCap : practice ? ClipboardList : BookOpen
          const action = practice ? 'Начать' : 'Получить ответ'
          return (
            <article className="panel flow tight reading-card" key={m.id} data-card={m.id}>
              <div className="section-head">
                <div className="row muted">
                  <Icon />
                  {paper ? 'Научная публикация' : sections[m.category]}
                </div>
                {advanced && <SaveButton item={m} />}
              </div>
              <h2 className="article-heading">{m.title}</h2>
              <p>{m.description}</p>
              <div className="card-bottom">
                {paper ? (
                  <SourceList item={m} />
                ) : (
                  <button
                    className={practice ? 'btn primary' : 'btn outline'}
                    onClick={() => view(m)}
                    aria-label={action + ' — ' + m.title}
                  >
                    {action}
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>
      {!full ? (
        <button
          className="btn primary"
          onClick={() => {
            show(true)
            window.scrollTo(0, 0)
            requestAnimationFrame(() =>
              document.querySelector<HTMLInputElement>('.library-filter input')?.focus(),
            )
          }}
        >
          Все материалы
        </button>
      ) : (
        rows.length > limit && (
          <button
            className="btn outline"
            onClick={() => {
              const first = limit
              extend(limit + 8)
              requestAnimationFrame(() => {
                const el = list.current?.children[first] as HTMLElement | undefined
                if (el) {
                  el.tabIndex = -1
                  el.focus()
                }
              })
            }}
          >
            Показать ещё ({rows.length - limit})
          </button>
        )
      )}
      <div className="row">
        <Link kind="textlink" to="family">
          Поддержка для близких
        </Link>
        {guide && full && (
          <button
            className="textlink"
            onClick={() => {
              reset()
              show(false)
              window.scrollTo(0, 0)
            }}
          >
            К подборке для начала
          </button>
        )}
      </div>
      {active && <MaterialView key={active.id} item={active} close={close} choose={view} />}
    </>
  )
}
