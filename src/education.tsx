import { Lake } from './lake'
import { DailyMinute, useHomeDate } from './DailyMinute'
import { Disclosure } from './disclosure'
import { useState } from 'react'
import {
  BookOpen,
  Brain,
  CalendarCheck,
  Check,
  ClipboardList,
  Heart,
  Sprout,
  History,
  NotebookPen,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { PageTitle, Link, Notice, Speak, External, Sources } from './ui'
import { useApp } from './state'
import { t, type Page } from './i18n'
import { methods, iqForms, ukrLicense, ad8Terms, sageForm } from './methods'
import credits from './credits.txt?raw'

import { topics, priorityIndexes } from './topics'
import { Planner, PlanPrivacy, createStep, stepNote, AddStep } from './plan'
const sources = {
  lancet: ['Комиссия The Lancet по деменции, 2024', 'https://doi.org/10.1016/S0140-6736(24)01296-0'],
  who: ['ВОЗ, «Деменция»', 'https://www.who.int/ru/news-room/fact-sheets/detail/dementia'],
  stress: ['ВОЗ, «Стресс»', 'https://www.who.int/ru/news-room/questions-and-answers/item/stress'],
  food: ['ВОЗ, «Здоровое питание»', 'https://www.who.int/ru/news-room/fact-sheets/detail/healthy-diet'],
}
type Source = keyof typeof sources
export function Citation({ id }: { id: Source }) {
  return (
    <Sources>
      <External url={sources[id][1]}>{sources[id][0]}</External>
    </Sources>
  )
}
export function Home() {
  const { guide, advanced, data, training, tourTarget, tourSurveyed } = useApp()
  const date = useHomeDate()
  const afterExample = training && tourTarget === 'after-risk'
  // Only finishing the on-site survey creates this entry. Its lifetime follows the user's storage choice.
  const surveyed = training
    ? tourSurveyed || afterExample
    : data.results.some((r) => r.entry === 'risk-survey')
  const main: [Page, LucideIcon, string, string, string][] = [
    ['memory', Brain, 'Проверить память', 'Пять тестов на русском языке', 'memory'],
    surveyed
      ? ['tips', Sprout, 'Позаботиться о себе', 'Персональные рекомендации и мой план', 'risk']
      : ['risk', ShieldCheck, 'Узнать факторы риска', '14 вопросов о здоровье и привычках', 'risk'],
    ['results', ClipboardList, 'Мои результаты', 'Результаты и их объяснение', 'results'],
  ]
  const more: [Page, LucideIcon][] = [
    ['history', History],
    ['library', BookOpen],
    ['family', Users],
    ...(advanced ? [['diary', NotebookPen] as [Page, LucideIcon]] : []),
  ]
  return (
    <>
      <div className="home-hero">
        <h1>
          Забота о памяти
          <br />
          начинается сегодня
        </h1>
        <Lake />
      </div>
      <div className="section-head">
        <h2>С чего начнём?</h2>
        {guide && (
          <Speak
            text={`Выберите одно действие. Проверьте память, ${surveyed ? 'откройте рекомендации и личный план' : 'узнайте о факторах риска'} или посмотрите свои результаты. Если нужна помощь, нажмите знак вопроса вверху страницы.`}
          />
        )}
      </div>
      <div className={guide ? 'flow action-grid' : 'threecol action-grid'}>
        {main.map(([to, Icon, title, desc, slot]) => (
          <Link
            key={slot}
            tourKey={slot === 'risk' && afterExample ? 'after-risk' : slot}
            to={to}
            kind={`panel home-action home-action--${slot}`}
          >
            <Icon />
            <div>
              {afterExample && slot === 'risk' && (
                <span className="sample-tag">Пример после опроса</span>
              )}
              <h3>{title}</h3>
              {!guide && <p>{desc}</p>}
              {guide && to === 'tips' && <span className="sr-only">{desc}</span>}
            </div>
          </Link>
        ))}
      </div>
      {guide && (
        <div className="flow">
          <Link kind="btn outline" to="history" tourKey="previous">
            <History />
            Предыдущие результаты
          </Link>
          {!surveyed && (
            <Link kind="textlink" to="tips" tourKey="recommendations">
              <Sprout className="inline mr-2" />
              Рекомендации
            </Link>
          )}
          <Link kind="textlink" to="library">
            <BookOpen className="inline mr-2" />
            Библиотека знаний
          </Link>
        </div>
      )}
      {!guide && <Planner home date={date} />}
      {!training && <DailyMinute date={date} />}
      {!guide && (
        <>
          <h2>Мои материалы</h2>
          <div className="quick-links">
            {more.map(([to, Icon]) => (
              <Link key={to} to={to} tourKey={to} kind="btn outline">
                <Icon />
                {t.pages[to]}
              </Link>
            ))}
          </div>
        </>
      )}
      <Notice />
    </>
  )
}
export function Tips() {
  const [picked, pick] = useState(false)
  const {
    training,
    guide,
    arg,
    data: { goals, results },
    setData,
  } = useApp()
  const survey =
    results.find((r) => r.entry === 'risk-survey' && r.id === arg) ??
    results.find((r) => r.entry === 'risk-survey')
  const priorities = [
    ...new Set(
      (survey?.responses ?? []).flatMap((a, i) => (a.answer === 'Да' ? (priorityIndexes[i] ?? []) : [])),
    ),
  ]
  const [view, changeView] = useState(arg === 'plan' ? 'plan' : priorities.length ? 'priority' : 'all')
  const [added, announce] = useState('')
  const only = view === 'plan'
  function toggle(title: string) {
    const was = goals.includes(title)
    announce(was ? '' : title)
    const step = { ...createStep(title, topics.find((t) => t[0] === title)![3]), suggested: true }
    setData((d) => ({
      ...d,
      goals: was ? d.goals.filter((x) => x !== title) : [...d.goals, title],
      notes:
        was || d.notes.some((n) => n.step?.topic === title) ? d.notes : [stepNote(step), ...d.notes],
    }))
  }
  return (
    <>
      <PageTitle
        title="Мои рекомендации"
        desc="Выберите важные для вас темы. Из предложенных шагов можно составить личный план на неделю."
      />
      {guide && (
        <Speak text="Выберите тему. Прочитайте совет. Чтобы вернуться к нему позже, нажмите В мой план. Затем откройте Мой план." />
      )}
      <div className="row">
        {priorities.length > 0 && (
          <button
            className="btn outline tab"
            aria-pressed={view === 'priority'}
            onClick={() => changeView('priority')}
          >
            По итогам опроса
          </button>
        )}
        <button
          className="btn outline tab"
          aria-pressed={view === 'all'}
          onClick={() => changeView('all')}
        >
          Все темы
        </button>
        <button className="btn outline tab" aria-pressed={only} onClick={() => changeView('plan')}>
          <CalendarCheck />
          Мой план ({goals.length})
        </button>
        {!only && <AddStep />}
        {survey && (
          <Link to="risk" kind="textlink">
            <ShieldCheck aria-hidden="true" className="inline mr-2" />
            Обновить факторы риска
          </Link>
        )}
      </div>
      {view === 'all' && survey && !priorities.length && (
        <p className="notice">
          В этом опросе нет отмеченных тем. Вы можете самостоятельно выбрать, что добавить в план.
        </p>
      )}
      {view === 'priority' && (
        <p className="notice">
          Здесь собраны темы, связанные с вашими ответами в опросе факторов риска. Выберите подходящий
          вам шаг.
        </p>
      )}
      {only && <Planner />}
      <div className={guide ? 'flow' : 'twocol'}>
        {(view === 'priority'
          ? priorities.map((i) => topics[i])
          : topics.filter(([title]) => !only || goals.includes(title))
        ).map(([title, Icon, why, action, source]) => {
          const chosen = training ? picked && title === topics[0][0] : goals.includes(title)
          const content = (
            <>
              <p>{why}</p>
              <p>
                <strong>Идея для плана</strong>
                <br />
                {action}
              </p>
              {guide && <Speak text={why + ' ' + action} />}
              <Citation id={source} />
              <div className="row">
                <button
                  data-tour={title === topics[0][0] ? 'pick' : undefined}
                  className="btn outline pick-topic"
                  aria-pressed={chosen}
                  onClick={() => (training ? pick(!picked) : toggle(title))}
                >
                  {training && <span className="sample-tag">Пример</span>}
                  {chosen ? (
                    <>
                      <Check />
                      Убрать из плана
                    </>
                  ) : (
                    <>
                      <Heart />В мой план
                    </>
                  )}
                </button>
                {!training && !only && chosen && (
                  <button
                    className="textlink"
                    onClick={() => {
                      changeView('plan')
                      window.scrollTo(0, 0)
                    }}
                  >
                    Открыть мой план
                  </button>
                )}
              </div>
              {added === title && chosen && (
                <>
                  <span className="sr-only" role="status">
                    {title} — добавлено в мой план
                  </span>
                  <PlanPrivacy />
                </>
              )}
            </>
          )
          if (guide && !only)
            return (
              <Disclosure
                key={title}
                name={training ? undefined : 'recommendations'}
                className="guide-topic"
                label={
                  <>
                    <Icon aria-hidden="true" />
                    <span>{title}</span>
                    {chosen && <Check aria-label="В плане" />}
                  </>
                }
              >
                <div className="flow tight">{content}</div>
              </Disclosure>
            )
          return (
            <section className={'panel flow tight tip-card ' + (chosen ? 'blue' : '')} key={title}>
              <div className="row">
                <Icon />
                <h3>{title}</h3>
              </div>
              {content}
            </section>
          )
        })}
      </div>
      <Notice>
        Выбор тем определяет содержание плана. Это общие идеи для повседневной жизни. Они не гарантируют
        предотвращение заболевания и не заменяют персональные назначения врача.
      </Notice>
      <Link kind="textlink" to="privacy">
        Где хранится мой план?
      </Link>
    </>
  )
}
export function Family() {
  return (
    <>
      <PageTitle
        title="Для близких"
        desc="Если вы заметили перемены, начните со спокойного разговора. Выберите время, когда никто не спешит."
      />
      <div className="panel flow">
        <h2>Как предложить помощь</h2>
        <div className="notice">
          «Мне показалось, что тебе стало сложнее следить за расписанием. Как ты это ощущаешь? Если
          хочешь, можем вместе обсудить это с врачом».
        </div>
        <ul>
          <li>
            Говорите о конкретной ситуации и выслушайте ответ. Избегайте проверок памяти без согласия.
          </li>
          <li>Уточните, что будет полезно. Можно вместе записать вопросы или сходить на приём.</li>
          <li>
            Оставляйте человеку право решать, какой помощью воспользоваться и кому показывать записи.
          </li>
          <li>
            Позаботьтесь и о своём отдыхе. Договоритесь с родными, как разделить повседневные дела.
          </li>
        </ul>
        <Citation id="who" />
      </div>
      <Link to="memory" arg="family" kind="btn primary">
        Методики для близких — AD8 и IQCODE
      </Link>
      <Consultation />
    </>
  )
}
export function Consultation() {
  return (
    <section className="panel flow tight">
      <h2>Как подготовиться к консультации</h2>
      <ol>
        <li>Вспомните, когда вы впервые заметили изменения и в каких ситуациях они повторяются.</li>
        <li>Запишите примеры, вопросы о сне, настроении, слухе и зрении.</li>
        <li>
          Возьмите список принимаемых лекарств и имеющиеся заключения. Уточните, нужны ли дополнительные
          обследования.
        </li>
      </ol>
      <div className="row">
        <Link to="clinics" kind="btn primary" />
        <Link to="hotlines" kind="btn outline" />
      </div>
    </section>
  )
}
export function About() {
  return (
    <>
      <PageTitle
        title="О проекте"
        desc="«Сохранность памяти» — учебный проект по психологии здоровья для людей от 40 лет и их близких."
      />
      <section className="panel flow">
        <h2>Что можно узнать на сайте</h2>
        <p>
          Мы помогаем разобраться, чем оценка текущей работы памяти отличается от изучения факторов риска
          деменции. Здесь можно выбрать подходящий формат, познакомиться с методиками и подготовить
          вопросы врачу.
        </p>
        <Notice>
          Сайт не определяет наличие болезни Альцгеймера. Интерпретацию результатов обсудите со
          специалистом.
        </Notice>
        <p>
          На сайте можно пройти пять методик по-русски. Вопросы и инструкции адаптированы для экрана. В
          AD8, IQCODE и SAGE использован перевод проекта. Клиническая проверка этих экранных версий не
          проводилась. Для знакомства с кнопками есть отдельная «Открытка с озера».
        </p>
      </section>
      <section className="panel flow">
        <Sources label="Научные источники и методики">
          <p>
            Обзор профилактики, помощи и ухода, Livingston и соавторы, The Lancet, 2024. В нём
            рассмотрены 14 потенциально изменяемых факторов риска.
          </p>
          <External url={sources.lancet[1]}>{sources.lancet[0]}</External>
          {methods.map((m) => (
            <div key={m.id}>
              <h3>
                {m.name} · {m.count}
              </h3>
              <p className="my-2">{m.developer}</p>
              <p className="my-2">{m.limits}</p>
              {m.id === 'ukr7' && (
                <p className="my-2">
                  Формулировки адаптированы для экрана по статье М. А. Морозовой и соавторов,
                  «Терапевтический архив», 2024. Адаптация распространяется на условиях оригинала.
                </p>
              )}
              {m.id === 'ad8' && (
                <p className="my-2">AD8 © 2005 Washington University, St. Louis, Missouri.</p>
              )}
              {m.id === 'sage' && (
                <p className="my-2">
                  SAGE, форма 1. Задания и иллюстрации © 2007–2021 The Ohio State University. Автор —
                  Douglas W. Scharre.
                </p>
              )}
              <div className="row">
                <External url={m.source}>Научная публикация</External>
                <External url={m.url}>{m.action}</External>
                {m.id === 'ukr7' && <External url={ukrLicense}>Лицензия CC BY-NC-SA 4.0</External>}
                {m.id === 'ad8' && <External url={ad8Terms}>Условия использования AD8</External>}
                {m.id === 'iqcode' &&
                  iqForms.map((f) => (
                    <External key={f.title} url={f.href}>
                      {f.title} (PDF)
                    </External>
                  ))}
                {m.id === 'sage' && <External url={sageForm}>Форма 1 на английском (PDF)</External>}
              </div>
            </div>
          ))}
          <h3>Материалы для чтения</h3>
          {(['who', 'stress', 'food'] as const).map((id) => (
            <External key={id} url={sources[id][1]}>
              {sources[id][0]}
            </External>
          ))}
          <Link kind="textlink" to="library" arg="science">
            Подборка научных публикаций
          </Link>
        </Sources>
        <Disclosure label="Лицензии шрифтов и компонентов">
          <div className="whitespace-pre-wrap" lang="en">
            {credits}
          </div>
        </Disclosure>
      </section>
    </>
  )
}
