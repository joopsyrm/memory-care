export type Locale = 'ru' | 'en' | 'lv'
const ru = {
  brand: 'Сохранность памяти',
  pages: {
    welcome: 'Знакомство с проектом',
    home: 'Главная',
    memory: 'Проверить память',
    risk: 'Факторы риска',
    prepare: 'Подготовка',
    results: 'Результаты',
    tips: 'Рекомендации',
    history: 'История',
    library: 'Библиотека',
    family: 'Для близких',
    help: 'Помощь',
    about: 'О проекте',
    privacy: 'Конфиденциальность',
    settings: 'Настройки вида',
    chat: 'Чат с помощником',
    hotlines: 'Горячие линии',
    clinics: 'Клиники Санкт-Петербурга',
    diary: 'Дневник',
    add: 'Добавить результат',
  },
  modes: {
    guide: {
      title: 'Простой',
      desc: 'Крупный текст, пошаговые подсказки и озвучивание инструкций',
    },
    standard: { title: 'Стандартный', desc: 'Проверка памяти, рекомендации, личный план и история результатов' },
    advanced: { title: 'Расширенный', desc: 'Все возможности, графики, дневник и научные материалы' },
  },
  notice: 'Тестирование не заменяет консультацию врача и не позволяет установить диагноз.',
}
export type Page = keyof typeof ru.pages
export type Mode = keyof typeof ru.modes
type Dictionary = typeof ru
const catalog: Partial<Record<Locale, Dictionary>> = { ru }
export function translate(lang: Locale = 'ru') {
  return catalog[lang] ?? ru
}
export const t = translate()
export const modes = Object.keys(t.modes) as Mode[]
export const pages = Object.keys(t.pages) as Page[]
