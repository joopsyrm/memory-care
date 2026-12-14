import { Progress } from './ui'
import { createStep, usePlan, PlanPrivacy, StepRow } from './plan'
import { topics } from './topics'
import { useState, type FormEvent } from 'react'
import { Check, Trash2 } from 'lucide-react'
import { useApp, displayDate, today, uid } from './state'
import { Link } from './ui'
import { Remember } from './support'
import type { Exercise } from './catalog'
export { exercises } from './practices'

export function Workbook({ item }: { item: Exercise }) {
  const { data, setData, advanced } = useApp()
  const [date, setDate] = useState(today)
  const planning = ['movement-plan', 'leisure', 'habits'].includes(item.id)
  const { save: saveStep } = usePlan()
  const [time, at] = useState('')
  const [minutes, duration] = useState('')
  const [topic, selectTopic] = useState(topics[item.id === 'leisure' ? 9 : 0][0])
  const [answers, write] = useState<string[]>([])
  const [tags, check] = useState<string[]>([])
  const [choice, choose] = useState('')
  const [stage, step] = useState(0)
  const [notice, announce] = useState('')
  const [confirm, ask] = useState('')
  const rows = data.notes
    .filter((n) => n.activity === item.title)
    .sort((a, b) => b.date.localeCompare(a.date))
  const lines = [
    ...(item.select && choice ? [item.select + ' ' + choice] : []),
    ...tags.map((t) => '✓ ' + t),
    ...item.fields.flatMap((f, i) => (answers[i]?.trim() ? [f + ' ' + answers[i].trim()] : [])),
  ]
  const action = [...tags, ...answers.slice(0, 2)]
    .map((v) => v?.trim())
    .filter(Boolean)
    .join(' · ')
  const final = stage === item.instructions.length - 1
  function save(e: FormEvent) {
    e.preventDefault()
    if (!lines.length || !final) return
    const note = { id: uid(), date, activity: item.title, text: lines.join('\n') }
    if (planning) {
      if (!action) return
      saveStep(
        { ...createStep(topic, action), date, time, minutes, fallback: answers[2]?.trim() },
        item.title,
      )
    } else setData((d) => ({ ...d, notes: [note, ...d.notes] }))
    write([])
    choose('')
    check([])
    announce(
      planning
        ? 'Шаг добавлен в мой план на ' + displayDate(date) + '.'
        : 'Запись добавлена. Она доступна ниже в этом материале.' +
            (advanced ? ' Вы также увидите её в дневнике.' : ''),
    )
  }
  return (
    <div className="flow tight workbook">
      {item.instructions.length > 1 && (
        <div className="flow tight">
          <b>
            Шаг {stage + 1} из {item.instructions.length}
          </b>
          <Progress label="Ход упражнения" value={stage + 1} max={item.instructions.length} />
        </div>
      )}
      <p aria-live="polite">{item.instructions[stage]}</p>
      {item.instructions.length > 1 && (
        <div className="row">
          {stage > 0 && (
            <button className="btn outline" onClick={() => step(stage - 1)}>
              Назад
            </button>
          )}
          <button
            className={'btn ' + (final ? 'outline' : 'primary')}
            onClick={() => step(final ? 0 : stage + 1)}
          >
            {final ? 'Повторить упражнение' : 'Следующий шаг'}
          </button>
        </div>
      )}
      {final && (
        <form className="flow" onSubmit={save} onChange={() => announce('')}>
          <label className="field">
            {planning ? 'Дата выполнения' : 'Дата записи'}
            <input
              required
              type="date"
              min="1900-01-01"
              max={planning ? undefined : today()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          {planning && (
            <>
              {item.id === 'habits' && (
                <label className="field">
                  Тема плана
                  <select value={topic} onChange={(e) => selectTopic(e.target.value)}>
                    {topics.map(([title]) => (
                      <option key={title}>{title}</option>
                    ))}
                  </select>
                </label>
              )}
              <div className="twocol">
                <label className="field">
                  Время
                  <input type="time" value={time} onChange={(e) => at(e.target.value)} />
                </label>
                <label className="field">
                  Минут
                  <input
                    type="number"
                    min="1"
                    max="1440"
                    placeholder="20"
                    value={minutes}
                    onChange={(e) => duration(e.target.value)}
                  />
                </label>
              </div>
            </>
          )}
          {item.items && (
            <fieldset className="flow tight">
              <legend className="mb-3 font-semibold">Мой выбор</legend>
              {item.items.map((t) => (
                <label key={t} className="check">
                  <input
                    type="checkbox"
                    checked={tags.includes(t)}
                    onChange={(e) =>
                      check(e.target.checked ? [...tags, t] : tags.filter((x) => x !== t))
                    }
                  />
                  {t}
                </label>
              ))}
            </fieldset>
          )}
          {item.select && (
            <label className="field">
              {item.select}
              <select value={choice} onChange={(e) => choose(e.target.value)}>
                <option value="">Выберите вариант</option>
                {item.options?.map((opt) => (
                  <option key={opt}>{opt}</option>
                ))}
              </select>
            </label>
          )}
          {item.fields.map((field, i) => (
            <label className="field" key={field}>
              {field}
              <textarea
                rows={2}
                maxLength={300}
                value={answers[i] ?? ''}
                onChange={(e) => {
                  const a = answers.slice()
                  a[i] = e.target.value
                  write(a)
                }}
              />
            </label>
          ))}
          {planning ? <PlanPrivacy /> : <Remember />}
          <button className="btn primary" disabled={planning ? !action : !lines.length}>
            <Check />
            {planning ? 'Добавить в мой план' : 'Добавить запись'}
          </button>
        </form>
      )}
      <p role="status">{notice}</p>
      {planning && rows.length > 0 && (
        <Link to="tips" arg="plan" kind="textlink">
          Открыть мой план
        </Link>
      )}
      {rows.length > 0 && (
        <>
          <h3>Мои записи</h3>
          {rows.map((n) => (
            <div key={n.id} className="panel flow tight">
              <strong>{displayDate(n.date)}</strong>
              {n.step ? (
                <>
                  <p className="whitespace-pre-wrap">{n.text}</p>
                  <Link to="tips" arg="plan" kind="textlink">
                    Изменить шаг в плане
                  </Link>
                </>
              ) : (
                <>
                  <p className="whitespace-pre-wrap">{n.text}</p>
                  {confirm === n.id ? (
                    <div className="row">
                      <button
                        className="btn primary"
                        onClick={() => {
                          setData((d) => ({ ...d, notes: d.notes.filter((v) => v.id !== n.id) }))
                          ask('')
                          announce('Запись удалена.')
                        }}
                      >
                        Да, удалить
                      </button>
                      <button className="btn outline" onClick={() => ask('')}>
                        Отмена
                      </button>
                    </div>
                  ) : (
                    <button className="textlink" onClick={() => ask(n.id)}>
                      <Trash2 className="inline mr-2" />
                      Удалить
                    </button>
                  )}
                </>
              )}
            </div>
          ))}
          {advanced && (
            <Link to="diary" kind="textlink">
              Все записи дневника
            </Link>
          )}
        </>
      )}
    </div>
  )
}
