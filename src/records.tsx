import { AddStep, StepRow } from './plan'
import { ExampleChart, ChangeSummary, repeatArg, repeatSeries, Trends } from './trends'
import { analyze, interpret, sageIncomplete } from './interpretation'
import {
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
  type Ref,
} from 'react'
import {
  BookOpen,
  Calendar,
  Eye,
  EyeOff,
  Download,
  FilePlus2,
  FileText,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { ResponsePicture } from './sage'
import { Explanation, ResultBrief, ResultDetails } from './review'
import { methods } from './methods'
import { Notice, PageTitle, Link, External } from './ui'
import { Disclosure } from './disclosure'
import { Remember } from './support'
import { useApp, displayDate, go, today, methodName, uid, type Method, type RecordEntry } from './state'

const categories = ['Текущее когнитивное функционирование', 'Факторы риска деменции']
const category = (r: RecordEntry) => Number(r.method === 'risk-note' || r.method === 'cogdrisk')
const source = (r: RecordEntry) =>
  r.entry === 'onsite'
    ? 'Пройдено на сайте «Сохранность памяти»'
    : r.entry === 'risk-survey'
      ? 'Опрос на сайте «Сохранность памяти»'
      : r.method === 'risk-note'
        ? 'Выбор тем в разделе факторов риска'
        : r.entry === 'ukr-form'
          ? 'Перенос ответов из бланка УКР-7'
          : r.method === 'demo'
            ? 'Пример прохождения на сайте'
            : r.method === 'example'
              ? 'Вымышленный набор для графика'
              : r.pdf
                ? 'Ручной ввод с PDF'
                : 'Ручной ввод'
const isExample = (r: RecordEntry) => r.method === 'example' || r.method === 'demo'
const byDate = (a: { date: string }, b: { date: string }) => b.date.localeCompare(a.date)

async function loadPdf(file: File) {
  if (file.size > 1024 * 1024)
    throw Error('Максимальный размер файла — 1 МБ. Выберите PDF меньшего размера.')
  const head = await file.slice(0, 5).text()
  const tail = await file.slice(-1024).text()
  if (head !== '%PDF-' || !tail.includes('%%EOF'))
    throw Error('Файл не похож на завершённый PDF. Проверьте документ и попробуйте ещё раз.')
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve('data:application/pdf;base64,' + String(reader.result).split(',')[1])
    reader.onerror = () => reject(Error('Не удалось прочитать файл. Попробуйте выбрать его ещё раз.'))
    reader.readAsDataURL(file)
  })
}
function DateField({ date, change }: { date: string; change: (s: string) => void }) {
  return (
    <label className="field">
      Дата
      <input
        type="date"
        required
        min="1900-01-01"
        max={today()}
        value={date}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  )
}
export function AddRecord() {
  const { advanced, arg, add } = useApp()
  const [method, select] = useState<Method>(methods.find((m) => m.id === arg)?.id ?? 'ukr7')
  const [form, setForm] = useState('16')
  const [date, setDate] = useState(today)
  const [raw, setRaw] = useState(''),
    [variant, setVariant] = useState('')
  const [file, setFile] = useState<File>(),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!raw.trim()) {
      fail('Укажите исходный результат.')
      return
    }
    fail('')
    wait(true)
    try {
      const pdf = advanced && file ? await loadPdf(file) : undefined
      const id = uid()
      const description =
        method === 'iqcode'
          ? ['Форма IQCODE, ' + form + ' вопросов', variant.trim()].filter(Boolean).join(' · ')
          : variant.trim()
      add({ id, method, date, raw: raw.trim(), variant: description, pdf })
      go('results', id)
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Ошибка чтения файла. Запись не создана.')
    } finally {
      wait(false)
    }
  }
  return (
    <div className="narrow flow">
      <PageTitle
        title="Добавить результат"
        desc="Перенесите результат из бланка или заключения. Укажите дату прохождения и версию методики."
      />
      <Notice>
        Не указывайте имя или контакты. Результаты, внесённые вручную, сохраняются без автоматической
        интерпретации.
      </Notice>
      <form className="panel flow" onSubmit={submit}>
        <label className="field">
          Методика
          <select value={method} onChange={(e) => select(e.target.value as Method)}>
            {methods.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">{categories[0]}</p>
        {method === 'iqcode' && (
          <label className="field">
            Форма IQCODE
            <select value={form} onChange={(e) => setForm(e.target.value)}>
              <option value="16">Краткая, 16 вопросов</option>
              <option value="26">Полная, 26 вопросов</option>
            </select>
          </label>
        )}
        <DateField date={date} change={setDate} />
        <label className="field">
          Исходный результат
          <input
            required
            value={raw}
            maxLength={240}
            placeholder="Результат из бланка"
            onChange={(e) => setRaw(e.target.value)}
          />
        </label>
        <label className="field">
          Версия, язык и единицы (необязательно)
          <input
            value={variant}
            maxLength={85}
            placeholder="Например, форма А, английский, баллы"
            onChange={(e) => setVariant(e.target.value)}
          />
        </label>
        {advanced && (
          <>
            <p>
              Для графика впишите одно число в поле результата и одинаково укажите версию, язык и единицы
              только у сопоставимых записей.
            </p>
            <label className="field">
              PDF до 1 МБ (необязательно)
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => {
                  setFile(e.target.files?.[0])
                  fail('')
                }}
              />
            </label>
            <p>Файл будет прикреплён к записи на устройстве. Текст и баллы из него не извлекаются.</p>
          </>
        )}
        <Remember />
        <label className="check">
          <input type="checkbox" required />Я проверил запись. Она не содержит имён и контактных данных.
        </label>
        {error && (
          <p role="alert" className="notice">
            {error}
          </p>
        )}
        <div className="row">
          <button className="btn primary" disabled={busy}>
            Добавить в результаты
          </button>
          <Link kind="btn outline" to="history">
            Отмена
          </Link>
        </div>
      </form>
    </div>
  )
}
function DeleteAction({ onDelete }: { onDelete: () => void }) {
  const [confirm, ask] = useState(false)
  return confirm ? (
    <div className="row" role="group" aria-label="Подтвердите удаление">
      <span>Удалить запись?</span>
      <button className="btn primary" onClick={onDelete}>
        Да, удалить
      </button>
      <button className="btn outline" onClick={() => ask(false)}>
        Отмена
      </button>
    </div>
  ) : (
    <button className="textlink" onClick={() => ask(true)}>
      <Trash2 className="inline mr-2" />
      Удалить
    </button>
  )
}
function AnswerSheet({ r }: { r: RecordEntry }) {
  return (
    <ol className="response-list">
      {r.responses?.map((a, i) => (
        <li key={i}>
          <p>{a.title}</p>
          <strong>{a.answer}</strong>
          <ResponsePicture response={a} />
        </li>
      ))}
    </ol>
  )
}
function AnswerChanges({ current, previous }: { current: RecordEntry; previous: RecordEntry }) {
  const sage = current.method === 'sage'
  const changes = current.responses!.flatMap((answer, i) => {
    const before = previous.responses![i]
    return sage || before.answer !== answer.answer ? [{ answer, before, i }] : []
  })
  return (
    <div className="flow tight">
      <p>
        Прошлое прохождение · {displayDate(previous.date)}
        <br />
        Текущее · {displayDate(current.date)}
      </p>
      {sage && <p>Ответы и рисунки SAGE можно обсудить со специалистом. Сайт не выставляет баллы.</p>}
      {current.method === 'ad8' && (
        <p>
          Сравнить числа пока нельзя. В одном из опросов не хватило наблюдений. Важно, чтобы на вопросы
          отвечал один и тот же человек об одном и том же близком.
        </p>
      )}
      {!changes.length && <p>Ответы совпадают с предыдущим прохождением.</p>}
      {changes.map(({ answer, before, i }) => (
        <div className="flow tight" key={i}>
          <strong>{answer.title}</strong>
          <p>Было · {before.answer}</p>
          <ResponsePicture response={before} />
          <p>Сейчас · {answer.answer}</p>
          <ResponsePicture response={answer} />
        </div>
      ))}
    </div>
  )
}
type RecordProps = {
  r: RecordEntry
  series?: RecordEntry[]
  prepareReport: () => void
}

// Reserve the larger label's footprint, even if it wraps at higher zoom.
function ResultLabel({ open, closed, shown }: { open: boolean; closed: string; shown: string }) {
  return (
    <span className="result-label">
      <span aria-hidden={open}>{closed}</span>
      <span aria-hidden={!open}>{shown}</span>
    </span>
  )
}

function RecordCard({
  revealed,
  toggle,
  ...props
}: RecordProps & {
  revealed: boolean
  toggle: () => void
}) {
  const { r } = props
  const formName =
    methodName(r.method) +
    (r.method === 'iqcode' && r.entry === 'onsite' && r.responses
      ? ' · ' + r.responses.length + ' вопросов'
      : '')
  return (
    <RecordFrame formName={formName} date={r.date} revealed={revealed} toggle={toggle}>
      <RecordBody {...props} formName={formName} />
    </RecordFrame>
  )
}
function RecordFrame({
  formName,
  date,
  revealed,
  toggle,
  children,
}: {
  formName: string
  date?: string
  revealed: boolean
  toggle: () => void
  children: ReactNode
}) {
  const bodyId = useId()
  const Icon = revealed ? Eye : EyeOff
  const command = revealed ? 'Скрыть результат' : 'Показать результат'
  return (
    <article className="record flow tight" aria-labelledby={bodyId + '-name'}>
      <div className="record-identity">
        <div>
          <h3 id={bodyId + '-name'}>{formName}</h3>
          {date ? (
            <p className="row muted">
              <Calendar aria-hidden="true" />
              <time dateTime={date}>{displayDate(date)}</time>
            </p>
          ) : (
            <span className="sample-tag">Пример</span>
          )}
        </div>
        <button
          type="button"
          className="record-eye tool"
          onClick={toggle}
          aria-label={command + ' · ' + formName + ' · ' + (date ? displayDate(date) : 'Пример')}
          aria-expanded={revealed}
          aria-controls={bodyId}
          title={command}
        >
          <Icon aria-hidden="true" />
          <ResultLabel open={revealed} closed="Показать" shown="Скрыть" />
        </button>
      </div>
      <div id={bodyId} className="record-reveal" aria-hidden={!revealed}>
        {revealed && children}
      </div>
    </article>
  )
}

function PracticeResult() {
  const [shown, show] = useState(false)
  return (
    <section className="panel flow" data-tour="eye">
      <RecordFrame formName="Память в повседневной жизни" revealed={shown} toggle={() => show(!shown)}>
        <div className="flow tight">
          <p>
            В этом примере человек чаще забывает о встречах в загруженные дни. Ему может помочь
            напоминание в календаре.
          </p>
          <Disclosure label="Подробный разбор">
            <p>
              Можно записать время встречи и поставить напоминание на момент выхода из дома. Это пример
              пояснения, он не относится к вашим ответам.
            </p>
          </Disclosure>
        </div>
      </RecordFrame>
    </section>
  )
}
function RecordBody({ r, series, prepareReport, formName }: RecordProps & { formName: string }) {
  const { setData, advanced } = useApp()
  const method = methods.find((m) => m.id === r.method)
  const risk = r.entry === 'risk-survey'
  const review = analyze(r)
  const actions = (
    <div className="row between record-actions">
      {series && (
        <Link
          kind="textlink repeat-test"
          to={risk ? 'risk' : 'prepare'}
          arg={risk ? undefined : repeatArg(r)}
        >
          <RotateCcw aria-hidden="true" />
          <span>
            Пройти ещё раз<span className="sr-only"> · {formName}</span>
          </span>
        </Link>
      )}
      <DeleteAction
        onDelete={() =>
          setData((d) => ({
            ...d,
            results: d.results.filter((v) => v.id !== r.id),
          }))
        }
      />
    </div>
  )
  const responses = (
    <div className="record-data flow tight">
      <div className="raw-result">
        <h4>{risk ? 'Темы для обсуждения' : 'Исходный результат'}</h4>
        <p>{r.raw}</p>
        {r.variant && <p className="muted mt-2">{r.variant}</p>}
      </div>
      {r.pdf && advanced && (
        <a href={r.pdf} download={'result-' + r.date + '.pdf'} className="btn outline">
          <FileText />
          Скачать PDF
        </a>
      )}
      {series && series.length > 1 && (
        <ChangeSummary series={series}>
          <AnswerChanges current={r} previous={series[1]} />
        </ChangeSummary>
      )}
      {r.responses?.length ? (
        <div>
          <h4>Ответы на вопросы</h4>
          <AnswerSheet r={r} />
        </div>
      ) : null}
      <div className="flow tight result-sources">
        <h4>Источник результата</h4>
        <p>{source(r)}</p>
        {method && (
          <>
            <External url={method.url}>{method.action}</External>
            <External url={method.source}>Научная публикация</External>
          </>
        )}
        {r.entry === 'onsite' && (
          <>
            <External url="https://www.nhs.uk/symptoms/memory-loss-amnesia/">
              Национальная служба здравоохранения Великобритании о возможных причинах забывчивости
            </External>
            <External url="https://www.alzheimers.org.uk/get-support/living-with-dementia/coping-with-memory-loss">
              Alzheimer’s Society о поддержке в повседневных делах
            </External>
            <p>
              Примеры из повседневной жизни и советы подготовлены для обсуждения. Они не являются
              отдельными шкалами методики.
            </p>
            <p>
              Здесь использована русская экранная адаптация. Ориентиры исходной методики нельзя считать
              клиническими нормами для этой версии.
            </p>
          </>
        )}
        {r.method === 'risk-note' && (
          <External url="https://pubmed.ncbi.nlm.nih.gov/39096926/">
            Доклад комиссии The Lancet, 2024
          </External>
        )}
      </div>
    </div>
  )
  return (
    <div className="flow tight record-content">
      <ResultBrief r={r} review={review} />
      <Disclosure className="record-details" label="Подробный разбор">
        <div className="flow">
          <ResultDetails r={r} review={review} series={series} prepareReport={prepareReport} />
          <Explanation r={r} review={review} />
          <Disclosure label="Ответы, показатели и источники">{responses}</Disclosure>
          {actions}
        </div>
      </Disclosure>
    </div>
  )
}
type ReportControls = { prepareSage: (id: string) => void }
const reportLabel = (
  <span className="row">
    <FileText aria-hidden="true" />
    Отчёт для обсуждения
  </span>
)
function Report({ rows: entries, controls }: { rows: RecordEntry[]; controls: Ref<ReportControls> }) {
  const { data, training } = useApp()
  const [from, start] = useState(''),
    [to, end] = useState('')
  const [excluded, omit] = useState<string[]>([]),
    [hidden, hide] = useState<string[]>([])
  const [withGoals, include] = useState(true)
  const [withReview, setReview] = useState(false)
  const [withAnswers, answers] = useState(false)
  const section = useRef<HTMLElement>(null)
  // The explicit shortcut selects one SAGE form, never the whole history or diary.
  useImperativeHandle(controls, () => ({
    prepareSage(id) {
      start('')
      end('')
      omit(data.results.filter((r) => r.id !== id).map((r) => r.id))
      hide([...new Set(data.notes.map((n) => n.activity))])
      include(false)
      setReview(false)
      answers(true)
      const fold = section.current?.querySelector('details')
      if (fold) {
        fold.open = true
        fold.querySelector('summary')?.focus({ preventScroll: true })
        fold.scrollIntoView({ block: 'start' })
      }
    },
  }))
  const inRange = ({ date }: { date: string }) => (!from || date >= from) && (!to || date <= to)
  const available = entries.filter((r) => !isExample(r) && !sageIncomplete(r) && inRange(r))
  const rows = available.filter((r) => !excluded.includes(r.id))
  const within = data.notes.filter(inRange)
  const sections = [...new Set(within.map((n) => n.activity))]
  const notes = within.filter((n) => !hidden.includes(n.activity)).sort(byDate)
  const goals = withGoals ? data.goals : []
  const invalid = !!(from && to && from > to)
  const disabled = invalid || !(rows.length || notes.length || goals.length)
  const period = [from && 'с ' + displayDate(from), to && 'по ' + displayDate(to)]
    .filter(Boolean)
    .join(' ')
  const groups = categories.flatMap((title, i) => {
    const records = rows
      .filter((r) => category(r) === i)
      .map((r) => {
        const origin = r.entry === 'onsite' || r.entry === 'risk-survey' ? 'На сайте' : source(r)
        const meta = [origin, r.variant].filter(Boolean).join(' · ')
        const name = r.entry === 'risk-survey' ? '' : methodName(r.method)
        const raw =
          r.entry === 'onsite' && r.method === 'sage'
            ? r.raw.replace(' Ответы и рисунки доступны для просмотра.', '')
            : r.raw
        return { r, name, meta, raw, review: withReview ? interpret(r) : [] }
      })
    return records.length ? [{ title, records }] : []
  })
  const questions = [
    'Какие изменения в повседневных делах стоит отслеживать?',
    'Как выбрать подходящую методику с учётом языка и возраста?',
  ]
  const disclaimer = 'Тестирование не заменяет консультацию врача.'
  const reportDate = 'Отчёт от ' + displayDate(today())
  const totals = [
    rows.length && 'Результатов — ' + rows.length,
    notes.length && 'Записей дневника — ' + notes.length,
    goals.length && 'Тем плана — ' + goals.length,
  ]
    .filter(Boolean)
    .join(' · ')
  const toggle = (values: string[], v: string) =>
    values.includes(v) ? values.filter((x) => x !== v) : [...values, v]
  const periodFields = (
    <>
      {' '}
      <div className="twocol">
        <label className="field">
          Начало периода
          <input type="date" value={from} onChange={(e) => start(e.target.value)} />
        </label>
        <label className="field">
          Конец периода
          <input type="date" value={to} onChange={(e) => end(e.target.value)} />
        </label>
      </div>
      {invalid && <p role="alert">Укажите конец периода не раньше его начала.</p>}
    </>
  )
  if (training)
    return (
      <section className="panel flow tight" data-tour="report">
        <span className="sample-tag">Пример</span>
        <h2>{reportLabel}</h2>
        <Disclosure label="Выбрать период и состав отчёта">
          <div className="flow tight">
            {periodFields}
            <fieldset>
              <legend>Открытые результаты</legend>
              <label className="check">
                <input type="checkbox" />
                Пример проверки памяти
              </label>
            </fieldset>
            <fieldset>
              <legend>Разделы дневника</legend>
              <label className="check">
                <input type="checkbox" />
                Активность
              </label>
              <label className="check">
                <input type="checkbox" />
                Сон
              </label>
            </fieldset>
            <p>В обучении отчёт не создаётся.</p>
          </div>
        </Disclosure>
      </section>
    )
  const options = (
    <Disclosure className="export-options" label="Выбрать период и состав отчёта">
      <div className="flow">
        {periodFields}
        <fieldset className="flow tight">
          <legend>Результаты</legend>
          {!available.length ? (
            <p>Нет результатов за этот период.</p>
          ) : (
            <>
              <button
                className="textlink"
                onClick={() => omit(rows.length ? available.map((r) => r.id) : [])}
              >
                {rows.length ? 'Снять выбор результатов' : 'Выбрать все результаты'}
              </button>
              {available.map((r, i) => (
                <label className="check" key={r.id}>
                  <input
                    type="checkbox"
                    checked={!excluded.includes(r.id)}
                    onChange={() => omit(toggle(excluded, r.id))}
                  />
                  <span>
                    №{i + 1} · {displayDate(r.date)} · {methodName(r.method)} · {r.raw}
                  </span>
                </label>
              ))}
            </>
          )}
        </fieldset>
        {available.length > 0 && (
          <fieldset className="flow tight">
            <legend>Дополнительно к результатам</legend>
            <label className="check">
              <input
                type="checkbox"
                checked={withReview}
                onChange={(e) => setReview(e.target.checked)}
              />
              Подробный разбор и вопросы для обсуждения
            </label>
            {available.some((r) => r.responses?.length) && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={withAnswers}
                  onChange={(e) => answers(e.target.checked)}
                />
                Включить ответы и рисунки
              </label>
            )}
          </fieldset>
        )}
        <fieldset className="flow tight">
          <legend>Разделы дневника</legend>
          {sections.length ? (
            <button className="textlink" onClick={() => hide(notes.length ? sections : [])}>
              {notes.length ? 'Не включать дневник' : 'Выбрать весь дневник'}
            </button>
          ) : (
            <p>Нет записей за этот период.</p>
          )}
          {sections.map((s) => (
            <label key={s} className="check">
              <input
                type="checkbox"
                checked={!hidden.includes(s)}
                onChange={() => hide(toggle(hidden, s))}
              />
              {s} ({within.filter((n) => n.activity === s).length})
            </label>
          ))}
        </fieldset>
        {data.goals.length > 0 && (
          <label className="check">
            <input type="checkbox" checked={withGoals} onChange={() => include(!withGoals)} />
            Темы текущего плана независимо от периода
          </label>
        )}
        <button
          type="button"
          className="textlink"
          onClick={() => {
            start('')
            end('')
            omit([])
            hide([])
            include(true)
            setReview(false)
            answers(false)
          }}
        >
          Сбросить выбор
        </button>
      </div>
    </Disclosure>
  )
  const lines = [
    'Сохранность памяти',
    reportDate,
    ...(period ? ['Период ' + period] : []),
    disclaimer,
    ...groups.flatMap(({ title, records }) => [
      '',
      title,
      ...records.flatMap(({ r, name, meta, raw, review }) => [
        [displayDate(r.date), name, raw].filter(Boolean).join(' · '),
        meta,
        ...review.map(({ label, text }) => label + ' — ' + text),
        ...((withAnswers ? r.responses : undefined)?.map(
          (a, i) =>
            i +
            1 +
            '. ' +
            a.title +
            ' — ' +
            a.answer +
            (a.drawing ? ' (рисунок доступен в версии для печати)' : ''),
        ) ?? []),
      ]),
    ]),
    ...(goals.length ? ['', 'Темы плана', goals.join(', ')] : []),
    ...(notes.length ? ['', 'Дневник'] : []),
    ...notes.map((n) => displayDate(n.date) + ' · ' + n.activity + ' · ' + n.text),
    ...(withReview && rows.length ? ['', 'Вопросы для обсуждения', ...questions] : []),
  ].join('\n')
  const download = () => {
    const url = URL.createObjectURL(new Blob(['\uFEFF', lines], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'memory-' + today() + '.txt'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  return (
    <section className="report" ref={section}>
      <Disclosure className="report-fold" label={reportLabel}>
        <div className="flow tight">
          <p>
            {withAnswers && rows.some((r) => r.entry === 'onsite' && r.method === 'sage')
              ? 'Чтобы сохранить ответы и рисунки SAGE для врача, выберите «Печать или PDF». В текстовом файле рисунков нет.'
              : 'Для отчёта доступны только открытые карточки. Ниже можно выбрать записи, добавить разбор и ответы.'}
          </p>
          {options}
          <p role="status">{disabled ? 'Нет данных для экспорта. Измените выбор.' : totals}</p>
          <div className="row">
            <button className="btn primary" disabled={disabled} onClick={download}>
              <Download />
              Скачать отчёт TXT
            </button>
            <button className="btn outline" disabled={disabled} onClick={() => window.print()}>
              <Printer />
              Печать или PDF
            </button>
          </div>
        </div>
      </Disclosure>
      <div className="printable">
        <div className="report-heading">
          <div>
            <h1>Сохранность памяти</h1>
            <p className="report-disclaimer">{disclaimer}</p>
          </div>
          <p>
            {reportDate}
            {period && (
              <>
                <br />
                Период {period}
              </>
            )}
          </p>
        </div>
        {groups.map(({ title, records }) => (
          <section key={title}>
            <h2>{title}</h2>
            {records.map(({ r, name, meta, raw, review }) => (
              <article key={r.id}>
                <div className="report-line">
                  <time dateTime={r.date}>{displayDate(r.date)}</time>
                  <div>
                    <p>
                      {name && (
                        <>
                          <strong>{name}</strong> ·{' '}
                        </>
                      )}
                      {raw}
                    </p>
                    <p className="report-meta">{meta}</p>
                  </div>
                </div>
                {review.map(({ label, text }) => (
                  <p className="report-detail" key={label}>
                    <b>{label}</b> {text}
                  </p>
                ))}
                {withAnswers && r.responses && <AnswerSheet r={r} />}
              </article>
            ))}
          </section>
        ))}
        {goals.length > 0 && (
          <>
            <h2>Темы плана</h2>
            <p>{goals.join(', ')}</p>
          </>
        )}
        {notes.length > 0 && <h2>Дневник</h2>}
        {notes.map((n) => (
          <article className="report-line" key={n.id}>
            <time dateTime={n.date}>{displayDate(n.date)}</time>
            <p>
              <strong>{n.activity}</strong> · {n.text.replace(/\s*\n+\s*/g, ' · ')}
            </p>
          </article>
        ))}
        {withReview && rows.length > 0 && (
          <section>
            <h2>Вопросы для обсуждения</h2>
            {questions.map((question) => (
              <p key={question}>{question}</p>
            ))}
          </section>
        )}
      </div>
    </section>
  )
}
export function Results({ history = false }: { history?: boolean }) {
  const {
    training,
    tourTarget,
    guide,
    advanced,
    data: { results },
    arg,
  } = useApp()
  const all = results.filter((r) => !isExample(r)).sort(byDate)
  const report = useRef<ReportControls>(null)
  const current = !history ? all.find((r) => r.id === arg) : undefined
  const focus = !!current
  const latest = (
    <>Последние<span> результаты</span></>
  )
  const past = (
    <>История<span> прохождений</span></>
  )
  const tools = guide ? (
    <Link kind="btn outline result-history" to={history ? 'results' : 'history'}>
      {history ? 'Последние результаты' : 'Вся история'}
    </Link>
  ) : (
    <div className="result-tools">
      <nav
        className="result-switch"
        aria-label="Просмотр результатов"
        onClick={(event) => {
          // Touch browsers don't always focus a tapped link.
          if (event.target instanceof Element && !event.defaultPrevented)
            event.target.closest('a')?.focus({ preventScroll: true })
        }}
      >
        <Link current={!history && !focus} to="results">
          {latest}
        </Link>
        <Link current={history} to="history">
          {past}
        </Link>
        {!focus && (
          <span className="result-slider" aria-hidden="true">
            <span>{latest}</span>
            <span>{past}</span>
          </span>
        )}
      </nav>
      <div className="row">
        <Link kind="textlink" to="add" tourKey="import">
          <FilePlus2 aria-hidden="true" />
          Добавить результат
        </Link>
        {advanced && <Link kind="textlink" to="diary" />}
      </div>
    </div>
  )
  if (training)
    return (
      <>
        <PageTitle title={history ? 'История результатов' : 'Мои результаты'} />
        {tools}
        {!history && <PracticeResult />}
        {history && advanced && (
          <>
            <section data-tour="chart" className="panel flow tight">
              <span className="sample-tag">Пример</span>
              <h2>Динамика результатов</h2>
              <ExampleChart />
            </section>
            {tourTarget === 'report' && <Report rows={[]} controls={report} />}
          </>
        )}
      </>
    )
  return (
    <>
      {focus ? (
        <PageTitle title="Мои результаты" desc="Выбранная запись идёт первой." />
      ) : (
        <div className="page-title result-title">
          <h1>
            <ResultLabel open={history} closed="Мои результаты" shown="История результатов" />
          </h1>
          <p>
            <ResultLabel
              open={history}
              closed="Последний результат по каждой методике."
              shown="Здесь собраны все прохождения по датам."
            />
          </p>
        </div>
      )}
      {focus ? <Notice testing>Тестирование не заменяет консультацию врача.</Notice> : <Notice />}
      {!focus && tools}
      <ResultList key={history ? 'history' : 'latest'} history={history} all={all} current={current}>
        {focus && tools}
      </ResultList>
    </>
  )
}

function ResultList({
  history,
  all,
  current,
  children,
}: {
  history: boolean
  all: RecordEntry[]
  current?: RecordEntry
  children: ReactNode
}) {
  const { guide, advanced, reduceMotion, setData } = useApp()
  const report = useRef<ReportControls>(null)
  const [confirmClear, askClear] = useState(false)
  const focus = !!current
  const order = current && category(current) === 1 ? [1, 0] : [0, 1]
  // Keep the requested attempt first, then show the latest of each other form.
  const ordered = current ? [current, ...all.filter((r) => r.id !== current.id)] : all
  const seen = new Set<string>()
  const cards = history
    ? all
    : ordered.filter((r) => {
        const form = repeatArg(r)
        if (seen.has(form)) return false
        seen.add(form)
        return true
      })
  // This state lives only on the current page. Never store it with preferences.
  const [revealed, reveal] = useState<Set<string>>(() => new Set())
  useEffect(() => {
    const conceal = () => {
      window.speechSynthesis?.cancel()
      reveal(new Set())
    }
    window.addEventListener('pagehide', conceal)
    window.addEventListener('pageshow', conceal)
    return () => {
      window.removeEventListener('pagehide', conceal)
      window.removeEventListener('pageshow', conceal)
    }
  }, [])
  const visible = cards.filter((r) => revealed.has(r.id))
  const anyOpen = visible.length > 0
  const ToggleIcon = anyOpen ? Eye : EyeOff
  const list = useRef<HTMLDivElement>(null)
  const heights = useRef(new Map<HTMLElement, number>())
  function toggle(id?: string) {
    // Measure before updating. Private content is removed immediately on close.
    if (!reduceMotion) {
      list.current?.querySelectorAll<HTMLElement>('.record-reveal').forEach((el) => {
        heights.current.set(el, el.getBoundingClientRect().height)
      })
    }
    if (!id) {
      reveal(anyOpen ? new Set() : new Set(cards.map((r) => r.id)))
      return
    }
    const next = new Set(revealed)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    reveal(next)
  }
  useLayoutEffect(() => {
    const measured = heights.current
    for (const el of measured.keys()) el.getAnimations?.().forEach((a) => a.cancel())
    if (!reduceMotion) {
      const changes = Array.from(measured, ([el, from]) => ({
        el,
        from,
        to: el.getBoundingClientRect().height,
      }))
      for (const { el, from, to } of changes) {
        if (from === to || !el.isConnected) continue
        el.animate?.(
          [
            { height: from + 'px', overflow: 'clip' },
            { height: to + 'px', overflow: 'clip' },
          ],
          { duration: 220, easing: 'cubic-bezier(0.2, 0.65, 0.3, 1)' },
        )
      }
    }
    measured.clear()
  }, [revealed, reduceMotion])
  // On the overview the last attempt represents its form. In history each
  // individual attempt has a privacy control, including earlier ones.
  const visibleForms = new Set(visible.map(repeatArg))
  const comparable = history ? visible : all.filter((r) => visibleForms.has(repeatArg(r)))
  const repeats = repeatSeries(comparable)
  return (
    <>
      {cards.length > 0 && (
        <div className="result-privacy">
          <p role="status" aria-atomic="true" className="muted">
            <ResultLabel
              open={anyOpen}
              closed="Результаты скрыты"
              shown={`Открыто ${visible.length} из ${cards.length}`}
            />
          </p>
          <button
            type="button"
            className="btn primary toggle-results"
            onClick={() => toggle()}
            aria-controls="result-list"
          >
            <ToggleIcon aria-hidden="true" />
            <ResultLabel open={anyOpen} closed="Показать все результаты" shown="Скрыть все результаты" />
          </button>
        </div>
      )}
      {history && all.length > 0 && (
        <div className="row">
          {confirmClear ? (
            <div className="notice flow tight">
              <p>Удалить все результаты вместе с ответами и вложениями? План и дневник сохранятся.</p>
              <div className="row">
                <button
                  className="btn primary"
                  onClick={() => {
                    setData((d) => ({ ...d, results: [] }))
                    askClear(false)
                  }}
                >
                  Удалить все результаты
                </button>
                <button className="btn outline" onClick={() => askClear(false)}>
                  Отмена
                </button>
              </div>
            </div>
          ) : (
            <button className="textlink" onClick={() => askClear(true)}>
              Очистить историю результатов
            </button>
          )}
        </div>
      )}
      <div
        ref={list}
        id="result-list"
        className={focus ? 'flow current-results' : guide ? 'flow' : 'twocol items-start'}
      >
        {order.map((i) => {
          const title = categories[i]
          const group = cards.filter((r) => category(r) === i)
          return (
            <section key={title} className={i === 1 ? 'panel flow risk-results' : 'panel flow'}>
              <h2 className="article-heading">{title}</h2>
              {group.length ? (
                group.map((r) => (
                  <RecordCard
                    key={r.id}
                    r={r}
                    revealed={revealed.has(r.id)}
                    toggle={() => toggle(r.id)}
                    series={repeats.get(r.id)}
                    prepareReport={() => report.current?.prepareSage(r.id)}
                  />
                ))
              ) : (
                <>
                  <p>Здесь пока нет записей.</p>
                  <Link to={i ? 'risk' : 'memory'} kind="btn outline">
                    {i ? 'Узнать о факторах риска' : 'Перейти к проверке'}
                  </Link>
                </>
              )}
            </section>
          )
        })}
      </div>
      {advanced && (
        <Trends key={anyOpen ? 'charts' : 'private-charts'} records={comparable} history={history} />
      )}
      {children}
      {advanced &&
        (anyOpen || !all.length ? (
          <Report rows={visible} controls={report} />
        ) : (
          <Disclosure className="report-fold" label={reportLabel}>
            <p>Откройте нужные результаты выше, чтобы добавить их в отчёт.</p>
          </Disclosure>
        ))}
      <div className="panel flow tight">
        <h2>Что можно сделать дальше</h2>
        <p>
          Если изменения памяти беспокоят вас или мешают привычным делам, обсудите их со специалистом
          независимо от результата.
        </p>
        <div className="row">
          <Link to="tips" arg={current?.entry === 'risk-survey' ? current.id : ''} kind="btn primary" />
          <Link to="clinics" kind="btn outline" />
        </div>
      </div>
      <div className="panel flow tight">
        <Remember />
        <Link kind="textlink" to="privacy">
          Управление и удаление данных
        </Link>
      </div>
    </>
  )
}
export function Diary() {
  const {
    training,
    data: { notes },
    setData,
  } = useApp()
  const [date, changeDate] = useState(today),
    [text, write] = useState(''),
    [activity, select] = useState('Сон')
  function save(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    const note = { id: uid(), text: text.trim(), date, activity }
    setData((d) => ({ ...d, notes: [note, ...d.notes] }))
    write('')
  }
  if (training)
    return (
      <>
        <PageTitle title="Дневник когнитивного здоровья" />
        <article data-tour="diary-note" className="panel flow tight">
          <span className="sample-tag">Пример</span>
          <h3>Активность · Прогулка в парке</h3>
          <p>После прогулки стало легче сосредоточиться на чтении.</p>
          <Disclosure label="Как добавить наблюдение">
            <p>
              Выберите дату и тему, опишите самочувствие в поле «Заметка» и нажмите «Добавить запись».
              Действия из плана появляются здесь автоматически.
            </p>
          </Disclosure>
        </article>
      </>
    )
  return (
    <>
      <PageTitle
        title="Дневник когнитивного здоровья"
        desc="Записывайте наблюдения за привычками и самочувствием. Здесь же появятся записи из практических материалов библиотеки."
      />
      <form className="panel flow" onSubmit={save}>
        <div className="twocol">
          <DateField date={date} change={changeDate} />
          <label className="field">
            Тема
            <select value={activity} onChange={(e) => select(e.target.value)}>
              {['Сон', 'Активность', 'Настроение', 'Общение', 'Память и внимание', 'Другое'].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="field">
          Заметка
          <textarea
            placeholder="Например, вечером прочитала главу новой книги"
            required
            value={text}
            onChange={(e) => write(e.target.value)}
            maxLength={600}
          />
        </label>
        <Remember />
        <button className="btn primary" disabled={!text.trim()}>
          Добавить запись
        </button>
      </form>
      <div className="row">
        <BookOpen />
        <h2 role="status">Записи ({notes.length})</h2>
      </div>
      {notes
        .slice()
        .sort(byDate)
        .map((n) => (
          <article key={n.id} className="panel flow tight">
            <h3>
              {displayDate(n.date)} · {n.activity}
            </h3>
            {n.step ? (
              <StepRow step={n.step} />
            ) : (
              <>
                <p className="whitespace-pre-wrap">{n.text}</p>
                <AddStep
                  source={n}
                  topic={
                    (
                      {
                        Сон: 'Качество сна',
                        Активность: 'Физическая активность',
                        Настроение: 'Психологическое благополучие',
                        Общение: 'Социальная активность',
                        'Память и внимание': 'Когнитивная активность',
                      } as Record<string, string>
                    )[n.activity]
                  }
                />
                <DeleteAction
                  onDelete={() =>
                    setData((d) => ({ ...d, notes: d.notes.filter((v) => v.id !== n.id) }))
                  }
                />
              </>
            )}
          </article>
        ))}
      <Link kind="btn primary" to="library" arg="practice">
        Открыть практические материалы
      </Link>
      <Link kind="btn outline" to="history">
        История и экспорт отчёта
      </Link>
    </>
  )
}
