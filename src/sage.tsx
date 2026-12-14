import { useRef, useState, type PointerEvent, type KeyboardEvent } from 'react'
import { Undo2, Eraser } from 'lucide-react'
import { Disclosure } from './disclosure'
import type { TestAnswer } from './state'
import first from './art/form1-a.jpg'
import second from './art/form1-b.jpg'
import cube from './art/form1-copy.jpg'

export const tasks = [
  'Сегодняшняя дата',
  'Названия предметов',
  'Что общего?',
  'Монеты',
  'Сдача',
  'Инструкция на память',
  'Копирование фигуры',
  'Циферблат',
  'Названия животных',
  'Чередование цифр и букв',
  'Задача с отрезками',
  'Последняя строка',
]
export type SageResponse = {
  words: string[]
  drawing: string[]
  path: number[]
  segments: number[]
  skip: boolean
}
export const blank = (): SageResponse => ({
  words: [],
  drawing: [],
  path: [],
  segments: [],
  skip: false,
})
export function completeTask(i: number, a: SageResponse) {
  if (a.skip) return true
  switch (i) {
    case 0:
    case 2:
    case 3:
    case 4:
    case 11:
      return !!a.words[0]?.trim()
    case 1:
      return !!a.words[0]?.trim() && !!a.words[1]?.trim()
    case 5:
      return a.words[0] === 'Да'
    case 6:
    case 7:
      return a.drawing.length > 0
    case 8:
      return a.words.some((w) => w.trim())
    case 9:
      return a.path.length === 12
    case 10:
      return a.segments.length === 4 && a.drawing.length > 0
    default:
      return false
  }
}
export function collectSage(fields: SageResponse[]) {
  if (!tasks.every((_, i) => fields[i] && completeTask(i, fields[i]))) return
  const responses: TestAnswer[] = tasks.map((title, i) => {
    const a = fields[i]
    if (a.skip) return { title, answer: 'Пропущено' }
    if (i === 5) return { title, answer: 'Инструкция прочитана' }
    if (i === 9) return { title, path: a.path, answer: a.path.map((p) => labels[p]).join(' → ') }
    if ([6, 7, 10].includes(i))
      return {
        title,
        drawing: a.drawing,
        segments: i === 10 ? a.segments : undefined,
        answer: i === 10 ? 'Отмеченные отрезки и рисунок' : 'Рисунок',
      }
    const filled = a.words.filter((w) => w?.trim())
    return {
      title,
      answer: filled.join(i === 8 ? ', ' : ' / '),
      filledFields: i === 8 ? filled.length : undefined,
    }
  })
  const skipped = fields.filter((f) => f.skip).length
  return {
    responses,
    raw: skipped
      ? 'Пройдено этапов — ' + (12 - skipped) + ' из 12. Пропущено — ' + skipped + '.'
      : 'Все 12 этапов пройдены. Ответы и рисунки доступны для просмотра.',
  }
}
type Point = [number, number]
const labels = ['1', 'А', '2', 'Б', '3', 'В', '4', 'Г', '5', 'Д', '6', 'Е']
const centres: Point[] = [
  [50, 43],
  [158, 65],
  [71, 154],
  [228, 146],
  [118, 271],
  [275, 253],
  [260, 50],
  [345, 154],
  [376, 302],
  [548, 287],
  [502, 58],
  [463, 198],
]
const sample: Point[] = [
  [38, 64],
  [169, 32],
  [302, 60],
  [116, 76],
  [436, 107],
  [557, 26],
]
function Trail({
  path,
  onChange,
  example = false,
}: {
  path: number[]
  onChange?: (p: number[]) => void
  example?: boolean
}) {
  const points = example ? sample : centres
  const clicked = (p: number) => {
    if (!onChange) return
    if (path[path.length - 1] === p) onChange(path.slice(0, -1))
    else if (!path.includes(p)) onChange([...path, p])
  }
  return (
    <div className="trail">
      <svg
        className="task-diagram"
        viewBox={example ? '0 0 596 138' : '0 0 596 348'}
        aria-label={example ? 'Пример последовательности от 1 до В' : 'Соединение кругов'}
        role={onChange ? 'group' : 'img'}
      >
        <polyline
          stroke="currentColor"
          fill="none"
          strokeWidth="3"
          points={path.map((p) => points[p].join(',')).join(' ')}
        />
        {points.map(([x, y], i) => {
          const selected = path.includes(i)
          return (
            <g
              key={i}
              className={onChange ? 'trail-node' : ''}
              role={onChange ? 'button' : undefined}
              tabIndex={onChange ? 0 : undefined}
              aria-label={onChange ? 'Круг ' + labels[i] : undefined}
              aria-pressed={onChange ? selected : undefined}
              onClick={() => clicked(i)}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault()
                  clicked(i)
                }
              }}
            >
              <circle
                cx={x}
                cy={y}
                r={example ? 23 : 26}
                fill={selected ? 'var(--navy)' : 'var(--panel)'}
                stroke="currentColor"
                strokeWidth="2"
              />
              <text
                x={x}
                y={y + 9}
                textAnchor="middle"
                fill={selected ? 'var(--btntext)' : 'var(--navy)'}
                stroke="none"
                fontSize="27"
                fontWeight="500"
              >
                {labels[i]}
              </text>
            </g>
          )
        })}
      </svg>
      {onChange && (
        <>
          <p className="trail-status" role="status">
            {path.length ? path.map((i) => labels[i]).join(' → ') : 'Пока ничего не выбрано'}
          </p>
          <UndoControls
            disabled={!path.length}
            undo={() => onChange(path.slice(0, -1))}
            reset={() => onChange([])}
          />
        </>
      )}
    </div>
  )
}
function UndoControls({
  disabled,
  undo,
  reset,
}: {
  disabled: boolean
  undo: () => void
  reset: () => void
}) {
  return (
    <div className="row">
      <button type="button" className="btn outline" disabled={disabled} onClick={undo}>
        <Undo2 />
        Отменить шаг
      </button>
      <button type="button" className="btn outline" disabled={disabled} onClick={reset}>
        <Eraser />
        Очистить
      </button>
    </div>
  )
}
function Sketch({ drawing, onChange }: { drawing: string[]; onChange?: (d: string[]) => void }) {
  const mark = useRef<string>('')
  const [preview, setPreview] = useState('')
  const [pointer, cursor] = useState<Point>([240, 165])
  const [pen, press] = useState(false)
  const owner = useRef<number | null>(null)
  const point = (e: PointerEvent<SVGSVGElement>): Point => {
    const bounds = e.currentTarget.getBoundingClientRect()
    return [
      Math.max(0, Math.min(480, Math.round(((e.clientX - bounds.left) / bounds.width) * 480))),
      Math.max(0, Math.min(330, Math.round(((e.clientY - bounds.top) / bounds.height) * 330))),
    ]
  }
  function ink(p: Point, first = false) {
    const xy = p.join(' ')
    mark.current = first ? 'M' + xy + ' L' + xy + ' l0.1 0' : mark.current + ' L' + xy
    setPreview(mark.current)
  }
  function finish() {
    if (mark.current && onChange) onChange([...drawing, mark.current])
    mark.current = ''
    setPreview('')
    press(false)
    owner.current = null
  }
  function key(e: KeyboardEvent<SVGSVGElement>) {
    if (!onChange) return
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      if (e.repeat) return
      if (pen) finish()
      else {
        press(true)
        ink(pointer, true)
      }
      return
    }
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    const step = e.shiftKey ? 2 : 10
    const p: Point = [
      Math.min(
        480,
        Math.max(0, pointer[0] + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0)),
      ),
      Math.min(
        330,
        Math.max(0, pointer[1] + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0)),
      ),
    ]
    cursor(p)
    if (pen) ink(p)
  }
  return (
    <div className="sketch">
      <svg
        className={'task-diagram ' + (onChange ? 'sketch-pad' : '')}
        role={onChange ? 'application' : 'img'}
        aria-label={
          onChange
            ? 'Поле для рисования. Стрелки перемещают перо, пробел начинает или завершает линию.'
            : 'Ваш рисунок'
        }
        viewBox="0 0 480 330"
        tabIndex={onChange ? 0 : undefined}
        onKeyDown={key}
        onBlur={() => {
          if (pen) finish()
        }}
        onPointerDown={(e) => {
          if (!onChange || owner.current !== null || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          owner.current = e.pointerId
          ink(point(e), true)
        }}
        onPointerMove={(e) => {
          if (owner.current === e.pointerId) ink(point(e))
        }}
        onPointerUp={(e) => {
          if (owner.current === e.pointerId) finish()
        }}
        onPointerCancel={(e) => {
          if (owner.current === e.pointerId) finish()
        }}
      >
        {[...drawing, preview].map((d, i) =>
          d ? (
            <path
              key={i}
              d={d}
              stroke="currentColor"
              fill="none"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null,
        )}
        {onChange && (
          <circle
            className="pen-cursor"
            cx={pointer[0]}
            cy={pointer[1]}
            r="6"
            fill={pen ? 'currentColor' : 'none'}
            stroke="currentColor"
          />
        )}
      </svg>
      {onChange && (
        <>
          <UndoControls
            disabled={!drawing.length}
            undo={() => onChange(drawing.slice(0, -1))}
            reset={() => onChange([])}
          />
          <Disclosure label="Как рисовать с клавиатуры">
            <p>
              Перейдите в поле клавишей Tab. Перемещайте перо стрелками. Пробел начинает и завершает
              линию. Для короткого шага удерживайте Shift.
            </p>
          </Disclosure>
        </>
      )}
    </div>
  )
}
const segments = [
  [42, 142, 102, 142],
  [112, 152, 112, 212],
  [102, 222, 42, 222],
  [32, 212, 32, 152],
  [122, 62, 182, 62],
  [192, 72, 192, 132],
  [182, 142, 122, 142],
  [112, 132, 112, 72],
  [117, 49, 143, 6],
  [162, 6, 187, 49],
  [205, 68, 248, 94],
  [248, 111, 205, 136],
]
const lineNames = [
  'верх нижнего квадрата',
  'правая сторона нижнего квадрата',
  'низ нижнего квадрата',
  'левая сторона нижнего квадрата',
  'верх второго квадрата',
  'правая сторона второго квадрата',
  'низ второго квадрата',
  'левая сторона второго квадрата',
  'слева над квадратом',
  'справа над квадратом',
  'сверху справа от квадрата',
  'снизу справа от квадрата',
]
function Puzzle({ selected, change }: { selected: number[]; change?: (s: number[]) => void }) {
  function select(i: number) {
    if (!change) return
    if (selected.includes(i)) change(selected.filter((x) => x !== i))
    else if (selected.length < 4) change([...selected, i])
  }
  return (
    <svg
      className="task-diagram puzzle"
      viewBox="-12 -24 306 280"
      role={change ? 'group' : 'img'}
      aria-label="Два квадрата и два треугольника"
    >
      {segments.map(([x, y, u, v], i) => {
        const a = (x + u) / 2,
          b = (y + v) / 2
        return (
          <g
            key={i}
            tabIndex={change ? 0 : undefined}
            role={change ? 'button' : undefined}
            aria-label={change ? 'Отрезок ' + (i + 1) + ', ' + lineNames[i] : undefined}
            aria-pressed={change ? selected.includes(i) : undefined}
            onClick={() => select(i)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                select(i)
              }
            }}
          >
            {change && (
              <rect
                x={a - Math.hypot(u - x, v - y) / 2}
                y={b - 20}
                width={Math.hypot(u - x, v - y)}
                height={40}
                transform={
                  'rotate(' + (Math.atan2(v - y, u - x) * 180) / Math.PI + ' ' + a + ' ' + b + ')'
                }
                rx="8"
                fill="transparent"
              />
            )}
            <line
              x1={x}
              y1={y}
              x2={u}
              y2={v}
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {selected.includes(i) && (
              <path
                d={'M' + (a - 10) + ' ' + (b - 10) + 'l20 20m0 -20l-20 20'}
                stroke="var(--steel)"
                strokeWidth="4"
              />
            )}
          </g>
        )
      })}
    </svg>
  )
}
function MatchExample() {
  return (
    <figure className="line-example">
      <figcaption>
        Пример. Если перенести две отмеченные стороны треугольника, получатся два квадрата.
      </figcaption>
      <svg
        className="task-diagram"
        viewBox="0 0 372 112"
        role="img"
        aria-label="В примере две наклонные стороны переносят на свободные стороны второго квадрата."
      >
        <path
          d="M12 58h44m-43 7 19 34m5 0 19-34M64 57h44m7-5V10M64 4h44M58 10v42M162 55h40m-11-11 11 11-11 11M248 22h45m6 6v44m-6 6h-45m56 0h44m6-6V28m-6-6h-44M242 28v44"
          fill="none"
          strokeWidth="3"
          stroke="currentColor"
        />
        <path
          d="M14 74l18 13m-18 0 18-13m6 0 18 13m-18 0 18-13M248 22h45M242 28v44"
          fill="none"
          strokeWidth="4"
          stroke="var(--gold)"
        />
      </svg>
    </figure>
  )
}
export function ResponsePicture({ response: r }: { response: TestAnswer }) {
  return (
    <>
      {r.path && <Trail path={r.path} />}
      {r.segments && <Puzzle selected={r.segments} />}
      {r.drawing && <Sketch drawing={r.drawing} />}
    </>
  )
}
export function SageTask({
  index: i,
  value: v,
  update,
}: {
  index: number
  value: SageResponse
  update: (s: SageResponse) => void
}) {
  const set = (patch: Partial<SageResponse>) => update({ ...v, ...patch, skip: false })
  const field = (i: number, label: string, limit = 120) => (
    <label className="field" key={i}>
      {label}
      <input
        type="text"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={v.words[i] ?? ''}
        maxLength={limit}
        onChange={(e) => {
          const words = v.words.slice()
          words[i] = e.target.value
          set({ words })
        }}
      />
    </label>
  )
  const sketch = <Sketch drawing={v.drawing} onChange={(drawing) => set({ drawing })} />
  switch (i) {
    case 0:
      return (
        <>
          <p>Укажите сегодняшнюю дату по памяти. Не пользуйтесь календарём или часами.</p>
          {field(0, 'Число, месяц и год', 38)}
        </>
      )
    case 1:
      return (
        <>
          <p>Что изображено на каждой картинке? Можно не беспокоиться о правописании.</p>
          <div className="twocol">
            {[first, second].map((src, i) => (
              <div className="flow tight" key={src}>
                <img className="naming-art" src={src} alt={'Рисунок для называния ' + (i + 1)} />
                {field(i, 'Рисунок ' + (i + 1))}
              </div>
            ))}
          </div>
        </>
      )
    case 2:
      return (
        <>
          <p>Чем похожи наручные часы и линейка?</p>
          {field(0, 'Что их объединяет?', 240)}
        </>
      )
    case 3:
      return (
        <>
          <p>Сколько монет по 20 пенсов составят 2 фунта 40 пенсов?</p>
          {field(0, 'Количество монет', 32)}
        </>
      )
    case 4:
      return (
        <>
          <p>Покупки стоят 13 фунтов 40 пенсов. Вы платите 20 фунтов. Какую сумму вам вернут?</p>
          {field(0, 'Сумма сдачи', 50)}
        </>
      )
    case 5:
      return (
        <>
          <p>
            Запомните указание. Только в самом конце, когда все задания будут выполнены, впишите в
            последнюю строку фразу «Я закончил».
          </p>
          <label className="check">
            <input
              type="checkbox"
              checked={v.words[0] === 'Да'}
              onChange={(e) => set({ words: [e.target.checked ? 'Да' : ''] })}
            />
            Инструкция прочитана
          </label>
        </>
      )
    case 6:
      return (
        <>
          <p>Перерисуйте фигуру по образцу в свободном поле.</p>
          <img src={cube} className="copy-art" alt="Образец для копирования" />
          {sketch}
        </>
      )
    case 7:
      return (
        <>
          <p>
            Нарисуйте большой циферблат со всеми числами. Покажите стрелками пять минут двенадцатого.
            Отметьте длинную стрелку буквой «Д», короткую — «К».
          </p>
          {sketch}
        </>
      )
    case 8:
      return (
        <>
          <p>
            Назовите 12 разных животных. Впишите по одному названию в каждое поле. Правописание не
            оценивается.
          </p>
          <div className="animal-grid">
            {Array.from({ length: 12 }, (_, i) => field(i, 'Животное ' + (i + 1), 50))}
          </div>
          <p role="status">Заполнено {v.words.filter((w) => w?.trim()).length} из 12</p>
        </>
      )
    case 9:
      return (
        <>
          <p>В примере показано, как чередовать числа и буквы.</p>
          <Trail example path={[0, 1, 2, 3, 4, 5]} />
          <p>
            Соедините все круги по порядку, чередуя числа и буквы. Начните с 1 и закончите буквой Е.
            Нажимайте на круги по очереди.
          </p>
          <Trail path={v.path} onChange={(path) => set({ path })} />
        </>
      )
    case 10:
      return (
        <>
          <MatchExample />
          <p>
            Из двух квадратов и двух треугольников составьте четыре квадрата. Нажмите на четыре отрезка,
            которые нужно переложить. Нарисуйте итоговую фигуру без лишних линий и треугольников.
          </p>
          <Puzzle selected={v.segments} change={(segments) => set({ segments })} />
          <p role="status">
            Выбрано отрезков — {v.segments.length} из 4. Повторное нажатие снимает отметку.
          </p>
          {sketch}
        </>
      )
    default:
      return <>{field(0, 'Вы закончили?')}</>
  }
}
