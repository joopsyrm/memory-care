import { useLayoutEffect, useState, type RefObject } from 'react'

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max))
const px = (n: number) => Math.round(n) + 'px'
const interactive =
  'a[href],button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),summary,[tabindex="0"]'

// Make only siblings inert, never an ancestor of the highlighted control.
function isolate(scene: HTMLElement, target: HTMLElement | null) {
  const muted: HTMLElement[] = []
  function mute(el: Element) {
    if (el instanceof HTMLElement && !el.inert) {
      el.inert = true
      muted.push(el)
    }
  }
  if (!target) mute(scene)
  for (let node = target; node && node !== scene; node = node.parentElement) {
    for (const el of node.parentElement?.children ?? []) if (el !== node) mute(el)
  }
  return () =>
    muted.forEach((el) => {
      el.inert = false
    })
}
export function useSpotlight(
  id: string,
  panelRef: RefObject<HTMLElement | null>,
  ringRef: RefObject<HTMLDivElement | null>,
  exit: () => void,
) {
  const [absent, missing] = useState(false)
  useLayoutEffect(() => {
    const scene = document.querySelector<HTMLElement>('.tour-scene')!
    const panel = panelRef.current!,
      ring = ringRef.current!
    const target = scene.querySelector<HTMLElement>('[data-tour="' + id + '"]')
    const section = target?.closest('details')
    if (section) section.open = true
    const release = isolate(scene, target)
    const root = document.documentElement
    const viewport = window.visualViewport
    const header = scene.querySelector('header')!
    const head = panel.querySelector<HTMLElement>('.tour-head')!
    const insideHeader = !!target && header.contains(target)
    let disposed = false
    let frame = 0
    let first = true
    let stacked = false
    let lastSize = ''
    let naturalWidth = 0
    let naturalHeight = 0
    let scrollMin = 0
    let scrollMax = 0
    const resize = () => {
      if (disposed || frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        layout()
      })
    }
    // A tall practice and its instructions share one scroll range. No layout reads
    // or style updates are necessary while the user scrolls inside this range.
    function scroll() {
      if (!stacked || disposed || !target || document.querySelector('dialog[open]')) return
      const y = clamp(scrollY, scrollMin, scrollMax)
      if (Math.abs(scrollY - y) > 1) window.scrollTo({ top: y, behavior: 'instant' })
    }
    function layout() {
      const h = viewport?.height ?? innerHeight
      const w = viewport?.width ?? innerWidth
      const origin = viewport?.offsetTop ?? 0
      const left = viewport?.offsetLeft ?? 0
      const gap = 22
      const mobile = w <= 760
      const size = [w, root.style.fontSize].join('/')
      const changed = size !== lastSize
      const wasStacked = stacked
      if (changed) {
        lastSize = size
        panel.style.setProperty('--viewport-width', px(w))
        panel.classList.toggle('docked', mobile)
        panel.classList.remove('stacked')
      }
      // Measure the undocked panel once. Its stacked size may be different, so
      // using that as the breakpoint would flip layouts on every ResizeObserver tick.
      if (changed || !stacked) {
        naturalWidth = panel.offsetWidth
        naturalHeight = panel.offsetHeight
      }
      const bounds = target?.getBoundingClientRect()
      const available = !!target?.isConnected && !!bounds?.width && !!bounds.height
      missing(!available)
      const fixedHeader = getComputedStyle(header).position === 'sticky'
      const sticky = !insideHeader && fixedHeader ? header.offsetHeight : 0
      const right = !mobile && !!bounds && w + left - bounds.right >= naturalWidth + gap + 14
      const beside = right || (!mobile && !!bounds && bounds.left - left >= naturalWidth + gap + 14)
      const space = h - sticky
      const targetHeight = bounds?.height ?? 0
      const headerNeedsRoom =
        insideHeader &&
        fixedHeader &&
        !mobile &&
        !beside &&
        header.offsetHeight + gap + naturalHeight + 12 > h
      stacked =
        headerNeedsRoom ||
        naturalHeight + 42 > h ||
        (beside ? targetHeight + 40 > space : naturalHeight + targetHeight + gap + 36 > space)
      panel.classList.toggle('stacked', stacked)
      root.classList.toggle('tour-lock', !stacked)
      root.classList.toggle('tour-scroll', stacked)
      const bar = stacked ? head.offsetHeight + 14 : 0
      const pw = panel.offsetWidth
      const ph = panel.offsetHeight
      scene.style.paddingTop = px(bar)
      scene.style.paddingBottom = px(h + ph + gap * 2)
      scene.style.setProperty('--tour-clear', px(bar + 12))
      head.style.setProperty('--tour-top', px(origin))
      if (!target || !available) {
        ring.hidden = true
        panel.dataset.point = ''
        panel.style.left = px(left + (w - pw) / 2)
        panel.style.top = px((stacked ? scrollY + bar : 0) + origin + Math.max(0, (h - ph) / 2))
        return
      }
      ring.hidden = false
      const rect = target.getBoundingClientRect()
      const top = origin + (stacked ? bar : sticky) + 12
      const bottom = origin + h - 12
      const above =
        !insideHeader &&
        !mobile &&
        !beside &&
        !stacked &&
        rect.top - top >= ph + gap &&
        bottom - rect.bottom < ph + gap
      const low = top + (above ? ph + gap : 0)
      const high = bottom - (!above && !stacked && !beside ? ph + gap : 0)
      const pinned = insideHeader && !stacked && fixedHeader
      const pageTop = rect.top + (pinned ? 0 : scrollY)
      const pageBottom = pageTop + rect.height
      scrollMin = Math.max(0, pageTop - top)
      scrollMax = Math.max(scrollMin, pageBottom + gap + ph + 12 - bottom)
      const nextY = stacked
        ? first || !wasStacked || changed
          ? scrollMin
          : clamp(scrollY, scrollMin, scrollMax)
        : pinned
          ? 0
          : Math.max(0, pageTop - clamp(insideHeader ? pageTop : rect.top, low, high - rect.height))
      const delta = nextY - scrollY
      const cx = rect.left + rect.width / 2
      const cy = pageTop + rect.height / 2 - nextY
      const outline = 5
      const pad = Math.max(0, Math.min(outline, rect.left - 2, innerWidth - rect.right - 2))
      const radius = Math.min(25, (parseFloat(getComputedStyle(target).borderRadius) || 12) + 5)
      // Only a sticky toolbar needs viewport coordinates. The other targets
      // and the spotlight travel together during touch and keyboard scrolling.
      Object.assign(ring.style, {
        position: pinned ? 'fixed' : 'absolute',
        width: px(rect.width + 2 * pad),
        height: px(rect.height + 2 * outline),
        left: px(rect.left - pad + (pinned ? 0 : scrollX)),
        top: px((pinned ? rect.top : pageTop) - outline),
        borderRadius: px(radius),
      })
      let x = clamp(cx - pw / 2, left + 12, left + w - pw - 12)
      let y = pageBottom + gap
      let point = 'top'
      if (stacked) {
        x = left + (w - pw) / 2
      } else if (mobile) {
        x = left
        y = origin + h - ph
      } else if (beside) {
        point = right ? 'left' : 'right'
        x = right ? rect.right + gap : rect.left - gap - pw
        y = clamp(cy - ph / 2, origin + 14, bottom - ph)
      } else if (above) {
        y = pageTop - gap - ph
        point = 'bottom'
      }
      panel.dataset.point = point
      panel.style.left = px(x)
      panel.style.top = px(y)
      panel.style.setProperty('--pin-x', px(clamp(cx - x, 24, pw - 24)))
      panel.style.setProperty('--pin-y', px(clamp(cy - y, 24, ph - 24)))
      // Place both zones before paint. A second animated scroll here would put
      // the new target behind the hint and race a rapid Back/Next press.
      if (Math.abs(delta) > 1) window.scrollTo({ top: nextY, behavior: 'instant' })
      first = false
    }
    function key(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]')) return
      if (e.key === 'Escape') {
        e.preventDefault()
        exit()
        return
      }
      if (
        e.key === ' ' &&
        document.activeElement instanceof HTMLAnchorElement &&
        target?.contains(document.activeElement)
      ) {
        e.preventDefault()
        document.activeElement.click()
        return
      }
      if (e.key !== 'Tab') return
      const controls = (node: HTMLElement) =>
        [
          ...(node.matches(interactive) ? [node] : []),
          ...node.querySelectorAll<HTMLElement>(interactive),
        ].filter((el) => el.getClientRects().length && !el.closest('[inert]'))
      const list = [...(target ? controls(target) : []), ...controls(panel)]
      if (!list.length) return
      const prev = list.indexOf(document.activeElement as HTMLElement)
      const index =
        prev === -1
          ? e.shiftKey
            ? list.length - 1
            : 0
          : (prev + (e.shiftKey ? -1 : 1) + list.length) % list.length
      e.preventDefault()
      const el = list[index]
      el.focus({ preventScroll: true })
      const b = el.getBoundingClientRect()
      if (
        panel.classList.contains('stacked') &&
        !head.contains(el) &&
        (b.top < head.getBoundingClientRect().bottom + 4 || b.bottom > innerHeight - 8)
      )
        el.scrollIntoView({ block: 'center' })
    }
    // Measure practice changes before paint. Waiting for the next resize frame
    // would leave the old outline on a newly expanded result or report.
    layout()
    panel.focus({ preventScroll: true })
    const practice = new MutationObserver(() => {
      if (!disposed && !document.querySelector('dialog[open]')) layout()
    })
    if (target) practice.observe(target, { subtree: true, childList: true, attributeFilter: ['open'] })
    const observer = new ResizeObserver(resize)
    for (const el of [target, scene, header, panel, head]) if (el) observer.observe(el)
    document.fonts.ready.then(resize)
    document.addEventListener('keydown', key, true)
    window.addEventListener('resize', resize)
    viewport?.addEventListener('resize', resize)
    viewport?.addEventListener('scroll', resize)
    window.addEventListener('scroll', scroll)
    return () => {
      disposed = true
      practice.disconnect()
      observer.disconnect()
      if (frame) cancelAnimationFrame(frame)
      release()
      document.removeEventListener('keydown', key, true)
      window.removeEventListener('resize', resize)
      viewport?.removeEventListener('resize', resize)
      viewport?.removeEventListener('scroll', resize)
      window.removeEventListener('scroll', scroll)
      root.classList.remove('tour-lock', 'tour-scroll')
      scene.style.removeProperty('padding-top')
      scene.style.removeProperty('padding-bottom')
      scene.style.removeProperty('--tour-clear')
      window.speechSynthesis?.cancel()
    }
  }, [id])
  return absent
}
