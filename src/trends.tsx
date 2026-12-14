import { Disclosure } from './disclosure'
import type { ReactNode } from 'react'
import { ChartColumn } from 'lucide-react'
import { questionnaire } from './questionnaires'
import { sageIncomplete } from './interpretation'
import { factors } from './riskData'
import { type RecordEntry, methodName, displayDate, today } from './state'

function choices(r: RecordEntry) {
  const a = r.responses
  const id = r.method
  if (
    r.entry !== 'onsite' ||
    !a ||
    id === 'sage' ||
    id === 'demo' ||
    id === 'example' ||
    id === 'risk-note' ||
    id === 'cogdrisk' ||
    id === 'xpresso'
  )
    return
  const q = questionnaire(id, a.length === 16)
  if (a.length !== q.prompts.length || !q.prompts.every((p, i) => p === a[i]?.title)) return
  const v = a.map((x) => q.choices.indexOf(x.answer))
  if (v.some((n) => n < 0)) return
  return v
}

export function repeatable(r: RecordEntry) {
  const answers = r.responses
  if (!r.variant || !answers?.length) return false
  if (r.entry === 'risk-survey' && r.method === 'risk-note')
    return (
      answers.length === factors.length &&
      factors.every(
        ({ question }, i) =>
          answers[i]?.title === question && ['Да', 'Нет', 'Пропущено'].includes(answers[i].answer),
      )
    )
  if (r.entry !== 'onsite') return false
  return r.method === 'sage' ? !sageIncomplete(r) : !!choices(r)
}

export function repeatArg(r: RecordEntry) {
  return r.method === 'iqcode' && r.responses?.length === 26 ? 'iqcode-26' : r.method
}

// Keep the order of same-day attempts. Only the newest card of each form gets controls.
export function repeatSeries(records: RecordEntry[]) {
  const groups = new Map<string, RecordEntry[]>()
  for (const r of records) {
    if (!repeatable(r)) continue
    const key = JSON.stringify([
      repeatArg(r),
      r.variant!.toLowerCase(),
      r.responses!.map((a) => a.title),
    ])
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(r)
  }
  return new Map([...groups.values()].map((group) => [group[0].id, group]))
}

type Metric = { label: string; value: number; max?: number }
export function metric(r: RecordEntry): Metric | undefined {
  if (!r.variant || !['ukr7', 'ad8', 'iqcode', 'cfq2', 'sage'].includes(r.method)) return
  if (!r.entry) {
    if (r.method === 'iqcode' && !r.variant.includes(' · ')) return
    if (/^\d{1,6}([.,]\d{1,3})?$/.test(r.raw))
      return { label: 'Внесено вручную', value: Number(r.raw.replace(',', '.')) }
    return
  }
  const id = r.method
  const v = choices(r)
  if (!v) return
  if (id === 'iqcode')
    return {
      label: 'Среднее по форме из ' + v.length + ' вопросов',
      value: v.reduce((s, n) => s + n + 1, 0) / v.length,
      max: 5,
    }
  if (id === 'cfq2')
    return {
      label: 'Ситуации с ответом «Часто» или «Очень часто» из 13',
      value: v.filter((n) => n <= 1).length,
      max: 13,
    }
  if (id === 'ad8' && v.includes(2)) return
  return {
    label: id === 'ad8' ? 'Отмеченные изменения из 8' : 'Ответы «Да» из 7',
    value: v.filter((n) => n === 0).length,
    max: v.length,
  }
}
type Point = { id: string; date: string; value: number }
const formatValue = (value: number) => value.toLocaleString('ru-RU', { maximumFractionDigits: 2 })

function dated(points: Point[]) {
  const totals = new Map<string, number>()
  const seen = new Map<string, number>()
  for (const p of points) totals.set(p.date, (totals.get(p.date) ?? 0) + 1)
  return points.map((p) => {
    const index = (seen.get(p.date) ?? 0) + 1
    seen.set(p.date, index)
    const date = displayDate(p.date) + (totals.get(p.date)! > 1 ? ' · №' + index : '')
    return { ...p, date }
  })
}

// Include comparable observations only, in the same order as the full chart.
export function comparison(series: RecordEntry[]) {
  const indicator = metric(series[0])
  if (!indicator) return
  const points = series
    .slice()
    .reverse()
    .flatMap((r) => {
      const m = metric(r)
      return m ? [{ id: r.id, date: r.date, value: m.value }] : []
    })
  if (points.length < 2) return
  const before = formatValue(points[points.length - 2].value)
  return { indicator, points, before, now: formatValue(indicator.value) }
}

export function ChangeSummary({ series, children }: { series: RecordEntry[]; children: ReactNode }) {
  const current = series[0]
  const data = comparison(series)
  if (!data)
    return (
      <div className="flow tight">
        <h4>Сравнение ответов</h4>
        {children}
      </div>
    )
  const { indicator, points } = data
  return (
    <div className="flow tight">
      <h4>Динамика результатов</h4>
      <p>{indicator.label}</p>
      <ol className="flow tight">
        {dated(points).map((p) => (
          <li className="row between" key={p.id}>
            <span>{p.date}</span>
            <b>{formatValue(p.value)}</b>
          </li>
        ))}
      </ol>
      {points.length < series.length && (
        <p>Пропущены прохождения с ответом «Не знаю или не могу оценить».</p>
      )}
      <p className="muted">
        Сравнивайте ответы об одном человеке в похожих условиях.{' '}
        {(current.method === 'ad8' || current.method === 'iqcode') &&
          'Важно, чтобы отвечал один и тот же наблюдатель. '}
        Разница в ответах сама по себе не говорит об изменении здоровья.
      </p>
    </div>
  )
}
function Bars({ points, max }: { points: Point[]; max: number }) {
  return (
    <ol className="trend-list">
      {dated(points).map((p) => (
        <li className="bar-row" key={p.id}>
          <span>{p.date}</span>
          <div className="track" aria-hidden="true">
            <div style={{ width: (100 * p.value) / max + '%' }} />
          </div>
          <b>{formatValue(p.value)}</b>
        </li>
      ))}
    </ol>
  )
}
export function ExampleChart() {
  return (
    <figure className="flow tight sand panel example-chart">
      <figcaption>
        <h3>Демонстрационный график</h3>Вымышленные данные. В историю и отчёт не включаются.
      </figcaption>
      <Bars
        max={10}
        points={[7, 6, 8].map((value, i) => {
          const d = new Date()
          d.setDate(d.getDate() - 14 * (2 - i))
          return { id: String(i), date: today(d), value }
        })}
      />
    </figure>
  )
}
export function Trends({ records, history }: { records: RecordEntry[]; history: boolean }) {
  const groups = new Map<string, { name: string; details: string; metric: Metric; points: Point[] }>()
  for (const r of records.slice().reverse()) {
    const m = metric(r)
    if (!m) continue
    const key = JSON.stringify([r.method, r.variant?.toLowerCase(), r.entry, m.label])
    if (!groups.has(key))
      groups.set(key, { name: methodName(r.method), details: r.variant!, metric: m, points: [] })
    groups.get(key)!.points.push({ date: r.date, id: r.id, value: m.value })
  }
  const rows = [...groups].filter(([, v]) => v.points.length >= 2)
  return (
    <Disclosure
      className="trends"
      label={
        <span className="row">
          <ChartColumn aria-hidden="true" />
          Динамика результатов
        </span>
      }
    >
      <div className="flow">
        {!rows.length && (
          <p>
            Для графика нужны два сопоставимых прохождения одной методики.
            {history
              ? ' Откройте обе записи в истории.'
              : ' Если вы проходили методику повторно, откройте её результат выше.'}
          </p>
        )}
        {rows.map(([k, g]) => (
          <figure className="flow tight" key={k}>
            <figcaption>
              <h3>{g.name}</h3>
              <p>{g.metric.label}</p>
              <p className="muted">{g.details}</p>
            </figcaption>
            <Bars points={g.points} max={g.metric.max ?? Math.max(1, ...g.points.map((p) => p.value))} />
          </figure>
        ))}
      </div>
    </Disclosure>
  )
}
