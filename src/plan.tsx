import { useState, type FormEvent } from 'react'
import { CalendarDays, Plus, ChevronLeft, ChevronRight } from 'lucide-react'
import { useApp, type PlanStep, type Note, displayDate, today, uid } from './state'
import { topics } from './topics'
import { Link, Modal } from './ui'
import { Disclosure } from './disclosure'

function offset(date: string, days: number) {
  const d = new Date(date + 'T12:00:00')
  d.setDate(d.getDate() + days)
  return today(d)
}
function describe(s: PlanStep, home = false) {
  const preset = home && topics.some(([title, , , action]) => title === s.topic && action === s.action)
  const action = preset ? s.action.replace(/\.$/, '') : s.action
  return [action, s.time, s.minutes ? s.minutes + ' мин' : ''].filter(Boolean).join(' · ')
}
export function stepNote(step: PlanStep, activity = 'Личный план'): Note {
  return {
    id: step.id,
    activity,
    date: step.date,
    step,
    text: [
      step.topic,
      describe(step),
      step.done ? 'Выполнено' : 'Запланировано',
      step.why && 'Зачем мне это — ' + step.why,
      step.fallback && 'Запасной вариант — ' + step.fallback,
      step.reason && 'Что помешало — ' + step.reason,
    ]
      .filter(Boolean)
      .join('\n'),
  }
}
export function createStep(topic: string, action: string): PlanStep {
  return { id: uid(), topic, action, date: today(), time: '', minutes: '', done: false }
}
export function usePlan() {
  const { data, setData } = useApp()
  const steps = data.notes
    .flatMap((n) => (n.step ? [n.step] : []))
    .filter((s) => data.goals.includes(s.topic))
    .sort((a, b) => (a.date + (a.time || '24:00')).localeCompare(b.date + (b.time || '24:00')))
  function save(step: PlanStep, activity?: string) {
    setData((d) => {
      const old = d.notes.find((v) => v.id === step.id)
      const note = stepNote(step, activity ?? old?.activity)
      const next = [note, ...d.notes.filter((n) => n.id !== step.id)]
      let goals = d.goals
      if (
        old?.step &&
        old.step.topic !== step.topic &&
        !next.some((n) => n.step?.topic === old.step?.topic)
      )
        goals = goals.filter((t) => t !== old.step?.topic)
      const reminders = next.filter(
        (n) => !(n.step?.suggested && n.step?.topic === step.topic && !n.step.done && n.id !== step.id),
      )
      return {
        ...d,
        goals: goals.includes(step.topic) ? goals : [...goals, step.topic],
        notes: reminders,
      }
    })
  }
  return { steps, save }
}
export function PlanPrivacy() {
  const { prefs, change } = useApp()
  const [offered] = useState(!prefs.remember)
  return offered ? (
    <div role="status" className="notice flow tight">
      <p>
        {prefs.remember
          ? 'Сохранение включено. Записи доступны всем, кто пользуется этим профилем браузера.'
          : 'Без локального сохранения план исчезнет после обновления или закрытия страницы.'}
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={prefs.remember}
          onChange={(e) => change({ remember: e.target.checked })}
        />
        Сохранять план, результаты и дневник в этом браузере
      </label>
    </div>
  ) : null
}
type EditorProps = {
  initial: PlanStep
  close: () => void
  kind: 'add' | 'move' | 'edit'
  practice?: boolean
  save: (step: PlanStep) => void
}
function Editor({ initial, close, kind, save, practice }: EditorProps) {
  const [step, fill] = useState<PlanStep>(() =>
    kind === 'move'
      ? { ...initial, date: offset(initial.date < today() ? today() : initial.date, 1), done: false }
      : initial,
  )
  function update(p: Partial<PlanStep>) {
    fill({ ...step, ...p })
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!step.action.trim() || !step.date) return
    save({ ...step, action: step.action.trim(), suggested: false })
    close()
  }
  return (
    <Modal
      title={kind === 'move' ? 'Перенести шаг' : kind === 'edit' ? 'Изменить шаг' : 'Добавить шаг'}
      close={close}
    >
      <form className="flow" onSubmit={submit}>
        {practice && <p className="notice">Пример. Изменения действуют только в этом упражнении.</p>}
        {kind !== 'move' ? (
          <>
            <label className="field">
              Тема
              <select value={step.topic} onChange={(e) => update({ topic: e.target.value })}>
                {topics.map(([title]) => (
                  <option key={title}>{title}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Что именно я сделаю и где?
              <textarea
                rows={2}
                placeholder="Прогулка в парке"
                required
                maxLength={700}
                value={step.action}
                onChange={(e) => update({ action: e.target.value })}
              />
            </label>
          </>
        ) : (
          <p>{describe(step)}</p>
        )}
        <label className="field">
          Дата
          <input
            type="date"
            required
            min={kind === 'move' ? today() : undefined}
            value={step.date}
            onChange={(e) => update({ date: e.target.value })}
          />
        </label>
        <div className="twocol">
          <label className="field">
            Время
            <input type="time" value={step.time} onChange={(e) => update({ time: e.target.value })} />
          </label>
          <label className="field">
            Минут
            <input
              type="number"
              min="1"
              max="1440"
              placeholder="20"
              value={step.minutes}
              onChange={(e) => update({ minutes: e.target.value })}
            />
          </label>
        </div>
        {kind !== 'move' && (
          <Disclosure label="Сформулировать цель по SMART">
            <div className="flow tight">
              <p>
                Задайте конкретное действие, срок и признак выполнения. Проверьте, посильно ли это для
                вас.
              </p>
              <label className="field">
                Зачем мне это и как я пойму, что получилось?
                <textarea
                  rows={2}
                  maxLength={300}
                  value={step.why ?? ''}
                  onChange={(e) => update({ why: e.target.value })}
                />
              </label>
              <label className="field">
                Как упростить шаг, если будет трудно?
                <input
                  maxLength={300}
                  value={step.fallback ?? ''}
                  onChange={(e) => update({ fallback: e.target.value })}
                />
              </label>
            </div>
          </Disclosure>
        )}
        {kind !== 'add' && (
          <label className="field">
            Что помешало? (необязательно)
            <input
              value={step.reason ?? ''}
              maxLength={300}
              onChange={(e) => update({ reason: e.target.value })}
            />
          </label>
        )}
        {!practice && <PlanPrivacy />}
        <div className="row">
          <button className="btn primary" disabled={!step.action.trim()}>
            {kind === 'move' ? 'Подтвердить перенос' : 'Сохранить шаг'}
          </button>
          <button type="button" className="btn outline" onClick={close}>
            Отмена
          </button>
        </div>
      </form>
    </Modal>
  )
}
export function AddStep({ topic, source }: { topic?: string; source?: Note }) {
  const [editing, edit] = useState(false)
  const { save } = usePlan()
  const [saved, announce] = useState('')
  const initial = createStep(topic ?? topics[0][0], source?.text ?? '')
  if (source) {
    initial.date = source.date < today() ? today() : source.date
  }
  return (
    <>
      <button
        type="button"
        className="btn primary add-step"
        data-tour="add-step"
        onClick={() => edit(true)}
      >
        <Plus />
        {source ? 'Создать шаг из записи' : 'Добавить шаг'}
      </button>
      {saved && <p role="status">{saved}</p>}
      {editing && (
        <Editor
          initial={initial}
          kind="add"
          close={() => edit(false)}
          save={(s) => {
            save(s)
            announce('Шаг добавлен на ' + displayDate(s.date))
          }}
        />
      )}
    </>
  )
}
function PracticePlan() {
  const [step, update] = useState<PlanStep>(() => ({
    ...createStep('Физическая активность', 'Прогулка в парке'),
    time: '14:00',
    minutes: '20',
  }))
  return (
    <div data-tour="walk">
      <StepRow step={step} onPractice={update} />
    </div>
  )
}
export function StepRow({
  step,
  home = false,
  onPractice,
}: {
  step: PlanStep
  home?: boolean
  onPractice?: (step: PlanStep) => void
}) {
  const plan = usePlan()
  const save = onPractice ?? plan.save
  const { setData } = useApp()
  const [kind, edit] = useState<'move' | 'edit' | null>(null)
  const [confirm, ask] = useState(false)
  function remove() {
    setData((d) => {
      const notes = d.notes.filter((n) => n.id !== step.id)
      return {
        ...d,
        notes,
        goals: notes.some((n) => n.step?.topic === step.topic)
          ? d.goals
          : d.goals.filter((x) => x !== step.topic),
      }
    })
  }
  return (
    <div className="step-card flow tight">
      <div>
        {onPractice && <span className="sample-tag">Пример</span>}
        <strong>{step.topic}</strong>
        <p>
          {onPractice
            ? [step.action, step.time, step.minutes && step.minutes + ' минут']
                .filter(Boolean)
                .join(' · ')
            : describe(step, home)}
        </p>
        {onPractice && step.date !== today() && <p>Дата · {displayDate(step.date)}</p>}
      </div>
      {step.why && <p>Моя цель — {step.why}</p>}
      {step.fallback && <p>Запасной вариант — {step.fallback}</p>}
      {step.reason && <p>Что помешало — {step.reason}</p>}
      <div className="row">
        <label className="check">
          <input
            type="checkbox"
            checked={step.done}
            onChange={() => save({ ...step, done: !step.done, suggested: false })}
          />
          Выполнено
        </label>
        <button className="textlink" onClick={() => edit('move')}>
          Перенести
        </button>
        <button className="textlink" onClick={() => edit('edit')}>
          Изменить
        </button>
        {!onPractice && (
          <>
            <button
              className="textlink"
              onClick={() =>
                save({
                  ...step,
                  id: uid(),
                  date: offset(step.date, 1),
                  done: false,
                  reason: '',
                  suggested: false,
                })
              }
            >
              Повторить на следующий день
            </button>
            <button className="textlink" onClick={() => ask(true)}>
              Удалить шаг
            </button>
          </>
        )}
      </div>
      {kind && (
        <Editor
          practice={!!onPractice}
          initial={step}
          kind={kind}
          save={save}
          close={() => edit(null)}
        />
      )}
      {confirm && (
        <div className="row">
          Удалить шаг и связанную запись дневника?
          <button className="btn primary" onClick={remove}>
            Да, удалить
          </button>
          <button className="btn outline" onClick={() => ask(false)}>
            Отмена
          </button>
        </div>
      )}
    </div>
  )
}
function Week({ steps }: { steps: PlanStep[] }) {
  const { setData, data } = useApp()
  const [day, change] = useState(today)
  const monday = offset(day, -((new Date(day + 'T12:00:00').getDay() + 6) % 7))
  const week = Array.from({ length: 7 }, (_, i) => offset(monday, i))
  const rows = steps.filter((s) => week.includes(s.date))
  const ref = data.notes.find((n) => n.activity === 'Итоги недели' && n.date === monday)
  return (
    <Disclosure className="week" label="Календарь привычек и итоги недели">
      <div className="flow">
        <div className="row between">
          <button
            className="btn outline"
            aria-label="Предыдущая неделя"
            onClick={() => change(offset(day, -7))}
          >
            <ChevronLeft />
          </button>
          <strong>
            {displayDate(monday)} — {displayDate(week[6])}
          </strong>
          <button
            className="btn outline"
            aria-label="Следующая неделя"
            onClick={() => change(offset(day, 7))}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="week-grid">
          {week.map((date, i) => {
            const a = rows.filter((s) => s.date === date)
            return (
              <div key={date}>
                <b>
                  {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][i]} {date.slice(-2)}
                </b>
                <p>{a.length ? a.filter((s) => s.done).length + ' из ' + a.length : '—'}</p>
              </div>
            )
          })}
        </div>
        <p>
          Выполнено за неделю — {rows.filter((s) => s.done).length} из {rows.length}. Прочерк означает,
          что шагов не было.
        </p>
        <form
          key={monday + (ref?.id ?? '')}
          className="flow tight"
          onSubmit={(e) => {
            e.preventDefault()
            const text = String(new FormData(e.currentTarget).get('reflection')).trim()
            if (!text) return
            setData((d) => ({
              ...d,
              notes: [
                { id: uid(), date: monday, text, activity: 'Итоги недели' },
                ...d.notes.filter((n) => n.id !== ref?.id),
              ],
            }))
          }}
        >
          <label className="field">
            Что помогало, что мешало и какой шаг стоит изменить?
            <textarea name="reflection" maxLength={700} defaultValue={ref?.text} required />
          </label>
          <button className="btn outline">Сохранить итоги недели</button>
          {ref && <p role="status">Итоги сохранены в дневнике за неделю с {displayDate(monday)}.</p>}
        </form>
      </div>
    </Disclosure>
  )
}
export function Planner({ home = false, date: now = today() }: { home?: boolean; date?: string }) {
  const { steps } = usePlan()
  const { data, tourTarget } = useApp()
  const older = topics.filter(
    ([topic]) => data.goals.includes(topic) && !steps.some((s) => s.topic === topic),
  )
  const current = home ? steps.filter((s) => s.date === now) : steps
  const upcoming = steps.filter((s) => s.date > now)
  return (
    <section className="panel flow daily-plan">
      <div className="row between">
        <h2>{home ? 'Мой план на сегодня' : 'Мои шаги'}</h2>
        <AddStep />
      </div>
      {older.map(([topic, , , action]) => (
        <div key={topic}>
          <strong>{topic}</strong>
          <p>{home ? action.replace(/\.$/, '') : action}</p>
          <AddStep topic={topic} />
        </div>
      ))}
      {tourTarget === 'walk' ? (
        <PracticePlan />
      ) : (
        !current.length &&
        !older.length && (
          <p>
            {home && steps.length
              ? 'На сегодня шагов нет'
              : 'Выберите тему в рекомендациях или запланируйте своё действие' + (home ? '' : '.')}
          </p>
        )
      )}
      {current.map((s, i) => (
        <div key={s.id} className="flow tight">
          {!home && current[i - 1]?.date !== s.date && (
            <h3>{s.date === now ? 'Сегодня' : displayDate(s.date)}</h3>
          )}
          <StepRow step={s} home={home} />
        </div>
      ))}
      {home && upcoming.length > 0 && (
        <div>
          <div className="row">
            <CalendarDays />
            <strong>Ближайший шаг · {displayDate(upcoming[0].date)}</strong>
          </div>
          <p>{describe(upcoming[0], true)}</p>
        </div>
      )}
      {home ? (
        <Link kind="textlink" to="tips" arg={data.goals.length ? 'plan' : ''}>
          {data.goals.length ? 'Открыть мой план' : 'Выбрать рекомендации'}
        </Link>
      ) : (
        <Week steps={steps} />
      )}
    </section>
  )
}
