import assert from 'node:assert/strict'
import { createServer } from 'vite'

// Use the same TypeScript loader as the app, without opening a network port.
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
})
try {
  const { analyze, explain, interpret } = await vite.ssrLoadModule('/src/interpretation.ts')
  const { questionnaire, surveyResult } = await vite.ssrLoadModule('/src/questionnaires.ts')
  const { factors } = await vite.ssrLoadModule('/src/riskData.ts')
  const run = (id, nums, short = true) => {
    const a = questionnaire(id, short)
    const answers = Array(a.prompts.length).fill(nums[0])
    nums.forEach((v, i) => (answers[i] = v))
    return explain({ method: id, entry: 'onsite', ...surveyResult(id, a, answers) }).join(' ')
  }

  assert.match(run('ukr7', [1]), /не заметили изменений/)
  assert.match(run('ukr7', [1, 0, 0]), /меньше трёх/)
  assert.match(run('ukr7', [1, 0, 0, 0]), /три и более/)
  assert.match(run('ad8', [2]), /недостаточно наблюдений/)
  assert.match(run('ad8', [1, 0, 0]), /дополнительной оценки/)
  assert.match(run('ad8', [1, 0]), /не достигает/)
  assert.match(run('ad8', [1, 0, 2]), /Наблюдений недостаточно/)
  assert.match(run('cfq2', [4]), /не замечаете сбоев/)
  assert.match(run('cfq2', [0]), /во всех описанных/)
  for (const s of [true, false]) {
    assert.match(run('iqcode', [2], s), /на прежнем уровне/)
    assert.match(run('iqcode', [2, 1, 3], s), /уравновесили/)
    assert.match(run('iqcode', [2, 3], s), /выше 3/)
    assert.match(run('iqcode', [2, 1], s), /ниже 3/)
    let match = (id) => {
      const a = questionnaire('iqcode', s)
      const values = Array(a.prompts.length).fill(2)
      values[a.prompts.indexOf(questionnaire('iqcode', false).prompts[id - 1])] = 4
      return run('iqcode', values, s)
    }
    assert.match(match(13), /знакомая техника/)
    assert.match(match(23), /оплате/)
    assert.match(match(10), /смене распорядка/)
    assert.match(run('iqcode', [4], s), s ? /3,31–3,38/ : /3,27–3,30/)
  }
  for (const [id, n, base] of [
    ['ukr7', 7, 2],
    ['ad8', 8, 3],
  ]) {
    let patterns = new Set()
    for (let i = 0; i < base ** n; i++) {
      const indexes = Array.from({ length: n }, (_, j) => Math.floor(i / base ** j) % base)
      const result = run(id, indexes)
      if (indexes.filter((x) => x === 0).length === 2) patterns.add(result)
      assert(!/NaN|undefined|ошибочн|неполная запись/i.test(result))
    }
    console.log(
      id,
      base ** n,
      'combinations checked,',
      patterns.size,
      'explanations for same total of two',
    )
    assert(patterns.size > 4)
  }
  for (let i = 0; i < 13; i++) {
    const vals = Array(13).fill(4)
    vals[i] = 0
    assert.match(run('cfq2', vals), /Одна ситуация/)
  }
  assert.match(explain({ method: 'ukr7', raw: '7' }).join(''), /вручную/)
  assert.equal(surveyResult('ad8', questionnaire('ad8', true), [1, 2]), undefined)
  assert.match(
    explain({ method: 'ad8', entry: 'onsite', responses: [{ title: 'a', answer: 'a' }] }).join(''),
    /Неполная/,
  )
  const sage = {
    method: 'sage',
    entry: 'onsite',
    responses: Array(12).fill({ answer: 'Пропущено', title: 'Пример' }),
  }
  assert.match(explain(sage).join(' '), /не завершено/)
  assert.equal(
    interpret({ ...sage, sageFocus: 'numbers', interference: 'interface', impact: 'help' }).length,
    1,
  )
  assert.doesNotMatch(explain({ ...sage, sageFocus: 'numbers' }).join(' '), /проверке сдачи/)
  assert.match(explain({ method: 'risk-note', raw: 'Слух' }).join(' '), /выбранные темы/)

  const risk = (answers) =>
    interpret({
      method: 'risk-note',
      entry: 'risk-survey',
      responses: factors.map(({ question }, i) => ({ title: question, answer: answers[i] ?? 'Нет' })),
    })
  assert.equal(factors.length, 14)
  assert.equal(risk([]).length, 2)
  assert.equal(risk(Array(14).fill('Да')).length, 16)
  assert.match(risk(['Пропущено'])[0].text, /остались без оценки/)
  for (let i = 0; i < 14; i++) {
    const a = []
    a[i] = 'Да'
    assert.equal(risk(a)[2].label, factors[i].name)
  }
  const partial = Array.from({ length: 12 }, () => ({ answer: 'Текст', title: 'Пример' }))
  partial[8].filledFields = 4
  assert.match(explain({ ...sage, responses: partial }).join(''), /не завершено/)

  const { answer, urgentMessage } = await vite.ssrLoadModule('/src/assistant.ts')
  assert.match(answer('Как удалить историю?'), /Очистить историю результатов/)
  assert.match(answer('Как добавить прогулку в мой план?'), /Добавить шаг/)
  assert.match(answer('Как открыть дневник?'), /в расширенном режиме/)
  for (const q of [
    'У мамы внезапно спуталось сознание, она не узнаёт меня',
    'Вдруг папа не понимает, где он',
    'Сейчас сознание спутано',
    'Не могу разбудить маму',
    'У папы внезапно онемела рука',
    'Резко нарушилась речь',
  ]) {
    assert.equal(answer(q), urgentMessage)
  }
  assert.match(urgentMessage, /112/)
  assert.notEqual(answer('Как сейчас проверить память?'), urgentMessage)
  assert.match(answer('Какие таблетки добавить в план?'), /не могу/)
  const { matches } = await vite.ssrLoadModule('/src/search.ts')
  assert(matches('физической активности', 'movement-plan', ''))
  assert(matches('бессонница', 'sleep-log', ''))
  const { priorityIndexes, topics } = await vite.ssrLoadModule('/src/topics.ts')
  assert.equal(priorityIndexes.length, factors.length)
  assert(priorityIndexes.every((v) => v.length && v.every((i) => topics[i])))
  assert.equal(topics[priorityIndexes[5][0]][0], 'Физическая активность')
  const { metric, repeatArg, repeatSeries } = await vite.ssrLoadModule('/src/trends.tsx')
  const attempts = []
  for (const [id, n, choice, expected] of [
    ['ukr7', 7, 0, 7],
    ['ad8', 8, 1, 0],
    ['ad8', 8, 2, undefined],
    ['iqcode', 16, 3, 4],
    ['iqcode', 26, 2, 3],
    ['cfq2', 13, 1, 13],
  ]) {
    const q = questionnaire(id, n === 16)
    const record = {
      entry: 'onsite',
      variant: 'Тестовая форма',
      method: id,
      ...surveyResult(id, q, Array(n).fill(choice)),
    }
    assert.equal(metric(record)?.value, expected)
    assert.equal(metric({ ...record, responses: record.responses.slice(1) }), undefined)
    const form = id === 'iqcode' && n === 26 ? 'iqcode-26' : id
    assert.equal(repeatArg(record), form)
    const formId = id === 'iqcode' ? id + '-' + n : id
    attempts.push({ ...record, date: '2026-12-13', id: formId + '-' + choice })
    assert.equal(repeatSeries([{ ...record, responses: record.responses.slice(1) }]).size, 0)
  }
  const latest = { ...attempts[0], id: 'repeat' }
  const grouped = repeatSeries([
    latest,
    ...attempts,
    { ...latest, id: 'manual', entry: undefined, raw: '3' },
    { ...latest, id: 'other', variant: 'Другая форма' },
    { ...sage, id: 'incomplete', variant: 'Форма 1' },
  ])
  assert.deepEqual(
    [...grouped.keys()],
    ['repeat', 'ad8-1', 'iqcode-16-3', 'iqcode-26-2', 'cfq2-1', 'other'],
  )
  assert.deepEqual(
    grouped.get('repeat').map((r) => r.id),
    ['repeat', 'ukr7-0'],
  )
  assert.equal(grouped.get('ad8-1').length, 2)
  const survey = {
    method: 'risk-note',
    entry: 'risk-survey',
    variant: 'Опрос',
    responses: factors.map(({ question }) => ({ title: question, answer: 'Нет' })),
  }
  assert.equal(
    repeatSeries([
      { ...survey, id: 'new' },
      { ...survey, id: 'old' },
    ]).get('new').length,
    2,
  )
  assert.equal(metric({ ...sage, variant: 'Форма 1' }), undefined)
  assert.equal(metric({ method: 'example', variant: 'Шкала А', raw: '7' }), undefined)
  assert.equal(metric({ method: 'ukr7', variant: 'Бланк', raw: '6' })?.value, 6)
  // The card and the full review must use the same validated set of answers.
  const brief = (method, choices, extra = {}) => {
    const form = questionnaire(method, true)
    const values = form.prompts.map((_, i) => choices[i] ?? choices[0])
    const r = { method, entry: 'onsite', ...surveyResult(method, form, values), ...extra }
    return analyze(r).brief
  }
  assert.equal(brief('ukr7', [1]).kind, 'maintain')
  assert.equal(brief('ukr7', [1, 0, 0]).kind, 'observe')
  assert.equal(brief('ukr7', [1, 0, 0, 0]).kind, 'consult')
  assert.match(brief('ukr7', [1], { impact: 'help' }).next, /врачу/)
  assert.notEqual(brief('cfq2', [4, 4, 0]).description, brief('cfq2', [4, 4, 4, 0]).description)
  assert.match(brief('ad8', [2]).title, /недостаточно наблюдений/)
  assert.equal(brief('ad8', [1, 0, 0]).kind, 'consult')
  assert.equal(brief('ad8', [0, 1, 1, 1, 1, 1, 1, 1]).kind, 'consult')
  assert.equal(brief('iqcode', [2, 4]).kind, 'consult')
  assert.match(brief('iqcode', [2, 1, 3]).title, /легче, другие сложнее/)
  assert.equal(analyze(sage).brief.kind, 'incomplete')
  assert.equal(analyze({ method: 'ukr7', raw: '7' }).brief.kind, 'import')
  assert.equal(analyze(survey).brief.topics.length, 0)
  assert.equal(
    analyze({ ...survey, responses: survey.responses.map((v) => ({ ...v, answer: 'Да' })) }).brief.topics
      .length,
    14,
  )
  assert.deepEqual(
    analyze({
      ...survey,
      responses: survey.responses.map((v, i) => (i === 5 ? { ...v, answer: 'Да' } : v)),
    }).brief.topics,
    ['Движение'],
  )
  const completed = partial.map((v, i) => ({
    ...v,
    ...([6, 7, 10].includes(i) ? { drawing: ['M20 20L40 40'] } : {}),
    ...(i === 8 ? { filledFields: 12 } : {}),
    ...(i === 9 ? { path: Array.from({ length: 12 }, (_, i) => i) } : {}),
    ...(i === 10 ? { segments: [0, 1, 2, 3] } : {}),
  }))
  const ready = analyze({ ...sage, responses: completed })
  assert.equal(ready.brief.kind, 'consult')
  assert.match(ready.brief.next, /рисунки врачу/)
  assert.equal(ready.canClarify, true)
  // The short readings should distinguish patterns without adding a grading scale.
  for (const [method, patterns] of [
    ['ukr7', [[1], [1, 0, 0], [1, 0, 0, 0]]],
    ['cfq2', [[4], [3], [4, 0], [4, 0, 0], [0]]],
    ['ad8', [[1], [1, 0], [1, 0, 0], [2]]],
    ['iqcode', [[2], [1], [2, 3], [2, 3, 1], [4]]],
  ]) {
    const readings = patterns.map((values) => brief(method, values).takeaway)
    assert.equal(new Set(readings).size, patterns.length, method)
    assert(readings.every((text) => text && !text.includes('undefined')))
    assert.equal(brief(method, patterns[0], { impact: 'help' }).kind, 'consult')
    assert.equal(brief(method, patterns[0], { impact: 'effort' }).kind, 'observe')
  }
  assert.equal(brief('ad8', [2]).kind, 'unknown')
  const sageReadings = [
    {},
    { sageFocus: 'numbers' },
    { interference: 'interface' },
    { impact: 'help' },
  ].map((context) => analyze({ ...sage, responses: completed, ...context }).brief.takeaway)
  assert.equal(new Set(sageReadings).size, 4)
  assert.match(sageReadings[1], /расчёты/)
  assert.match(sageReadings[2], /на экране/)
  console.log('Проверены краткие итоги, уточнения и неполные записи')
  console.log('Проверены методики, факторы риска, графики, поиск и ответы помощника')
} finally {
  await vite.close()
}
