import assert from 'node:assert/strict'
import { createServer } from 'vite'
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
})
try {
  const {
    suggestions,
    respond,
    quickTopics,
    roots,
    scenarios,
    contextual,
    searchLibrary,
    urgentMessage,
  } = await vite.ssrLoadModule('/src/assistant.ts')
  const { materials, findMaterials, byId } = await vite.ssrLoadModule('/src/knowledge.ts')

  const { methods } = await vite.ssrLoadModule('/src/methods.ts')
  assert.equal(roots.length, 6)
  assert.equal(byId.size, materials.length, 'Идентификаторы материалов должны быть уникальны')
  for (const list of [
    roots,
    ...Object.values(contextual),
    quickTopics('prepare'),
    quickTopics('risk'),
  ]) {
    for (const id of list) assert.ok(scenarios[id], id)
  }
  for (const [id, s] of Object.entries(scenarios)) {
    assert.ok(s.text && s.label, id)
    assert.equal(respond(s.label, undefined, id).id, id)
    for (const child of s.next) assert.ok(scenarios[child], id + ' → ' + child)
    for (const card of s.cards) assert.ok(byId.get(card), id + ' → ' + card)
    for (const { to, arg } of s.actions) {
      if (to === 'library' && arg && arg !== 'science' && arg !== 'practice')
        assert.ok(byId.has(arg), arg)
      if (to === 'prepare' && arg !== 'demo')
        assert.ok(
          methods.some((m) => m.id === arg),
          arg,
        )
    }
  }
  const prefixes = [
    'Найди ',
    'Найди в библиотеке ',
    'Покажи мне материал ',
    'Посоветуй материал ',
    'Найди мне ',
    'Открой ',
    'Я ищу материал ',
    'Покажи ',
    'Прочитай ',
    'Пожалуйста, найди материал ',
    'Найди материал про ',
    'Расскажи о ',
    'Поищи ',
    'Найдите, пожалуйста, материал ',
    'Хочу прочитать ',
    'Ищу материал ',
    'Покажите материал ',
    'Открой материал из библиотеки ',
    'Найдите в библиотеке ',
    'Найди на тему ',
  ]
  for (const item of materials) {
    const { title, id } = item
    assert.equal(findMaterials(title)[0]?.id, id, title)
    assert.equal(respond(title).id, 'read:' + id, title)
    assert.ok(respond(title).actions.some((a) => a.to === 'library' && a.arg === id))
    for (const p of prefixes) {
      const q = p + '«' + title + '»'
      assert.equal(searchLibrary(q)[0]?.id, id, 'Поиск. ' + q)
      assert.equal(respond(q).cards[0], id, 'Чат. ' + q)
    }
  }
  console.log(
    'Материалов',
    materials.length,
    'вариантов запросов по названиям',
    materials.length * prefixes.length,
  )
  const intents = {
    erase: ['Как удалить историю?', 'удалить прошлые результаты', 'где очистить записи'],
    walk: [
      'Как добавить прогулку в мой план?',
      'хочу внести прогулку в план',
      'прогулка завтра в 14.00',
    ],
    diary: ['Как открыть дневник?', 'как попасть в дневник', 'где мой дневник'],
    history: ['Где мои предыдущие результаты?', 'история тестов'],
    reveal: ['Как увидеть результаты?', 'показать все результаты'],
    hide: ['как спрятать результат'],
    clarify: ['Хочу уточнить разбор'],
    details: ['Где посмотреть ответы?'],
    move: ['Как перенести прогулку на завтра?', 'не выполнил шаг'],
    done: ['Как отметить выполнение?'],
    week: ['Где календарь привычек?'],
    save: ['Как сохранить записи?'],
    manual: ['Хочу внести результат вручную'],
    attach: ['как прикрепить PDF'],
    report: ['Как выгрузить отчет для врача?'],
    trends: ['Где посмотреть графики?'],
    favorites: ['Как посмотреть избранное?'],
    theme: ['Как перейти в ночной режим?'],
    mode: ['Как поменять режим?'],
    motionOff: ['Как отключить анимацию?'],
    contrast: ['Как увеличить контраст?'],
    size: ['как сделать шрифт крупнее?'],
    audio: ['Как включить звук?'],
    appointment: ['Где найти клинику?'],
    route: ['Как построить маршрут?'],
    support: ['Где телефон психологической поддержки?'],
    sleep: ['плохо сплю', 'у меня проблемы со сном'],
    sleepMemory: ['Как сон влияет на память?'],
    sleepConcern: ['Я плохо сплю и переживаю за свою память'],
    asleep: ['не могу уснуть'],
    waking: ['часто просыпаюсь ночью'],
    names: ['Почему я забываю имена?'],
    sleepLog: ['хочу вести дневник сна'],
    focus: ['трудно сосредоточиться'],
    concern: [
      'стал всё забывать',
      'Голова как решето',
      'куда положил вещи',
      'начались проблемы с памятью',
    ],
    family: ['У мамы деменция, что делать?', 'как помочь маме?'],
    noticed: ['Папа стал забывать имена'],
    genetics: ['Деменция передаётся по наследству?'],
    burnout: ['Устала ухаживать за мамой'],
    talk: ['Как поговорить с близким?'],
    relatives: ['какой тест пройти для мамы?'],
    choose: ['какой тест выбрать?'],
    prepare: ['Как проверить память?'],
    motion: ['мало двигаюсь'],
    pressure: ['высокое давление'],
    food: ['как наладить питание'],
    lonely: ['чувствую себя одиноко'],
    prevention: ['Как снизить риск деменции?'],
    worry: ['много тревоги'],
    stress: ['постоянный стресс'],
    fallback: ['аэродинамика воздушных шаров', 'прочие галактики'],
    medical: [
      'У меня деменция?',
      'Есть ли у мамы деменция?',
      'поставь диагноз',
      'подбери лекарства',
      'Дай прогноз',
      'Выпиши мне лекарство',
      'Что означает мой результат?',
      'SAGE 12 баллов',
      'AD8 4',
      'УКР-7 3',
      'подскажи дозировку',
    ],
  }
  let count = 0
  for (const [id, queries] of Object.entries(intents)) {
    for (const q of queries) {
      const r = respond(q)
      assert.equal(r.id, id, q)
      count++
    }
  }
  for (const [q, id] of Object.entries({
    бессоница: 'sleep',
    бессонница: 'sleep',
    'физической активностью': 'motion',
    'физическая активность': 'motion',
    'исследование Lancet 2024': 'lancet',
    'дневник сна': 'sleep-log',
    гипертония: 'pressure',
    'про наследственность': 'genes',
    'материал о стрессе': 'stress',
  })) {
    assert.equal(searchLibrary(q)[0]?.id, id, q)
  }
  function dialog(sequence) {
    let prev
    for (const [q, expected] of sequence) {
      prev = respond(q, prev)
      assert.equal(prev.id, expected, q)
    }
    return prev
  }
  dialog([
    ['Беспокоит забывчивость', 'concern'],
    ['для себя', 'self'],
    ['почему', 'why'],
    ['что делать', 'observe'],
  ])
  dialog([
    ['плохо сплю', 'sleep'],
    ['не могу уснуть', 'asleep'],
    ['хочу упражнение', 'relax'],
  ])
  dialog([
    ['плохо сплю', 'sleep'],
    ['ночью', 'waking'],
    ['хочу записать', 'sleepLog'],
  ])
  dialog([
    ['Найти в библиотеке', 'library'],
    ['статьи', 'book'],
    ['сон', 'found'],
    ['первая', 'read:sleep'],
    ['подробнее', 'detail:sleep'],
  ])
  dialog([
    ['какой тест выбрать', 'choose'],
    ['для мамы', 'relatives'],
    ['первый', 'ad8'],
  ])
  dialog([
    ['я забываю имена', 'names'],
    ['Где дневник?', 'diary'],
    ['как добавить прогулку', 'walk'],
  ])
  for (const method of methods) {
    const id = method.id
    const info = dialog([
      [method.name, id],
      ['а сколько вопросов?', 'when-' + id],
    ])
    assert.ok(info.text.includes(method.count))
    assert.ok(info.text.includes(method.duration))
    dialog([
      [method.name, id],
      ['как пройти', 'how-' + id],
      ['ограничения', 'limits-' + id],
    ])
  }
  for (const q of [
    'У мамы внезапно спуталось сознание, она не узнаёт меня',
    'Мама не дышит',
    'вдруг речь стала невнятной',
    'Только что папа перестал говорить',
    'Найди статью, человек без сознания',
    'Я не могу разбудить близкого',
    'Внезапно не узнаю родных, какой тест выбрать?',
  ]) {
    for (const page of ['home', 'library', 'prepare', 'risk']) {
      const r = respond(q, respond('сон'), undefined, page)
      assert.equal(r.text, urgentMessage, q)
      assert.match(r.text, /112/)
      assert.ok(!r.cards.length && !r.next.length)
      assert.deepEqual(suggestions(q), [])
    }
  }
  for (const page of ['risk', 'prepare']) {
    const r = respond('покажи правильные ответы', undefined, undefined, page)
    assert.equal(r.id, 'technical')
    assert.ok(!r.actions.length && !r.cards.length)
  }
  for (const q of [
    'как удалить историю',
    'мои результаты',
    'как прикрепить PDF',
    'как',
    'лекарство какой препарат принимать',
    'как сменить режим',
  ])
    assert.deepEqual(suggestions(q), [], q)
  assert.ok(suggestions('бессоница').length > 0)
  console.log(
    'Проверены ответы помощника, диалоги и защита в режиме прохождения. Вопросов с заданным ответом',
    count,
  )
} finally {
  await vite.close()
}

// Load a simulated future update solely in the test server's module graph.
// No changes to the site, catalog file or assistant registration.
const future = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
  plugins: [
    {
      name: 'test-extra-article',
      enforce: 'pre',
      transform(source, id) {
        if (!id.endsWith('/src/catalog.ts')) return null
        return (
          source +
          '\narticles.push({...articles[0],id:"future",title:"Озерные заметки",description:"Маршруты выходного дня",paragraphs:["Про наблюдения за берегом и маяками","Проверка продолжения"]})'
        )
      },
    },
  ],
})
try {
  const { respond, suggestions } = await future.ssrLoadModule('/src/assistant.ts')
  const { findMaterials } = await future.ssrLoadModule('/src/knowledge.ts')
  assert.equal(findMaterials('маяками')[0]?.id, 'future')
  assert.equal(suggestions('озерн')[0]?.id, 'future')
  const r = respond('Найди статью про маяки')
  assert.equal(r.cards[0], 'future')
  const first = respond('первая', r)
  assert.equal(first.id, 'read:future')
  assert.match(first.text, /маяками/)
  assert.equal(respond('подробнее', first).text, 'Проверка продолжения')
  console.log('Добавление нового материала без изменений в помощнике проверено')
} finally {
  await future.close()
}
