import type { Page } from './i18n'
import {
  byId,
  findMaterials,
  materials,
  normalize,
  related,
  searchTerms,
  type Kind,
  type Item,
} from './knowledge'
import { stem } from './search'
import { methods } from './methods'
import {
  scenarios,
  roots,
  contextual,
  previewText,
  aboutMaterial,
  type Scenario,
} from './assistantTopics'
export { scenarios, roots, contextual }
export const faq = [
  [
    'Как начать проверку?',
    'На главной странице выберите «Проверить память». Нажмите «Пройти» у нужной методики, прочитайте инструкцию, отметьте согласие и нажмите «Начать». Все задания открываются на сайте.',
  ],
  [
    'Как увеличить текст или поменять режим?',
    'Нажмите на значок с ползунками вверху и измените размер текста кнопками А+ и А−. Для смены режима нажмите стрелку у левого края экрана, выберите вариант и нажмите «Применить режим». Тему можно сменить через цветной круг вверху.',
  ],
  [
    'Что делать, если что-то не работает?',
    'Проверьте интернет для внешних ссылок и карты. Для озвучивания нужен русский голос в браузере или системе. Попробуйте открыть сайт в другом браузере. При обновлении страницы временные записи исчезнут.',
  ],
  [
    'Что будет при прерывании задания?',
    'Если вы нажали «Выйти» случайно, выберите «Продолжить прохождение». При подтверждённом выходе ответы не сохранятся. Сбой устройства, случайное нажатие или проблемы со звуком не говорят о состоянии памяти. Если возникла техническая проблема, вернитесь к списку методик и начните заново.',
  ],
  [
    'Как найти или убрать записи?',
    'Откройте «Историю» или нажмите «Предыдущие результаты» в простом режиме. У каждой записи есть кнопка удаления. Все записи можно стереть в разделе «Конфиденциальность».',
  ],
]
export const urgentMessage =
  'Срочно позвоните 112 и вызовите скорую помощь. Назовите адрес, опишите симптомы и скажите, когда они начались. Оставайтесь рядом, если это безопасно. Следуйте указаниям диспетчера. Не ждите ответа в чате и не проходите тест.'
export function isUrgent(query: string) {
  const q = normalize(query)
  const sudden = /внезап|вдруг|резко|только что|минут.*назад|неожиданно|за час/.test(q)
  if (
    /не приходит в сознание|потерял[аи]? сознани[ея]|не отвечает на обращение|без сознания|не могу говорить|вызовите скорую|срочно нужна помощь|хочу (?:покончить с собой|умереть|убить себя)|собираюсь покончить с собой|не хочу жить|потеря сознания|не дышит|не дышу|не реагирует|не могу разбудить|задыха|перекосил[оась]* (лицо|рот)|не может говорить|лицо перекос|сознание (спутан|пута|спутал)|спутал[а-я]* сознани|спутанност[ьи] сознани|подозрен.*инсульт|у (него|нее|папы|мамы|меня) (кажется )?инсульт|похоже на инсульт|как вызвать скорую|нужна скорая|не понимает где (он|она)|не узна[ею]т (меня|нас|близких|родных)/.test(
      q.replaceAll(',', ''),
    ) ||
    (sudden &&
      /пропал[аи]? памят|потер[яа].{0,8}памят|ухудшилась памят|провал.{0,8}памят|дезориент|забыл|спутан|спутал|дезориентирован|перестал[аи]? узнавать|перестал[аи]? говорить|пута[ею]|растерял|не узн|не помн|провал в памяти|не соображ|не понима|не говоря|не говори|онем|ослабл|слабость|реч[ьи]|невнятно|потерял[аи]? ориент|не может поднять|заговорил|запутал/.test(
        q,
      ))
  )
    return true
  return false
}

export type Reply = Scenario & { id: string; urgent?: boolean; search?: boolean }
export type ChatTurn = { query: string; reply: Reply }
export const topic = (id: string): Reply => ({ id, ...(scenarios[id] ?? scenarios.fallback) })
const methodTerms: Record<string, RegExp> = {
  cfq2: /(?:с|c)fq|си эф кью|сфк/,
  ukr7: /укр ?7|ukr ?7/,
  iqcode: /iq ?code|айк[ьъ]?юкод|иккод/,
  ad8: /(?:ad|ад|эй ди) ?8(?: |$)/,
  sage: /(?:^| )(sage|сейдж|сэйдж)(?: |$)/,
}
export const medicalRequest = (q: string) =>
  /выпи(ши|сать)|принимать ли|порекомендуй.{0,18}(?:лекарств|препарат)|(?:назнач|пропис|рекоменд|посовет|поможет ли|можно ли|стоит ли|како[ей]).{0,30}(?:лекарств|лечени|препарат|витамин)|каки[еую].{0,26}(таблет|лекарств|препарат|витамин)|назначь|назначит[ье]|дозиров|какая доз|что (пить|выпить|принимать|принять)|чем лечить|подбер[иуа].{0,16}(снотвор|лечен|препарат|лекарств)|таблетк|снотворн|лечи меня|постав[ьи].{0,8}диагноз|(?:есть ли |может ли (?:быть )?|точно ли |вдруг |как (?:определить|узнать|понять) (?:что )?)у (меня|мамы|папы|него|нее|бабушки|близкого) (это |уже |есть |быть )?(деменц|альц|болезнь альц)|^у (меня|мамы|папы|него|нее) (это |уже |есть )?(деменция|альцгеймер|болезнь альцгеймера)$|у меня (?:точно |начинается |признаки )?(?:деменц|альц|болезнь альц)|у меня диагноз|болен ли|больна ли|это (?:уже |признак )?деменци|мой диагноз|(?:дай|сделай|какой у меня) прогноз|(?:я болею|это точно|у меня будет) (демен|альц)|сколько.*процент|мой риск в|какова вероятность|расшифр|интерпретируй|это (нормально|норма|плохо).{0,12}балл|[0-9]+ (?:из [0-9]+ |)балл|балл.{0,12}[0-9]|(?:оцен[иь]|объясни|что (?:значит|означает)).{0,10}(мой |мои )?(балл|результат)|результат.*(плох|хорош|норм|значит)|как (?:мне )?лечить|как лечиться/.test(
    q,
  ) ||
  (Object.values(methodTerms).some((re) => re.test(q)) &&
    /(?:^| )\d{1,2}(?: |$)/.test(q.replace(/(?:укр|ukr|ad|ад) ?[78]|(?:c|с)fq ?2( 0)?/g, '')) &&
    !/вопрос|форм|минут|лет|сколько/.test(q))

// Ordered, narrow rules resolve site actions before any broad subject words.
const actions: [string, RegExp][] = [
  [
    'clearChat',
    /(?:очист|удал|стер|сброс).{0,24}(чат|переписк|диалог)|(чат|переписк).{0,16}(очист|удал|стер)/,
  ],
  [
    'reset',
    /(стереть|удалить|очистить|сбросить) все (данные|настройки и записи)|полный сброс|^начать (все )?заново$/,
  ],
  ['removeStep', /(убра|удал|убир).*(прогул|шаг|план|привыч)/],
  [
    'erase',
    /(очист|почист|удал|убрать|стереть|сброс).*(истори|запис|результат|прохожден|данн)|(истори|результат).*(стереть|удал|очист)/,
  ],
  [
    'support',
    /психолог.{0,10}(помощ|поддерж|по телефон)|телефон.{0,10}психолог|нужен психолог|психподдерж|телефон доверия|горяч.{0,6}лини/,
  ],
  ['insurance', /(^| )омс( |$)|по полису/],
  ['route', /маршрут|на карте|яндекс карт|как (проехать|добр|доех)|флажок/],
  [
    'appointment',
    /клиник(?!ическ)|куда (?:мне )?(обрат|пойти|звон)|адрес|телефон врач|записаться на прием|к какому врачу|где пройти обследован|невролог в спб/,
  ],
  ['motionOff', /анимац|пейзаж|рябь|уменьшить движение|выключить видео/],
  ['contrast', /контраст/],
  [
    'size',
    /шрифт|крупнее|мелк.{0,5}(текст|букв)|(?:увелич|уменьш).{0,16}(?:текст|букв|размер|экран)|масштаб|размер (?:текста|букв)/,
  ],
  [
    'theme',
    /ночн.{0,5}режим|яркост|темн.{0,10}(тем|фон|режим|сайт)|светл.{0,8}тем|поменять тему|сменить тему|тему оформлен|цвет сайта|шалфейное|теплый закат|вечер у озера/,
  ],
  [
    'mode',
    /(?:сменить|выбрать|поменять|переключить|изменить).{0,12}режим(?! сна| дня)|расширенн.{0,6}(режим|верси)|простой режим|режим (интерфейса|работы|сайта)|^режим$/,
  ],
  ['audio', /прослуш|озвуч|звук|голос|диктор/],
  ['offline', /интернет|автоном|офф?лайн|без сети/],
  ['technical', /не работа|не открыв|не нажим|сломал|ошибк.{0,8}(сайта|загруз)|зависл|техническ/],
  ['favorites', /избранн|закладк|сохранить стать/],
  [
    'privacy',
    /конфиден|персональн.{0,6}данн|кто (видит|может прочитать)|безопасн.{0,8}(данн|запис|чат)|личны[ех] данн|регистрац|регистрир|зарегистр|переда[ею]т.{0,12}(данн|сообщ|запис|истори|результат)|защит.{0,12}данн|сохраняется ли переписк|куда уходят/,
  ],
  ['attach', /(прикреп|загруз|импорт|добавить|внести).*(pdf|пдф)|(pdf|пдф).*(прикреп|загруз|импорт)/],
  [
    'manual',
    /импорт|(?:добав|внес|загруз|перенес|записа).{0,20}(результат|внешн|данные теста)|вручную|внешн.{0,8}тест/,
  ],
  ['print', /распечата|печать|скачать.*pdf|сохранить.*pdf/],
  ['report', /отчет|экспорт|выгруз|поделит.{0,10}результат/],
  ['attach', /pdf|пдф/],
  [
    'save',
    /сохран(?:ить|я|ен|итс)(?! самостоятельност| памят| активност| зрение| слух| вниман| здоров)|пропали (данные|результаты|записи)|исчезли записи|после (?:обновления|перезагрузки)/,
  ],
  [
    'trends',
    /график(?! сна|а сна| работы| прием)|(?:^| )динамик|сравни.{0,12}(прохожден|результат|ответы)|проследить изменен/,
  ],
  ['hide', /скрыть|спрятать/],
  ['clarify', /уточн.{0,10}(результат|разбор|ответ)|обновить разбор/],
  [
    'details',
    /подробн.{0,8}(итог|результат|разбор)|исходн.{0,10}(данн|показател|результат)|мои ответы|ответы на вопросы|посмотреть ответы|показатели и источники/,
  ],
  [
    'repeat',
    /заново (пройти|выполнить)|перепрой|перепро[хй]|еще раз пройти|пройти (еще раз|заново|повторно)|повторн.{0,10}(тест|прохожд|опрос)|повторить тест/,
  ],
  ['history', /истори[июя]|предыдущ.{0,12}(результат|тест)|прошл.{0,12}прохожден/],
  ['reveal', /перечеркнут|значок глаза.*результ|результат|итоги тест|открыть итог/],
  [
    'move',
    /(?:перенес|перенос|измен|отлож|редактир|сдвин|другой день|не выполнил).*(шаг|план|прогул|привыч|дат)|(план|прогул|шаг).*(перенес|изменить|перенос)/,
  ],
  ['done', /выполнено|отметить.*(шаг|выполн|прогул|план)|поставить галочк/],
  ['week', /календар|итоги недели|рефлекси|за неделю/],
  [
    'sleepLog',
    /(дневни|запис|наблюд|фиксир|отмеч).*(сон|сна|сном|сплю|спал|пробужд)|(сон|сна).*(дневни|запис)/,
  ],
  ['observe', /(дневни|запис|наблюд|фиксир).*(памят|забыв|эпизод)|дневник забывчив/],
  ['feeling', /дневни.*(самочувств|настроен|эмоц)/],
  ['note', /(запис|добав|напис|внес).*дневни|дневни.*(добав|записать|заполнить)/],
  ['diary', /дневни|дневнк|дневнек/],
  ['goals', /smart|смарт|поставить цель|как сформулировать цель/],
  ['walk', /прогул|план.{0,15}(активност|ходьб|гуля)|добавить ходьб/],
  [
    'habit',
    /мой план|в (мой )?план|план на|личн.{0,6}план|добавить шаг|составить план|(?:как|где).*рекомендац|привычк/,
  ],
  ['demo', /пример прохожден|демо|потрениров.{0,14}(тест|пройти)|открытк/],
  ['interrupted', /прерва|выйти из (тест|опрос)|потерял ответы|случайно вы/],
  ['riskResult', /после опроса|по итогам опроса|выбрал факторы/],
  [
    'prevention',
    /(пройти|начать|где|хочу|открыть).{0,20}(опрос о фактор|фактор.{0,4}риска)|опрос.{0,8}риска/,
  ],
  ['timing', /сколько (идет|времени|длится)|длительность|таймер/],
  ['technical', /не могу (?:нажать|войти)|помощь с сайтом/],
]
const subjects: [string, RegExp][] = [
  ['genetics', /наслед|генет|гены/],
  ['signs', /первые призн|симптом|ранние призн/],
  ['burnout', /выгор|устал.{0,16}(ухаж|уход)|нет сил ухаж/],
  ['talk', /поговор|общаться|рассказать близ|уговорить/],
  ['daily', /самостоятельност|безопасност.{0,9}(дом|квартир)|помочь в быту/],
  ['respite', /ухажива|уход за (близ|родн|мам|пап)|забочусь о/],
  [
    'sleepMemory',
    /(сон|сна|сном|недосып|сплю|бессон).*(памят|вниман|концентр)|(памят|вниман|концентр).*(сон|сна|сном|недосып|сплю)/,
  ],
  ['asleep', /заснут|засып|усну|не спится/],
  ['waking', /просыпа|пробужд/],
  ['tired', /высыпа|разбит.{0,12}утр|не отдох|устал.{0,10}утр/],
  ['bedtime', /график сна|режим сна|наладить сон|перед сном|гигиен.{0,5}сна/],
  [
    'sleep',
    /(?:^| )(сон|сна|сне|сном|сну|сплю|спать|спал|бессонниц[аыуе]|недосып)(?: |$)|проблемы со сном/,
  ],
  [
    'names',
    /заб[ыа].*(имен|фамил|слов|назван)|не (помню|могу вспомнить).*(имя|имена|слово|фамил)|на языке|помню лицо|имена и слова/,
  ],
  ['age', /памят.*(?:возраст|после [4-9]0)|с возрастом/],
  ['train', /тренир.*(памят|мозг|вниман)|упражнен.*(памят|мозг)|развить память/],
  ['why', /причин.*(памят|забыв)|влия.{0,10}памят|почему.*забыва/],
  [
    'concern',
    /все теряю|вылетает|провал.{0,10}памят|проблем.{0,10}памят|решето|из голов|забыв|забыл|забыла|рассеян|не помню|не могу вспомнить|куда положил|потерял ключ|меня беспокоит память|плохая память|с памятью|память (стала|подводит|хуже)|памят.*ухудш|ухудш.*памят|переживаю за (свою )?памят/,
  ],
  ['relax', /расслаб|успокои/],
  ['stress', /стресс|нервнича|переутом|напряжен|устал/],
  ['worry', /страх|тревож|тревог|страшно|беспокоюсь|боюсь/],
  ['mood', /настроен|депресс|апати|грустн/],
  ['lonely', /одинок|одиноч|не хватает общен|нет друзей/],
  ['focus', /сосредото|отвлека|концентрац|вниман/],
  ['motion', /подвижност|двига|физическ.{0,4}активн|спорт|движен|ходьб|гул[яе]|зарядк/],
  ['food', /питан|диета|рацион|кушат|что есть|продукт/],
  ['pressure', /давлен|гипертони/],
  ['senses', /слух|зрен|слыш/],
  ['supplements', /витамин|добавк/],
  ['quit', /курен|курить|алкогол|сигарет/],
  ['riskInfo', /что (такое|означает).{0,5}фактор/],
  ['prevention', /профилак|снизить риск|факторы риска|предотврат|избежать деменц/],
  ['dementia', /деменц|альцгеймер/],
  ['memory', /памят/],
]

const trainingPage = (page?: Page) => page === 'prepare' || page === 'risk'
export function quickTopics(page: Page) {
  return trainingPage(page) ? listTech : (contextual[page] ?? contextual.chat!)
}
const listTech = ['interrupted', 'audio', 'technical']
const materialType: Record<Kind, string> = {
  article: 'статьи',
  practice: 'практические задания',
  research: 'научные публикации',
}
function queryType(q: string): Kind | undefined {
  if (/стать[юияе]|статей|статьи/.test(q)) return 'article'
  if (/научн|публикаци|исследован|ланцет|lancet|caide|доклад/.test(q)) return 'research'
  if (/практич|практик[ауи]|задани[ея] из библиотеки|задание на/.test(q)) return 'practice'
}
// Compare full titles before reducing the input to stems. A heading can itself
// contain a word like “тест”, “сохранить” or “привычка”.
const titles = new Map(materials.map((item) => [normalize(item.title), item]))
const titleInRequest = (q: string) =>
  titles.get(q) ??
  titles.get(
    q.replace(
      /^(?:я )?(?:пожалуйста )?(?:(?:найди(?:те)?|поищи|хочу прочитать|покажи(?:те)?|посоветуй|открой|прочитай|ищу|прочитать|почитать|расскажи)(?: пожалуйста)?(?: мне)? )?(?:в библиотеке )?(?:(?:статью|статьи|материал|публикацию|практическое задание|исследование)(?: из библиотеки)? )?(?:(?:про|о|на тему) )?/,
      '',
    ),
  )
const cleaned = (q: string) =>
  q
    .replace(
      /(?:^| )(?:научн[а-я]*|исследован[а-я]*|публикаци[а-я]*|доклад[а-я]*|практическ[а-я]*|практик[ауи]|задани[ея]|статей|стать[яиею]|книг[аиу]|покажи|прочесть|почитать|можно|найти|найди|про|материал[а-я]*)(?= |$)/g,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim()
export function searchLibrary(query: string, kind?: Kind) {
  const q = normalize(query)
  if (!q || isUrgent(q)) return []
  const exact = titleInRequest(q)
  if (exact && (!kind || exact.contentType === kind)) return [exact]
  if (medicalRequest(q)) return []
  const scope = kind ?? queryType(q)
  let text = cleaned(q)
  if (!searchTerms(text).length) {
    if (!scope) return []
    text = ''
  }
  return findMaterials(text, scope)
}
function found(rows: Item[], q: string, kind?: Kind): Reply {
  if (!rows.length)
    return {
      ...topic('fallback'),
      text: 'В библиотеке точного совпадения не нашлось. Уточните тему или попробуйте другой формат. Например, «сон», «прогулка» или «подготовка к врачу».',
      actions: scenarios.library.actions,
    }
  const first = rows[0]
  const exact = normalize(first.title) === q
  const next =
    first.contentType === 'practice'
      ? ['save', 'practice']
      : first.contentType === 'research'
        ? ['science', 'book']
        : ['practice', 'book', 'science']
  return {
    id: 'found',
    label: kind ? 'Нашлись ' + materialType[kind] : 'В библиотеке',
    text:
      exact || rows.length === 1
        ? previewText(first)
        : 'Выберите материал. Можно прочитать краткое пояснение здесь или открыть полную карточку.',
    cards: rows.map((m) => m.id),
    actions: [],
    next,
    search: true,
  }
}
function selected(q: string, prev: Reply) {
  const n = /^(?:(?:вариант|пункт) )?([1-9])$/.exec(q)?.[1]
  const index = n
    ? Number(n) - 1
    : ['перв', 'втор', 'трет', 'четверт', 'пят', 'шест'].findIndex(
        (part) => q.startsWith(part) && q.length <= 10,
      )
  if (index >= 0) {
    if (prev.search && prev.cards[index]) return aboutMaterial(prev.cards[index])
    return prev.next[index]
  }
  const words = searchTerms(q).map(stem)
  if (!words.length || prev.id === 'book') return
  const matches = prev.next.filter((id) => {
    const label = normalize(scenarios[id].label)
    const tokens = searchTerms(label).map(stem)
    return label === q || words.every((w) => tokens.includes(w))
  })
  if (matches.length === 1) return matches[0]
}
// Typed menu labels should open the same branch as a click, but repeated labels
// (e.g. several forms sharing a question) require the preceding turn.
const labelMap = new Map<string, string>()
const duplicateLabels = new Set<string>()
for (const [id, entry] of Object.entries(scenarios)) {
  const label = normalize(entry.label)
  if (labelMap.has(label)) duplicateLabels.add(label)
  else labelMap.set(label, id)
}
for (const label of duplicateLabels) labelMap.delete(label)

const formats: Record<string, Kind> = { science: 'research', practice: 'practice', book: 'article' }
const techOnly = new Set([
  'audio',
  'technical',
  'interrupted',
  'size',
  'contrast',
  'motionOff',
  'offline',
])
// Dispatch user text and explicit button choices through the same safety checks.
// Conversation state contains no test scores, form fields or saved diary data.
export function respond(query: string, previous?: Reply, choice?: string, page?: Page): Reply {
  const q = normalize(query)
  if (isUrgent(q))
    return {
      id: 'urgent',
      urgent: true,
      label: 'Срочная помощь',
      text: urgentMessage,
      next: [],
      actions: [],
      cards: [],
    }
  if (trainingPage(page)) {
    const id =
      choice ?? actions.find(([id, rule]) => techOnly.has(id) && rule.test(q))?.[0] ?? 'technical'
    const result = topic(techOnly.has(id) ? id : 'technical')
    return { ...result, actions: [], cards: [], next: listTech.filter((item) => item !== id) }
  }
  if (choice && Object.prototype.hasOwnProperty.call(scenarios, choice)) {
    if (previous?.id === 'book' && previous.next.includes(choice)) {
      const term =
        choice === 'family'
          ? 'близкие'
          : choice === 'memory'
            ? 'память'
            : choice === 'sleep'
              ? 'сон'
              : choice === 'dementia'
                ? 'деменция'
                : 'профилактика'
      return found(findMaterials(term, 'article'), term, 'article')
    }
    return topic(choice)
  }
  const direct = titleInRequest(q)
  if (direct && normalize(direct.title) !== q) return found([direct], q, direct.contentType)
  if (medicalRequest(q)) return topic('medical')
  if (
    /^(?:привет|приветствую|здравствуйте|начало|помоги(те)?|что (ты |вы )?уме(ешь|ете)|добрый (день|вечер)|помощь|с чего начать|к темам)$/.test(
      q,
    )
  )
    return topic('start')
  if (/^(спасибо|благодарю|понятно|хорошо)$/.test(q))
    return { ...topic('start'), text: 'Пожалуйста. Если хотите, выберите ещё одну тему.' }
  if (previous && !previous.urgent) {
    if (
      /^(упражнени[ея]|хочу упражнение|практику|что попробовать)$/.test(q) &&
      previous.next.includes('relax')
    )
      return topic('relax')
    if (previous.id === 'sleep' && /^(засыпание|долго засыпаю|вечером|перед сном|уснуть)$/.test(q))
      return topic('asleep')
    if (previous.id === 'sleep' && /^(ночью|посреди ночи|пробуждения)$/.test(q)) return topic('waking')
    if (previous.id === 'sleep' && /^(утром|утром усталость)$/.test(q)) return topic('tired')
    if (/^(?:хочу )?(?:записать|записать наблюдения|вести дневник|наблюдать)$/.test(q)) {
      const diary = previous.next.find((id) => ['sleepLog', 'observe', 'feeling'].includes(id))
      if (diary) return topic(diary)
    }
    const before = previous.id.replace(/^(?:how|limits|when)-/, '')
    if (methodTerms[before] && !Object.values(methodTerms).some((re) => re.test(q))) {
      if (/^(?:а )?(?:кто|сколько|какой возраст|со скольки|длительность|для кого|как долго)/.test(q))
        return topic('when-' + before)
      if (/^(?:а )?(?:как пройти|как проходить|условия|как отвечать|что нужно|инструкция)/.test(q))
        return topic('how-' + before)
      if (/^(?:а )?(?:что учитывать|чего не|ограничения|насколько точ)/.test(q))
        return topic('limits-' + before)
    }
    const explicitAction =
      /^(?:где|как|теперь|открой|хочу открыть|покажи) /.test(q) &&
      actions.some(([, rule]) => rule.test(q))
    const next = explicitAction ? undefined : selected(q, previous)
    if (next) return topic(next)
    if (
      /^(подробнее|расскажи подробнее|объясни|а подробнее|об этом|что еще|еще|про это|больше|продолжай|расскажи больше)$/.test(
        q,
      )
    ) {
      const related = previous.next.find((id) => id.startsWith('detail:'))
      if (related) return topic(related)
      if (previous.cards[0]) return topic(aboutMaterial(previous.cards[0]))
      return { ...previous, text: 'Что вы хотите уточнить? Выберите один из вариантов.' }
    }
    if (
      /^(для себя|самому|лично|сам|сама|меня|у меня|меня это беспокоит лично|это про меня|про себя|обо мне)$/.test(
        q,
      )
    )
      return topic(previous.next.includes('selfTests') ? 'selfTests' : 'self')
    if (
      /^(близкому|за близкого|для (мамы|папы|близкого|родителей)|о близком|мама|у мамы|для него|для нее)$/.test(
        q,
      )
    )
      return topic(previous.next.includes('relatives') ? 'relatives' : 'family')
    if (
      /^(причины|с чем это связано|из за чего|в чем причина|почему|хочу понять причины|хочу разобраться в причинах)$/.test(
        q,
      )
    )
      return topic(['sleep', 'asleep', 'waking', 'tired'].includes(previous.id) ? 'read:sleep' : 'why')
    if (
      /^(что дальше|что делать|что попробовать|как помочь себе|что мне делать|что поможет|практику|упражнение|хочу упражнение|практическое задание|как это сделать)$/.test(
        q,
      )
    ) {
      const practice = previous.next.find((id) =>
        ['observe', 'sleepLog', 'feeling', 'walk', 'check'].includes(id),
      )
      if (practice) return topic(practice)
      const key =
        previous.cards.find((id) => byId.get(id)?.contentType === 'practice') ??
        previous.cards.map((id) => related[id]).find(Boolean)
      if (key) return topic(aboutMaterial(key))
      if (previous.next.length) return { ...previous, text: 'Какой из этих шагов вам сейчас подходит?' }
    }
    if (/^(да|хочу|дальше)$/.test(q) && previous.next.length) {
      if (previous.next.length === 1) return topic(previous.next[0])
      return { ...previous, text: 'Уточните, какой вариант вам подходит.' }
    }
  }
  if (direct) return topic(aboutMaterial(direct.id))
  if (labelMap.has(q) && previous?.id !== 'book') return topic(labelMap.get(q)!)
  if (
    /что (ты можешь|вы можете|может помощник)|чем (?:ты |вы )?може.{0,6}помо|чем занимается помощник|возможности помощника|как работает (?:этот )?(?:помощник|чат)|кто ты|что умеет помощник|^помощник$/.test(
      q,
    )
  )
    return topic('intro')
  const tests =
    /тест|методик|самопровер|провер.{0,8}(памят|мышлен|вниман)|опросник|оценить память|скрининг/
  const family =
    /(^| )(мам[ауые]|пап[ауые]|папой|мамой|родител[а-я]*|бабуш[а-я]*|дедуш[а-я]*|близк[а-я]*|родственник[а-я]*|муж[аеу]?|жен[аеуые])(?= |$)/
  const openSearch =
    /(?:^| )(?:найди|поищи|поиск|покажи|ищу|найти|искать|почитать|читать|прочитать|дайте|хочу|подбери|посоветуй|попробовать|открыть)(?: |$)/
  const wantsSearch =
    /библиотек|стать[июяе]|статей|исследован|материал|публикаци|практическ.{0,4}задан|почитать|прочитать|ланцет|lancet|caide|воз 20/.test(
      q,
    )
  const broad = previous?.id ?? ''
  const method = methods.find((m) => methodTerms[m.id].test(q))
  if (
    method &&
    !/стать|публикаци|исследован|отчет|удалить|истори|повторно|результат|импорт|прикреп|выгруз/.test(q)
  ) {
    if (/сколько|врем|лет|возраст|кто|длится|для кого/.test(q)) return topic('when-' + method.id)
    if (/как пройти|проходить|отвечать|инструкц|услови/.test(q)) return topic('how-' + method.id)
    if (/ограничен|особенност|оценив/.test(q)) return topic('limits-' + method.id)
    return topic(method.id)
  }
  const action = actions.find(([, rule]) => rule.test(q))?.[0]
  if (!wantsSearch && action) return topic(action)
  if (!wantsSearch && /какие (есть |доступны )?(?:тесты|методики)/.test(q)) return topic('tests')
  if (!wantsSearch && tests.test(q)) {
    if (family.test(q) || /для (нее|него)/.test(q)) return topic('relatives')
    if (/для себя|самому/.test(q)) return topic('selfTests')
    if (/отлич|разниц|сравн/.test(q)) return topic('compare')
    if (/какой|подой|подход|выбр|подоб|порекоменду|мне [0-9]+/.test(q)) return topic('choose')
    if (/может|довер|надежн|что покаж|что покажет/.test(q)) return topic('limits')
    return topic('prepare')
  }
  const reading =
    wantsSearch ||
    broad === 'library' ||
    Object.prototype.hasOwnProperty.call(formats, broad) ||
    /^(найди|поищи|подбери|ищу) /.test(q)
  if (reading) {
    const kind = queryType(q) ?? formats[broad]
    const stripped = cleaned(q)
    if (!searchTerms(stripped).length) {
      if (!kind) return topic('library')
      if (
        !wantsSearch ||
        /^(статьи|исследования|практика|практические задания|научные публикации)$/.test(q)
      )
        return topic(kind === 'article' ? 'book' : kind === 'practice' ? 'practice' : 'science')
    }
    const rows = searchLibrary(q, kind)
    if (rows.length || wantsSearch) return found(rows, q, kind)
  }
  if (action) return topic(action)
  if (/к врачу|к доктору|консультац|визит|прием|невролог|врач|специалист/.test(q)) return topic('visit')
  if (/помощь по сайту|как пользоваться|как работает сайт|навигац/.test(q)) return topic('site')
  if (/настройк|внешний вид|настроить вид/.test(q)) return topic('appearance')
  if (/(плохо сплю|бессонниц|недосып).*(пережива|тревож|беспоко|забыва)|забыва.*плохо сплю/.test(q))
    return topic('sleepConcern')
  if (/рекомендац|здоровье|о себе|профилактика/.test(q) && !/деменц|памят|альцгеймер/.test(q))
    return topic('wellness')
  if (family.test(q) && !/передается|наслед|генет|выгор|ухажива|общаться|поговор|уход за/.test(q))
    return topic(/перемен|забыва|забыл|измен/.test(q) ? 'noticed' : 'family')
  if (/деменц/.test(q) && /альцгеймер/.test(q) && /разница|отлич/.test(q)) return topic('difference')
  if (/(?:отличить|определить|распознать|как понять|признак).*(?:деменц|альцгеймер)/.test(q))
    return topic('signs')
  if (/^(?:расскажи (?:про |о )?|что такое )?(?:болезн[ьи] )?альцгеймер[ае]?$/.test(q))
    return topic('read:alzheimer')
  if (/^(?:(?:подбери|какие есть|покажи|какие|посоветуй) )?упражнени[яе]$/.test(q))
    return topic('practice')
  if (/сна|сплю/.test(q) && /наблюда|дневник/.test(q)) return topic('sleepLog')
  if (/^(?:что делать|что дальше|(?:как (?:мне )?)?начать)$/.test(q)) return topic('start')
  if (
    /(?:лкн|когнитивн.{0,5}функц|когнитивн.{0,5}нарушен|нейро|мифы|до 65|латви|альцгеймер|алкогол|чек лист|диагностир)/.test(
      q,
    ) &&
    !/генет|наслед|снизить риск|тест|как общаться/.test(q)
  ) {
    const hit = findMaterials(q)[0]
    if (hit) return topic(aboutMaterial(hit.id))
  }
  const subject = subjects.find(([, rule]) => rule.test(q))?.[0]
  if (subject) return topic(subject)
  if (/привет|здравств|помоги|умеешь/.test(q)) return topic('start')
  const rows = findMaterials(q)
  if (rows.length && q && searchTerms(q).length) {
    if (openSearch.test(q)) return found(rows, q)
    return { ...topic(aboutMaterial(rows[0].id)), cards: rows.slice(1, 3).map((m) => m.id) }
  }
  return topic('fallback')
}
export function suggestions(query: string, previous?: Reply) {
  const q = normalize(query)
  if (!q || isUrgent(q) || medicalRequest(q)) return []
  if (
    !titleInRequest(q) &&
    !/библиотек|стать[июяе]|публикаци|материал|почитать|исследован/.test(q) &&
    actions.some(([, rule]) => rule.test(q))
  )
    return []
  return searchLibrary(query, queryType(q) ?? formats[previous?.id ?? '']).slice(0, 3)
}
export function answer(query: string) {
  return respond(query).text
}
