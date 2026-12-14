import { Progress } from './ui'
import { Disclosure } from './disclosure'
import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { factors } from './riskData'
import { Citation } from './education'
import { useApp, useExitGuard, uid, today, go } from './state'
import { Link, Speak } from './ui'

type Choice = 'Да' | 'Нет' | 'Пропущено'
export function RiskList() {
  const { add, guide, prefs } = useApp()
  const [step, move] = useState(0)
  const [answers, select] = useState<Choice[]>([])
  const finish = useExitGuard(step > 0 || answers.some(Boolean))
  const title = useRef<HTMLHeadingElement>(null)
  const current = factors[step]
  const last = step === factors.length - 1
  const progress = 'Вопрос ' + (step + 1) + ' из ' + factors.length
  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [step])
  function answer(choice: Choice) {
    const next = answers.slice()
    next[step] = choice
    select(next)
  }
  function advance() {
    if (!answers[step]) return
    if (!last) {
      move(step + 1)
      return
    }
    const chosen = factors.filter((_, i) => answers[i] === 'Да')
    const skipped = answers.filter((v) => v === 'Пропущено').length
    const raw =
      (chosen.length ? chosen.map((item) => item.name).join(', ') + '.' : 'Нет отмеченных тем.') +
      (skipped ? ' Пропущено вопросов — ' + skipped + '.' : '')
    const id = uid()
    add({
      id,
      method: 'risk-note',
      entry: 'risk-survey',
      date: today(),
      raw,
      variant: 'Опрос о факторах риска · 14 вопросов',
      responses: factors.map(({ question }, i) => ({ title: question, answer: answers[i] })),
    })
    finish()
    go('results', id)
  }
  return (
    <div className="narrow flow test-run risk-run">
      <div className="section-head">
        <strong>Факторы риска деменции</strong>
        <Link to="home" kind="btn outline">
          <X />
          Выйти
        </Link>
      </div>
      <div>
        <p aria-live="polite">{progress}</p>
        <Progress label="Ход опроса" value={step + 1} max={factors.length} />
      </div>
      <section key={step} className="panel flow">
        <h1 className="step-title" id="risk-title" tabIndex={-1} ref={title}>
          {current.question}
        </h1>
        {guide && (
          <Speak
            text={
              progress +
              '. ' +
              current.question +
              ' Выберите Да или Нет, затем нажмите ' +
              (last ? 'Завершить.' : 'Далее.')
            }
          />
        )}
        <Disclosure label="Уточнение к вопросу">
          <p>{current.note}</p>
        </Disclosure>
        <fieldset className="choice-list" aria-labelledby="risk-title">
          {(['Да', 'Нет'] as const).map((choice) => (
            <label className="choice" key={choice}>
              <input
                type="radio"
                name="risk"
                checked={answers[step] === choice}
                onChange={() => answer(choice)}
              />
              {choice}
            </label>
          ))}
        </fieldset>
        <button
          type="button"
          className="textlink"
          onClick={() => {
            if (answers[step] === 'Пропущено') {
              const copy = answers.slice()
              delete copy[step]
              select(copy)
            } else answer('Пропущено')
          }}
          aria-pressed={answers[step] === 'Пропущено'}
        >
          {answers[step] === 'Пропущено' ? 'Вопрос пропущен · Отменить' : 'Пропустить, если не знаете'}
        </button>
        {last && (
          <p className="muted">
            {prefs.remember
              ? 'После завершения ответы сохранятся в этом браузере.'
              : 'Ответы будут доступны до перезагрузки страницы.'}
          </p>
        )}
        <div className="row between">
          {step > 0 ? (
            <button className="btn outline" onClick={() => move(step - 1)}>
              Назад
            </button>
          ) : (
            <Link kind="btn outline" to="home">
              Назад
            </Link>
          )}
          <button
            className="btn primary"
            disabled={!answers[step] || (last && answers.every((v) => v === 'Пропущено'))}
            onClick={advance}
          >
            {last ? 'Завершить' : 'Далее'}
          </button>
        </div>
        {last && answers[step] && answers.every((v) => v === 'Пропущено') && (
          <p role="status">
            Чтобы получить рекомендации, ответьте хотя бы на один вопрос или выберите «Выйти».
          </p>
        )}
      </section>
      <p className="muted">
        Опрос помогает выбрать темы для профилактики. Он не рассчитывает вероятность заболевания.
      </p>
      <Citation id="lancet" />
    </div>
  )
}
