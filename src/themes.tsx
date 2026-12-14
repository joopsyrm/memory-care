import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { useApp, type Theme } from './state'

const themes = [
  { id: 'sage', title: 'Шалфейное утро', colors: ['#304F46', '#DBE5D6', '#FAF7F2'] },
  { id: 'sunset', title: 'Тёплый закат', colors: ['#9C4F37', '#F3DEC9', '#E4DFEA'] },
  { id: 'night', title: 'Вечер у озера', colors: ['#141F22', '#C4D5BE', '#4D7177'] },
] as const
function Swatch({ theme }: { theme: Theme }) {
  const [a, b, c] = themes.find((t) => t.id === theme)!.colors
  return (
    <span
      aria-hidden="true"
      className="swatch"
      style={{ background: 'linear-gradient(130deg,' + a + ' 43%,' + b + ' 43% 72%,' + c + ' 72%)' }}
    />
  )
}
export function ThemeChooser({
  compact = false,
  captions = true,
}: {
  compact?: boolean
  captions?: boolean
}) {
  const { prefs, change, training } = useApp()
  const current = themes.find((t) => t.id === prefs.theme)!
  const [expanded, toggle] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  function close() {
    toggle(false)
    trigger.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!expanded) return
    const outside = (e: Event) => {
      if (!wrap.current?.contains(e.target as Node)) toggle(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    const selected = list.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')
    selected?.focus({ preventScroll: true })
    selected?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [expanded])
  function navigate(e: KeyboardEvent) {
    if (e.key === 'Escape' && expanded) {
      e.preventDefault()
      e.stopPropagation()
      close()
      return
    }
    if (!['ArrowDown', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    if (compact && training) {
      trigger.current?.click()
      return
    }
    const items = Array.from(list.current?.querySelectorAll('button') ?? [])
    if (!items.length) {
      toggle(true)
      return
    }
    const i = items.indexOf(e.target as HTMLButtonElement)
    const offset = ['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : -1
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? items.length - 1
          : (i + offset + items.length) % items.length
    items[next]?.focus()
  }
  return (
    <div ref={wrap} className={compact ? 'appearance-menu' : 'appearance-set'} onKeyDown={navigate}>
      {compact ? (
        <button
          type="button"
          ref={trigger}
          data-tour="theme"
          className="tool theme-switch"
          aria-label={'Тема оформления · ' + current.title}
          title={'Тема оформления · ' + current.title}
          aria-expanded={expanded}
          aria-controls={expanded ? 'theme-choices' : undefined}
          onClick={() => toggle(!expanded)}
        >
          <Swatch theme={prefs.theme} />
          {captions && (
            <>
              <span className="desktop-caption">Тема</span>
              <ChevronDown className="chevron" aria-hidden="true" />
            </>
          )}
        </button>
      ) : (
        <b>Тема оформления</b>
      )}
      {(!compact || expanded) && (
        <div
          ref={list}
          id={compact ? 'theme-choices' : undefined}
          className="theme-choices"
          role="group"
          aria-label="Тема оформления"
        >
          {themes.map((t) => (
            <button
              type="button"
              key={t.id}
              aria-pressed={t.id === prefs.theme}
              onClick={() => {
                change({ theme: t.id })
                if (compact) close()
              }}
            >
              <Swatch theme={t.id} />
              <span>{t.title}</span>
              {t.id === prefs.theme && <Check aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
