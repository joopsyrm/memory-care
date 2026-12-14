import { useState } from 'react'
import { useApp, methodName, type RecordEntry } from './state'
import { Link, Speak } from './ui'
import {
  CalendarCheck,
  ClipboardPenLine,
  Clock3,
  FileText,
  Leaf,
  MessagesSquare,
  Info,
} from 'lucide-react'
import type { ResultReview } from './interpretation'
import { comparison, metric } from './trends'
import './result-brief.css'

type Clarification = Pick<RecordEntry, 'impact' | 'interference' | 'sageFocus'>
function Clarify({ r }: { r: RecordEntry }) {
  const { setData } = useApp()
  const observer = r.method === 'iqcode' || r.method === 'ad8'
  const sage = r.method === 'sage'
  const [revision, updateNotice] = useState(0)
  function update(patch: Clarification) {
    updateNotice((n) => n + 1)
    setData((d) => ({ ...d, results: d.results.map((v) => (v.id === r.id ? { ...v, ...patch } : v)) }))
  }
  return (
    <>
      <div className="clarify">
        <h4>Уточнить разбор</h4>
        <div className="flow tight">
          <p>
            По желанию добавьте наблюдения после прохождения. Краткий итог и пояснения обновятся сразу.
            Исходные ответы останутся прежними.
          </p>
          {sage && (
            <label className="field">
              Что потребовало больше всего усилий?
              <select
                value={r.sageFocus ?? ''}
                onChange={(e) =>
                  update({ sageFocus: (e.target.value || undefined) as RecordEntry['sageFocus'] })
                }
              >
                <option value="">Не указывать</option>
                <option value="words">Подбор слов и понятий</option>
                <option value="numbers">Расчёты</option>
                <option value="planning">Схемы и рисунки</option>
                <option value="time">Ориентировка во времени</option>
                <option value="recall">Возвращение к инструкции</option>
              </select>
            </label>
          )}
          <label className="field">
            {observer
              ? 'Как близкий справляется с привычными делами?'
              : 'Как вы справляетесь с привычными делами?'}
            <select
              value={r.impact ?? ''}
              onChange={(e) =>
                update({ impact: (e.target.value || undefined) as RecordEntry['impact'] })
              }
            >
              <option value="">Не указывать</option>
              <option value="independent">Самостоятельно, как прежде</option>
              <option value="effort">Нужно больше усилий</option>
              <option value="help">Стала нужна помощь</option>
            </select>
          </label>
          <label className="field">
            {observer
              ? 'Что могло мешать близкому в быту?'
              : sage
                ? 'Что могло помешать выполнению заданий?'
                : 'Что могло мешать вам в быту?'}
            <select
              value={r.interference ?? ''}
              onChange={(e) =>
                update({ interference: (e.target.value || undefined) as RecordEntry['interference'] })
              }
            >
              <option value="">Не указывать</option>
              <option value="sleep">Недосып или усталость</option>
              <option value="stress">Стресс или подавленность</option>
              <option value="senses">Трудности со слухом или зрением</option>
              {sage && <option value="interface">Управление устройством</option>}
            </select>
          </label>
          {(r.impact || r.interference || r.sageFocus) && (
            <button
              type="button"
              className="textlink"
              onClick={() =>
                update({ impact: undefined, interference: undefined, sageFocus: undefined })
              }
            >
              Убрать уточнения
            </button>
          )}
        </div>
      </div>
      <div role="status" aria-live="polite">
        {revision > 0 && (
          <p key={revision} className="update-note">
            Ваш разбор обновлён
          </p>
        )}
      </div>
    </>
  )
}
// The colour describes the next step, not a severity score. No clinical colour
// is assigned to forms awaiting review, missing observations or risk surveys.
const signals = {
  maintain: [Leaf, 'Без заметных изменений', 'maintain'],
  observe: [Clock3, 'Стоит обратить внимание', 'observe'],
  consult: [MessagesSquare, 'Обсудите с врачом', 'consult'],
  plan: [CalendarCheck, 'Темы для профилактики', 'neutral'],
  incomplete: [ClipboardPenLine, 'Недостаточно данных', 'neutral'],
  import: [FileText, 'Внесено вручную', 'neutral'],
  assessment: [FileText, 'Для оценки врачом', 'neutral'],
  unknown: [Info, 'Недостаточно наблюдений', 'neutral'],
} as const

export function ResultBrief({ r, review }: { r: RecordEntry; review: ResultReview }) {
  const { brief } = review
  const signal =
    brief.kind === 'incomplete' || brief.kind === 'import'
      ? brief.kind
      : r.entry === 'risk-survey'
        ? 'plan'
        : r.method === 'sage' && r.impact !== 'help'
          ? 'assessment'
          : brief.kind
  const [Icon, label, tone] = signals[signal]
  return (
    <div className="result-brief" data-tone={tone} aria-live="polite">
      <div className="result-headline">
        <Icon aria-hidden="true" />
        <h4>{r.method === 'cfq2' && signal === 'maintain' ? 'Нет частых затруднений' : label}</h4>
      </div>
      <p>{brief.takeaway ?? brief.description}</p>
    </div>
  )
}

export function ResultDetails({
  r,
  review,
  series,
  prepareReport,
}: {
  r: RecordEntry
  review: ResultReview
  series?: RecordEntry[]
  prepareReport: () => void
}) {
  const { guide, advanced, page } = useApp()
  const { title, description, next, kind, topics } = review.brief
  const risk = r.entry === 'risk-survey'
  const comparisonData = !guide && series && series.length > 1 ? comparison(series) : undefined
  const score = advanced && !comparisonData && r.entry === 'onsite' ? metric(r) : undefined
  const speech = [methodName(r.method), title, topics?.join(', '), description, next]
    .filter(Boolean)
    .join('. ')
    .replace(/\.{2,}/g, '.')
  const action =
    kind === 'incomplete' ? (
      <Link to={risk ? 'risk' : 'memory'} kind="btn primary">
        Начать заново
      </Link>
    ) : advanced && kind === 'consult' && r.method === 'sage' ? (
      <button type="button" className="btn primary" onClick={prepareReport}>
        Подготовить отчёт SAGE
      </button>
    ) : kind === 'consult' ? (
      <Link to="library" arg="visit" kind="btn primary">
        Как подготовиться к приёму
      </Link>
    ) : kind === 'import' ? null : r.method === 'ad8' || r.method === 'iqcode' ? (
      <Link to="family" kind="btn primary">
        Как поддержать близкого
      </Link>
    ) : (
      <Link to="tips" arg={risk ? r.id : ''} kind="btn primary">
        {risk ? 'Выбрать шаги для своего плана' : 'Подобрать рекомендации'}
      </Link>
    )
  return (
    <div className="result-overview">
      <div className="brief-reading">
        <h4>{title}</h4>
        {!!topics?.length && (
          <ul aria-label="Выбранные темы" className="result-topics">
            {topics.slice(0, 3).map((t) => (
              <li key={t}>{t}</li>
            ))}
            {topics.length > 3 && <li className="more-topics">И ещё {topics.length - 3} в разборе</li>}
          </ul>
        )}
        <p>{description}</p>
        {comparisonData && (
          <p className="result-comparison">
            <strong>{comparisonData.indicator.label}</strong> · было {comparisonData.before}, сейчас{' '}
            {comparisonData.now}
          </p>
        )}
        {score && (
          <p className="muted result-number">
            {score.label} ·{' '}
            <strong>{score.value.toLocaleString('ru-RU', { maximumFractionDigits: 2 })}</strong>
          </p>
        )}
      </div>
      <div className="brief-step">
        <p className="next-action">
          <strong>Следующий шаг</strong>
          {next}
        </p>
        <div className="row brief-actions">
          {page === 'history' ? (
            <Link to="results" arg={r.id} kind="textlink">
              Открыть результат
            </Link>
          ) : (
            action
          )}
          {guide && <Speak text={speech} />}
        </div>
      </div>
    </div>
  )
}

export function Explanation({ r, review }: { r: RecordEntry; review: ResultReview }) {
  const { sections, canClarify } = review
  return (
    <div className="reading-parts flow tight">
      {sections.map(({ label, text }) => (
        <div className="reading-part" key={label}>
          <h4>{label}</h4>
          <p>{text}</p>
        </div>
      ))}
      {canClarify && <Clarify r={r} />}
      {r.entry === 'onsite' && review.brief.kind !== 'consult' && (
        <Link kind="textlink" to="library" arg="visit">
          Как подготовиться к консультации
        </Link>
      )}
    </div>
  )
}
