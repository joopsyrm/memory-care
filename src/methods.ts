export const ukrPdf =
  'https://ter-arkhiv.ru/0040-3660/article/viewFile/625303/pdf#page=3&view=FitH&navpanes=0'
export const ukrLicense = 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ru'
export const iqForms = [
  {
    title: 'Краткая форма · 16 вопросов',
    href: 'https://nceph.anu.edu.au/sites/prod.nceph.sca-lws06.anu.edu.au/files/English_short.pdf',
  },
  {
    title: 'Полная форма · 26 вопросов',
    href: 'https://nceph.anu.edu.au/sites/prod.nceph.sca-lws06.anu.edu.au/files/English_long.pdf',
  },
]
export const methods = [
  {
    id: 'ukr7',
    name: 'УКР-7',
    count: '7 вопросов',
    purpose: 'Изменения памяти и мышления за последний год',
    who: 'Для себя',
    url: ukrPdf,
    action: 'Открыть бланк в PDF',
    developer: 'М. А. Морозова, Е. К. Кучерова, Г. Е. Рупчев и А. А. Алексеев',
    goal: 'Помогает описать, какие изменения памяти и мышления человек сам заметил за последний год.',
    age: 'Взрослые старше 18 лет.',
    languages: 'Русский.',
    duration: 'без таймера',
    conditions: 'Вспомните последний год и выберите «Да» или «Нет» для каждого утверждения.',
    limits: 'Ответы отражают собственные наблюдения человека за последний год.',
    source: 'https://ter-arkhiv.ru/0040-3660/article/view/625303',
  },
  {
    id: 'cfq2',
    name: 'CFQ 2.0',
    count: '13 вопросов',
    purpose: 'Забывчивость и рассеянность в повседневной жизни',
    who: 'Для себя',
    url: 'https://mental-health-journal.ru/archive/2025/02/',
    action: 'Открыть описание русской версии',
    developer: 'Стефани Гудхью и Марк Эдвардс. Русская адаптация — И. Д. Горнушенков и И. В. Плужников.',
    goal: 'Помогает описать, как часто в обычных делах возникают забывчивость, рассеянность и ошибки внимания.',
    age: 'Взрослые.',
    languages: 'Русский, 13 вопросов. Английский оригинал содержит 15.',
    duration: 'без таймера',
    conditions: 'Укажите, как часто случаются описанные ситуации.',
    limits:
      'Учитывается частота повседневных затруднений. У русской и английской форм разное число вопросов.',
    source: 'https://openresearch-repository.anu.edu.au/items/b66f7f8f-6e5b-4297-bbef-45d68a86d76e',
  },
  {
    id: 'ad8',
    name: 'AD8',
    count: '8 вопросов',
    purpose: 'Изменения памяти и самостоятельности близкого человека',
    who: 'Для близких',
    url: 'https://alz.org/getmedia/6e7291bf-4ac8-40ed-a148-824d4591ed7e/ad8-dementia-screening.pdf',
    action: 'Открыть английский бланк AD8',
    developer: 'Джеймс Гэлвин и коллеги, Вашингтонский университет в Сент-Луисе',
    goal: 'Помогает близкому описать изменения памяти, ориентировки и способности справляться с привычными делами.',
    age: 'Изменения у пожилого человека описывает близкий.',
    languages: 'Русский. Оригинал на английском.',
    duration: 'без таймера',
    conditions:
      'Отвечает тот, кто хорошо знаком с повседневной жизнью человека. Заранее обсудите его согласие.',
    limits: 'На ответы влияет то, как часто близкий видит человека и какие ситуации ему знакомы.',
    source: 'https://pubmed.ncbi.nlm.nih.gov/16116116/',
  },
  {
    id: 'iqcode',
    name: 'IQCODE',
    count: '16 или 26 вопросов',
    purpose: 'Изменения повседневных навыков близкого за 10 лет',
    who: 'Для близких',
    url: 'https://nceph.anu.edu.au/research/tools-resources/informant-questionnaire-cognitive-decline-elderly',
    action: 'Все формы IQCODE',
    developer: 'Энтони Джорм и коллеги, Австралийский национальный университет',
    goal: 'Позволяет человеку, который давно знает близкого, описать изменения его памяти и повседневных навыков.',
    age: 'Пожилые люди. На вопросы отвечает близкий.',
    languages: 'Русский. Оригинал на английском.',
    duration: 'без таймера',
    conditions:
      'Отвечает тот, кто может сравнить привычные навыки человека сейчас и десять лет назад. Заранее обсудите его согласие.',
    limits:
      'Краткая и полная формы учитываются отдельно. Среднее вычисляется по всем ответам выбранной формы.',
    source: 'https://pubmed.ncbi.nlm.nih.gov/8208879/',
  },
  {
    id: 'sage',
    name: 'SAGE',
    count: '12 этапов',
    purpose: 'Задания на память и мышление для обсуждения с врачом',
    who: 'Для себя',
    url: 'https://wexnermedical.osu.edu/brain-spine-neuro/memory-disorders/sage',
    action: 'Перейти к бланкам SAGE',
    developer: 'Доктор Дуглас Шарре и команда Медицинского центра Векснера Университета штата Огайо',
    goal: 'Помогает врачу оценить память, мышление и ориентировку и решить, нужно ли дальнейшее обследование.',
    age: 'В исходном исследовании участвовали люди от 60 лет.',
    languages: 'Русский перевод британской формы 1.',
    duration: 'обычно 10–15 минут',
    conditions:
      'Выполните задания самостоятельно, без часов и календаря. Для рисунков подойдёт сенсорный экран или мышь.',
    limits:
      'В оригинале задания выполняются на бумаге. В экранной версии можно просмотреть ответы и рисунки. Оценку проводит специалист.',
    source: 'https://pubmed.ncbi.nlm.nih.gov/20220323/',
  },
] as const
export const ad8Terms = 'https://otm.wustl.edu/washu-innovations/tools/ad8-licensing/'
export const sageForm =
  'https://wexnermedical.osu.edu/-/media/files/wexnermedical/patient-care/healthcare-services/brain-spine-neuro/memory-disorders/sage/forms/sage-form-1-uk_2021.pdf?hash=3043D3BF68696E520429FEF895167FD3C3DFE898&la=en'
