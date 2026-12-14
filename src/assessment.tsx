import { useEffect, useRef, useState } from 'react'
import { Check, Sailboat, Shell, Trees, X } from 'lucide-react'
import { methods } from './methods'
import { sageIncomplete } from './interpretation'
import { repeatArg, repeatable } from './trends'
import { MethodGuide } from './methodGuide'
import { useApp, go, uid, today, useExitGuard } from './state'
import { PageTitle, Notice, Link, External, Speak, Sources, Modal, Progress } from './ui'
import { RiskList } from './risk'
import { Remember } from './support'
import { t } from './i18n'
import { questionnaire, surveyResult } from './questionnaires'
import { SageTask, tasks, blank, completeTask, collectSage } from './sage'

type Instrument = (typeof methods)[number]
function Card({ method: m }: { method: Instrument }) {
  const { data } = useApp()
  const [showInfo, setShowInfo] = useState(false)
  const last = data.results.find((r) => r.method === m.id && repeatable(r))
  return (
    <>
      <article className="panel flow method-card" aria-labelledby={'method-' + m.id}>
        <div className="method-heading">
          <h2 id={'method-' + m.id}>{m.name}</h2>
          <span className="muted">{m.who}</span>
        </div>
        <p className="muted">{m.count}</p>
        <p className="muted method-purpose">
          {/* Optional word breaks for mobile browsers without Russian hyphenation. */}
          {m.purpose.replace('самостоятельности', 'само\u00adстоя\u00adтель\u00adности')}
        </p>
        <div className="method-actions">
          <Link kind="btn primary" to="prepare" arg={last ? repeatArg(last) : m.id}>
            {last ? 'Перепройти' : 'Пройти'}
            <span className="sr-only"> {m.name}</span>
          </Link>
          <button
            type="button"
            className="btn outline"
            data-tour={'info-' + m.id}
            aria-haspopup="dialog"
            aria-label={'Информация о методике ' + m.name}
            onClick={() => setShowInfo(true)}
          >
            Информация
          </button>
        </div>
      </article>
      {showInfo && <MethodInfo method={m} close={() => setShowInfo(false)} />}
    </>
  )
}
function MethodInfo({ method: m, close }: { method: Instrument; close: () => void }) {
  const { guide, training } = useApp()
  return (
    <Modal title={'О методике ' + m.name} close={close}>
      <div className="flow tight method-info">
        <p>{m.goal}</p>
        <dl className="flow tight">
          {[
            ['Разработчики', m.developer],
            ['Возраст', m.age],
            ['Язык', m.languages],
            ['Продолжительность', m.duration],
            ['Как отвечать', m.conditions],
            ['Особенности', m.limits],
          ].map(([label, desc]) => (
            <div key={label}>
              <dt className="font-semibold">{label}</dt>
              <dd>{desc}</dd>
            </div>
          ))}
        </dl>
        <Sources>
          <External url={m.source}>Научная публикация</External>
          <External url={m.url}>{m.action}</External>
        </Sources>
        {!guide && !training && (
          <Link kind="textlink" to="add" arg={m.id}>
            Внести результат
          </Link>
        )}
      </div>
    </Modal>
  )
}
const roles = ['Все методики', 'Для себя', 'Для близких']
export function Assessment({ risk = false }: { risk?: boolean }) {
  const { guide, arg } = useApp()
  const [role, setRole] = useState(arg === 'family' ? roles[2] : roles[0])
  if (risk) return <RiskList />
  const desc =
    'Все пять методик можно пройти здесь на русском языке. Выберите, кто будет отвечать на вопросы.'
  const shown = methods.filter((m) => role === roles[0] || m.who === role)
  return (
    <>
      <PageTitle title="Проверка памяти и мышления" desc={desc} />
      {guide && <Speak text={desc} />}
      <MethodGuide />
      <div className="row method-filter" role="group" aria-label="Кто будет отвечать">
        {roles.map((v) => (
          <button
            key={v}
            className="btn tab outline"
            aria-pressed={role === v}
            onClick={() => setRole(v)}
          >
            {role === v && <Check />}
            {v}
          </button>
        ))}
      </div>
      <div className={guide ? 'flow' : 'twocol'}>
        {shown.map((m) => (
          <Card key={m.id} method={m} />
        ))}
      </div>
      <section className="panel blue flow tight">
        <h2>Пример прохождения</h2>
        <p>
          Потренируйтесь на примере «Открытка с озера». Вы попробуете выбирать ответы и переходить между
          шагами без оценки памяти.
        </p>
        <Link to="prepare" arg="demo" kind="btn outline">
          Попробовать пример
        </Link>
      </section>
      <Notice />
      <div className="row">
        <Link kind="textlink" to="clinics">
          Куда обратиться в Санкт-Петербурге
        </Link>
        {!guide && (
          <Link kind="textlink" to="results">
            Мои результаты
          </Link>
        )}
      </div>
    </>
  )
}
export function Prepare() {
  const { arg } = useApp()
  if (arg === 'demo') return <Demo />
  const method = methods.find((m) => m.id === (arg === 'iqcode-26' ? 'iqcode' : arg))
  if (!method)
    return (
      <div className="flow">
        <PageTitle title="Выберите методику" desc="По этой ссылке нет доступной методики." />
        <Link kind="btn primary" to="memory" />
      </div>
    )
  return <TestRun key={arg} method={method} initialShort={arg !== 'iqcode-26'} />
}
function TestRun({ method: m, initialShort }: { method: Instrument; initialShort: boolean }) {
  const { guide, open, add } = useApp()
  const [step, advance] = useState(-1)
  const [agree, consent] = useState(false)
  const [unfinished, stop] = useState(false)
  const [short, chooseShort] = useState(initialShort)
  const [answers, select] = useState<number[]>([])
  const [fields, fill] = useState(() => tasks.map(() => blank()))
  const finish = useExitGuard(
    !unfinished &&
      (step >= 0 ||
        answers.length > 0 ||
        fields.some(
          (f) =>
            f.skip || f.words.some(Boolean) || f.path.length || f.drawing.length || f.segments.length,
        )),
  )
  const survey = m.id === 'sage' ? null : questionnaire(m.id, short)
  const total = survey ? survey.prompts.length : tasks.length
  const intro = step === -1
  const last = step === total - 1
  const ready = intro ? agree : survey ? answers[step] !== undefined : completeTask(step, fields[step])
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [step])
  function next() {
    if (!ready) return
    if (!last) {
      advance(step + 1)
      return
    }
    const result =
      m.id === 'sage' ? collectSage(fields) : surveyResult(m.id, questionnaire(m.id, short), answers)
    if (!result) return
    const id = uid()
    const variant =
      'Русская экранная адаптация · ' +
      (m.id === 'sage' ? 'форма 1' : m.id === 'iqcode' ? total + ' вопросов' : m.count)
    const record = { id, method: m.id, date: today(), entry: 'onsite' as const, variant, ...result }
    finish()
    if (sageIncomplete(record)) {
      stop(true)
      window.scrollTo(0, 0)
      return
    }
    add(record)
    go('results', id)
  }
  if (unfinished)
    return (
      <section className="narrow flow panel">
        <h1>SAGE · Прохождение не завершено</h1>
        <p role="status">
          В заданиях остались пропуски или незаполненные поля. Интерпретация не формируется. Результат не
          добавлен в историю.
        </p>
        <p>
          Если помешали ввод текста или рисование на экране, обсудите с врачом удобный формат
          прохождения.
        </p>
        <div className="row">
          <Link kind="btn primary" to="memory">
            Вернуться к методикам
          </Link>
          <Link kind="btn outline" to="help">
            Техническая помощь
          </Link>
        </div>
      </section>
    )
  const instructions =
    survey?.instruction ??
    'Выполняйте задания самостоятельно, без подсказок, календаря и часов. Рисовать можно мышью, пальцем или клавиатурой. После задания на запоминание вернуться к инструкции будет нельзя.'
  const canReturn = survey || step < 6
  return (
    <div className={'flow narrow test-run' + (survey && !intro ? ' survey-run' : '')}>
      <div className="section-head">
        <strong>
          {m.name} · {m.who.toLocaleLowerCase('ru')}
        </strong>
        <Link to="memory" kind="btn outline">
          <X />
          Выйти
        </Link>
      </div>
      {!intro && (
        <div>
          <p aria-live="polite">
            {survey ? 'Вопрос' : 'Задание'} {step + 1} из {total}
          </p>
          <Progress label="Ход прохождения" max={total} value={step + 1} />
        </div>
      )}
      <section className="panel flow" key={step}>
        {intro ? (
          <>
            <h1 ref={title} tabIndex={-1} className="step-title">
              Подготовка к {m.name}
            </h1>
            <p>{m.goal}</p>
            {m.id === 'iqcode' && (
              <fieldset>
                <legend className="font-semibold">Выберите форму IQCODE</legend>
                <div className="row mt-2">
                  {['Краткая, 16 вопросов', 'Полная, 26 вопросов'].map((v, i) => (
                    <label className="choice" key={v}>
                      <input
                        type="radio"
                        name="version"
                        checked={short === (i === 0)}
                        onChange={() => {
                          chooseShort(i === 0)
                          select([])
                        }}
                      />
                      {v}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <div className="flow tight">
              <h2 className="article-heading">
                {m.id === 'iqcode' ? total + ' вопросов' : m.count} · {m.duration}
              </h2>
              <p>{instructions}</p>
              {m.who === 'Для близких' && (
                <p>Заранее обсудите участие с близким и получите его согласие.</p>
              )}
              <p>Если вы выйдете до завершения, ответы не сохранятся.</p>
            </div>
            {guide && (
              <Speak
                text={m.goal + ' ' + instructions + ' ' + t.notice + ' Перед началом отметьте согласие.'}
              />
            )}
            <Notice testing>Русская экранная адаптация. {t.notice}</Notice>
            <Remember />
            <label className="check">
              <input type="checkbox" checked={agree} onChange={(e) => consent(e.target.checked)} />Я
              понимаю условия и добровольно соглашаюсь на участие.
            </label>
          </>
        ) : survey ? (
          <div className="flow">
            <p className="muted">{survey.lead}</p>
            <h1 className="step-title" ref={title} tabIndex={-1} id="question">
              {survey.prompts[step]}
            </h1>
            <fieldset aria-labelledby="question" className="choice-list">
              {survey.choices.map((option, i) => (
                <label className="choice" key={i}>
                  <input
                    name="answer"
                    type="radio"
                    checked={answers[step] === i}
                    onChange={() => {
                      const copy = answers.slice()
                      copy[step] = i
                      select(copy)
                    }}
                  />
                  {option}
                </label>
              ))}
            </fieldset>
            {guide && <Speak key={'audio-' + step} text={survey.instruction} />}
          </div>
        ) : (
          <>
            <h1 className="step-title" ref={title} tabIndex={-1}>
              {tasks[step]}
            </h1>
            <SageTask
              index={step}
              value={fields[step]}
              update={(v) => fill((all) => all.map((a, i) => (i === step ? v : a)))}
            />
            {step !== 5 && (
              <label className="check">
                <input
                  type="checkbox"
                  checked={fields[step].skip}
                  onChange={(e) => {
                    const skip = e.target.checked
                    fill((all) => all.map((a, i) => (i === step ? { ...a, skip } : a)))
                  }}
                />
                Пропустить это задание
              </label>
            )}
          </>
        )}
        <div className="row between">
          {intro ? (
            <Link to="memory" kind="btn outline">
              Назад
            </Link>
          ) : canReturn ? (
            <button className="btn outline" onClick={() => advance(step - 1)}>
              Назад
            </button>
          ) : (
            <span />
          )}
          <button className="btn primary" disabled={!ready} onClick={next}>
            {intro ? 'Начать' : last ? 'Завершить' : 'Далее'}
          </button>
        </div>
      </section>
      <button className="textlink" onClick={() => open('help')}>
        Техническая помощь
      </button>
    </div>
  )
}
const shapes = [Sailboat, Shell, Trees]
const names = ['Парусник', 'Ракушка', 'Сосны']
const questions = [
  [
    'Информированное согласие',
    'Ознакомьтесь с условиями. Вы можете выйти в любой момент. Если вы прервёте упражнение, запись о результате не появится.',
  ],
  [
    'Подготовка',
    'Устройтесь поудобнее. Проверьте, что текст и изображения хорошо видны. Нажмите «Далее», когда будете готовы.',
  ],
  [
    'Оформите открытку',
    'Посмотрите на рисунок и выберите для него рамку. Вы можете менять оформление, пока не найдёте то, которое вам нравится.',
  ],
  [
    'Выберите рисунок',
    'Какой рисунок был на открытке? Выберите любое изображение, чтобы увидеть, как работает форма.',
  ],
]
function Demo() {
  const { guide, open } = useApp()
  const [done, complete] = useState(false)
  const [frame, setFrame] = useState(0)
  const frames = ['Морская', 'Песочная', 'Лесная']
  const [step, set] = useState(0),
    [agree, consent] = useState(false),
    [choice, choose] = useState(-1)
  const total = questions.length
  const exit = 'memory' as const
  const finish = useExitGuard(step > 0 && !done)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (heading.current) {
      heading.current.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [step])
  const [title, instruction] = questions[step]
  const detail =
    step === 0
      ? 'Это заранее подготовленный пример для знакомства с интерфейсом. Врачебное заключение и баллы не формируются.'
      : step === 1
        ? 'Здесь нет таймера. Если кнопка не сработала, попробуйте ещё раз. Технические сбои и выбор картинки не оцениваются.'
        : ''
  function next() {
    if (step < total - 1) {
      set(step + 1)
      return
    }
    if (choice >= 0) {
      finish()
      complete(true)
      window.scrollTo(0, 0)
    }
  }
  if (done)
    return (
      <section className="panel flow narrow">
        <h1>Пример завершён</h1>
        <p>
          Рамка «{frames[frame]}», рисунок «{names[choice]}». На открытке изображён парусник.
        </p>
        <p>Этот пример не оценивает память и не попадает в историю или отчёт.</p>
        <Link to="memory" kind="btn primary">
          Вернуться к методикам
        </Link>
      </section>
    )
  return (
    <div className="flow narrow">
      <div className="section-head">
        <strong>Пример прохождения</strong>
        <Link to={exit} kind="btn outline">
          <X />
          Выйти
        </Link>
      </div>
      <div>
        <p aria-live="polite">
          Шаг {step + 1} из {total}
        </p>
        <Progress label="Ход подготовки" max={total} value={step + 1} />
      </div>
      <div className="panel flow">
        <h1 className="step-title" ref={heading} tabIndex={-1}>
          {title}
        </h1>
        <p>{instruction}</p>
        {detail && <p>{detail}</p>}
        {step === 0 && (
          <>
            <Notice />
            <label className="check">
              <input type="checkbox" checked={agree} onChange={(e) => consent(e.target.checked)} />Я
              понимаю ограничения и добровольно соглашаюсь продолжить.
            </label>
          </>
        )}
        {step === 2 && (
          <>
            <div className={'postcard frame-' + frame}>
              <Sailboat aria-label="Парусник" role="img" />
            </div>
            <div className="row" role="group" aria-label="Рамка открытки">
              {frames.map((f, i) => (
                <button
                  key={i}
                  aria-pressed={i === frame}
                  className="btn tab outline"
                  onClick={() => setFrame(i)}
                >
                  {i === frame && <Check />}
                  {f}
                </button>
              ))}
            </div>
          </>
        )}
        {step === 3 && (
          <div className="threecol choices">
            {shapes.map((Icon, i) => (
              <button
                key={i}
                aria-pressed={i === choice}
                onClick={() => choose(i)}
                className="btn tab outline flex-col"
              >
                <Icon />
                {names[i]}
              </button>
            ))}
          </div>
        )}

        {guide && (
          <Speak
            key={step}
            text={
              title +
              '. ' +
              instruction +
              ' ' +
              detail +
              (step === 0 ? ' ' + t.notice + ' Для продолжения отметьте согласие.' : '')
            }
          />
        )}
        <div className="row between">
          {step === 0 ? (
            <Link to={exit} kind="btn outline">
              Назад
            </Link>
          ) : (
            <button className="btn outline" onClick={() => set(step - 1)}>
              Назад
            </button>
          )}
          <button className="btn primary" disabled={!agree || (step === 3 && choice < 0)} onClick={next}>
            {step === 3 ? 'Завершить' : 'Далее'}
          </button>
        </div>
      </div>
      <button className="textlink" onClick={() => open('help')}>
        Техническая помощь
      </button>
    </div>
  )
}
