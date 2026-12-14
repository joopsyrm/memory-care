import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from './ui'
import { Disclosure } from './disclosure'
import { methods } from './methods'

function pickMethod(other: boolean, age: string, goal: string) {
  if (other) {
    if (age !== 'older') return
    return goal === 'years' ? 'iqcode' : 'ad8'
  }
  if (goal === 'change') return 'ukr7'
  if (goal === 'daily') return 'cfq2'
  if (goal === 'tasks' && age === 'older') return 'sage'
}

export function MethodGuide() {
  const [role, setRole] = useState('me')
  const [age, setAge] = useState('')
  const [goal, setGoal] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const result = useRef<HTMLElement>(null)
  const other = role === 'other'
  const missing = [!age && (other ? 'возраст близкого' : 'возраст'), !goal && 'цель проверки'].filter(
    Boolean,
  )
  const hint = missing.length ? 'Выберите ' + missing.join(' и ') + '.' : ''
  const risk = goal === 'risk'
  const choice = submitted ? pickMethod(other, age, goal) : undefined
  const m = methods.find((x) => x.id === choice)
  useEffect(() => {
    if (!submitted) return
    result.current?.focus({ preventScroll: true })
    result.current?.scrollIntoView({ block: 'nearest' })
  }, [submitted])
  return (
    <Disclosure className="navigator" label="Какой тест мне подходит?">
      <form
        className="flow tight"
        onChange={() => setSubmitted(false)}
        onSubmit={(event) => {
          event.preventDefault()
          if (!hint) setSubmitted(true)
        }}
      >
        <p>Подбор для взрослых. Возраст нужен только для выбора методики и не сохраняется.</p>
        <div className="twocol">
          <label className="field">
            Кто отвечает?
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value)
                setGoal('')
                setAge('')
              }}
            >
              <option value="me">Я о себе</option>
              <option value="other">Я о близком</option>
            </select>
          </label>
          <label className="field">
            {other ? 'Возраст близкого' : 'Ваш возраст'}
            <select required value={age} onChange={(e) => setAge(e.target.value)}>
              <option value="">Выберите возраст</option>
              <option value="young">18–39 лет</option>
              <option value="adult">40–59 лет</option>
              <option value="older">60 лет и старше</option>
            </select>
          </label>
        </div>
        <label className="field">
          Что хотите узнать?
          <select required value={goal} onChange={(e) => setGoal(e.target.value)}>
            <option value="">Выберите цель</option>
            {other ? (
              <>
                <option value="change">Недавние перемены</option>
                <option value="years">Изменения за 10 лет</option>
              </>
            ) : (
              <>
                <option value="change">Изменения за год</option>
                <option value="daily">Забывчивость в быту</option>
                <option value="tasks">Задания для врача</option>
                <option value="risk">Факторы риска</option>
              </>
            )}
          </select>
        </label>
        {!submitted ? (
          <div className="row">
            <button
              type="submit"
              className="btn primary"
              disabled={!!hint}
              aria-describedby="guide-hint"
            >
              Подобрать тест <ArrowRight aria-hidden="true" />
            </button>
            <span className="muted" role="status" id="guide-hint">
              {hint}
            </span>
          </div>
        ) : (
          <section
            className="panel blue flow tight"
            ref={result}
            tabIndex={-1}
            aria-labelledby="guide-choice"
          >
            <h2 id="guide-choice">
              {m
                ? 'Для вашей цели подойдёт ' + m.name
                : risk
                  ? 'Опрос о факторах риска'
                  : 'Как подготовиться к консультации'}
            </h2>
            {m || risk ? (
              <>
                <p>
                  {m
                    ? m.goal
                    : 'Опрос поможет выбрать, каким привычкам и факторам риска уделить внимание в личном плане.'}
                  {m?.id === 'sage' && ' Задания оценивает врач.'}
                  {m?.id === 'iqcode' &&
                    ' Сравните с тем, как близкий справлялся с делами 10 лет назад.'}
                  {other && ' Отвечайте с согласия близкого, если хорошо знаете его обычные дела.'}
                </p>
                <p className="muted">{m ? m.count : '14 вопросов'}</p>
                <Link to={m ? 'prepare' : 'risk'} arg={m?.id} kind="btn primary">
                  Начать <ArrowRight aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <p>
                  Для этой цели и возраста лучше подобрать методику вместе со специалистом. Можно начать
                  с описания конкретных наблюдений.
                </p>
                <Link to="library" arg="visit-plan" kind="btn primary">
                  Открыть памятку <ArrowRight aria-hidden="true" />
                </Link>
              </>
            )}
          </section>
        )}
      </form>
    </Disclosure>
  )
}
