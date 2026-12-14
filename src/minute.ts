// A local calendar day, mapped to UTC only for counting dates across DST changes.
const cycle = ['words', 'odd', 'pairs'] as const
export type Game = (typeof cycle)[number]
export function gameForDay(date: string): Game {
  const day = Date.parse(date + 'T00:00:00Z') / 86400000
  return cycle[((day % cycle.length) + cycle.length) % cycle.length]
}

export const games = {
  words: {
    title: 'Запомните слова',
    instruction: 'Прочитайте слова, затем найдите их в общем списке.',
    choices: ['2 из 6 слов', '3 из 10 слов', '4 из 12 слов'],
    finish: 'Вы нашли все слова, которые были в начале игры.',
  },
  odd: {
    title: 'Найдите отличие',
    instruction: 'Один рисунок отличается от остальных. Найдите его и нажмите на него.',
    choices: ['9 рисунков', '16 рисунков', '25 рисунков'],
    finish: 'Вы нашли рисунок, который отличается от остальных.',
  },
  pairs: {
    title: 'Найдите пары',
    instruction:
      'Открывайте по две карточки и ищите одинаковые растения. Найденные пары останутся открытыми.',
    choices: ['2 пары', '4 пары', '6 пар'],
    finish: 'Вы нашли пару для каждой карточки.',
  },
}

const words = [
  'Берег',
  'Чайник',
  'Ива',
  'Книга',
  'Мост',
  'Маяк',
  'Ветер',
  'Вишня',
  'Ручей',
  'Облако',
  'Зонт',
  'Луна',
  'Перо',
  'Парус',
  'Ключ',
  'Мята',
  'Скала',
  'Солнце',
  'Туман',
  'Груша',
  'Камень',
  'Фонарь',
  'Кофе',
  'Дуб',
  'Тропа',
  'Чайка',
  'Роса',
  'Письмо',
  'Ракушка',
  'Лес',
  'Окно',
  'Шарф',
]

function shuffled<T>(items: readonly T[]) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
export function wordRound(level: number) {
  const list = shuffled(words).slice(0, [6, 10, 12][level])
  const targets = list.slice(0, level + 2)
  return { targets, options: shuffled(list) }
}
export function pairRound(level: number) {
  // The two round-leaf plants have similar silhouettes. Keep them apart on smaller boards.
  const leaves = shuffled([0, 5])
  const subset = shuffled([leaves[0], 1, 2, 3, 4]).slice(0, 2 * (level + 1))
  if (level === 2) subset.push(leaves[1])
  return shuffled([...subset, ...subset])
}
export function oddRound(level: number, kinds: number) {
  const side = level + 3
  const [common, other] = shuffled(Array.from({ length: kinds }, (_, i) => i))
  return { side, common, other, target: Math.floor(Math.random() * side * side) }
}
