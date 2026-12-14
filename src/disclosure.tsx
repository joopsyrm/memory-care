import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'

type Props = {
  label: ReactNode
  children: ReactNode
  className?: string
  name?: string
}

// Opening a different recommendation also collapses the preceding one.
// Wait for that layout change before checking where the tapped summary landed.
async function keepTopicVisible(section: HTMLDetailsElement) {
  const summary = section.querySelector('summary')
  if (!summary || !section.open) return
  await new Promise<void>((ready) => requestAnimationFrame(() => ready()))
  const animations = section.parentElement?.getAnimations?.({ subtree: true }) ?? []
  await Promise.allSettled(
    animations.filter((a) => a.effect?.getTiming().iterations === 1).map((a) => a.finished),
  )
  if (!section.isConnected || !section.open) return
  const header = document.querySelector('header')
  const top =
    header && getComputedStyle(header).position === 'sticky' ? header.getBoundingClientRect().bottom : 0
  const rect = summary.getBoundingClientRect()
  if (rect.top < top || rect.bottom > window.innerHeight - 80) {
    window.scrollBy(0, rect.top - top - 12)
  }
}

// Native details keep the expanded state and keyboard interaction in sync.
export function Disclosure({ label, children, className = '', name }: Props) {
  return (
    <details
      className={`disclosure ${className}`.trim()}
      name={name}
      onToggle={name ? (event) => void keepTopicVisible(event.currentTarget) : undefined}
    >
      <summary>
        <span className="fold-label">{label}</span>
        <span className="fold-action" aria-hidden="true">
          <span className="fold-show">Показать</span>
          <span className="fold-hide">Скрыть</span>
          <ChevronDown />
        </span>
      </summary>
      <div className="fold-body">
        <div className="fold-inner">{children}</div>
      </div>
    </details>
  )
}
