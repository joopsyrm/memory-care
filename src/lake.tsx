import { useEffect, useRef, useState } from 'react'
import { useApp, type Theme } from './state'
import { lakePainter } from './lakeMotion'
import sage from './art/sage.mp4?inline'
import sunset from './art/sunset.mp4?inline'
import night from './art/night.mp4?inline'
import sageStill from './art/sage.webp'
import sunsetStill from './art/sunset.webp'
import nightStill from './art/night.webp'

const landscapes = {
  sage: [sageStill, sage],
  sunset: [sunsetStill, sunset],
  night: [nightStill, night],
} as const

// Keep just the active landscape ready between nearby tour pages. Assigning a
// multi-megabyte data URL on every visit stalls the media loader on some phones.
let clip: { theme: Theme; url: string } | undefined
let releaseTimer: number | undefined

function releaseClip() {
  if (clip) URL.revokeObjectURL(clip.url)
  clip = undefined
}
function movieURL(theme: Theme, film: string) {
  if (!film.startsWith('data:')) return film
  window.clearTimeout(releaseTimer)
  if (clip?.theme === theme) return clip.url
  releaseClip()
  try {
    const encoded = film.slice(film.indexOf(',') + 1)
    let bytes: Uint8Array<ArrayBuffer>
    if ('fromBase64' in Uint8Array && typeof Uint8Array.fromBase64 === 'function') {
      bytes = Uint8Array.fromBase64(encoded)
    } else {
      const raw = atob(encoded)
      bytes = new Uint8Array(raw.length)
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
    }
    const url = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }))
    clip = { theme, url }
    return url
  } catch {
    return film
  }
}

export function Lake() {
  const { prefs, reduceMotion } = useApp()
  return <Scene key={prefs.theme} theme={prefs.theme} still={reduceMotion} />
}

function watchVisibility(node: HTMLElement, update: (visible: boolean) => void) {
  let visible = false
  const sync = () => update(visible && !document.hidden)
  const hide = () => update(false)
  const observer =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting && entry.intersectionRatio > 0
          sync()
        })
      : null
  if (observer) observer.observe(node)
  else {
    visible = true
    sync()
  }
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('pageshow', sync)
  window.addEventListener('pagehide', hide)
  return () => {
    observer?.disconnect()
    document.removeEventListener('visibilitychange', sync)
    window.removeEventListener('pageshow', sync)
    window.removeEventListener('pagehide', hide)
  }
}

function Water({ theme }: { theme: Theme }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const image = canvas?.parentElement?.querySelector('img')
    if (!canvas || !image) return
    let active = false
    let paint: ReturnType<typeof lakePainter>
    let id = 0
    let last = 0
    let elapsed = 0
    let nextFrame = 0
    const tick = (now: number) => {
      if (!active || !paint) return
      elapsed += last ? Math.min(100, now - last) : 0
      last = now
      if (elapsed >= nextFrame) {
        // Keep 25 fps on both 60 Hz and 120 Hz displays without catch-up bursts.
        nextFrame = elapsed - (elapsed % 40) + 40
        paint(elapsed)
      }
      id = requestAnimationFrame(tick)
    }
    const sync = () => {
      cancelAnimationFrame(id)
      last = 0
      if (!active || !image.complete || !image.naturalWidth) return
      try {
        paint ??= lakePainter(canvas, image, theme)
        if (paint) id = requestAnimationFrame(tick)
      } catch {
        // The original still remains visible if canvas readback is restricted.
        canvas.width = 0
      }
    }
    image.addEventListener('load', sync)
    const stop = watchVisibility(canvas, (visible) => {
      active = visible
      sync()
    })
    return () => {
      stop()
      image.removeEventListener('load', sync)
      cancelAnimationFrame(id)
    }
  }, [theme])
  return <canvas ref={ref} aria-hidden="true" />
}

function Scene({ theme, still }: { theme: Theme; still: boolean }) {
  const [image, film] = landscapes[theme]
  const frame = useRef<HTMLDivElement>(null)
  const movie = useRef<HTMLVideoElement>(null)
  const [failed, fail] = useState(false)
  const [playing, show] = useState(false)
  useEffect(() => {
    const video = movie.current,
      node = frame.current
    if (!node || !video || still || failed) {
      show(false)
      return
    }
    let live = true
    let inView = false
    let source: string | undefined
    let deadline: number | undefined
    const clear = () => window.clearTimeout(deadline)
    // Some WebKit builds advertise H.264 but never deliver a first frame.
    // A loaded poster or metadata alone is not evidence that time advances.
    const monitor = () => {
      clear()
      if (!live || !inView) return
      const time = video.currentTime
      deadline = window.setTimeout(() => {
        if (!live || !inView || document.hidden) return
        if (video.currentTime !== time && !video.paused) monitor()
        else if (!time) retry()
        else fail(true)
      }, source === film && !time ? 1200 : 2500)
    }
    const start = () => {
      monitor()
      const attempt = source
      video.play().catch((e) => {
        if (!live || !inView || attempt !== source || e.name === 'AbortError') return
        if (e.name === 'NotSupportedError') retry()
        else fail(true)
      })
    }
    function retry() {
      if (!live || !inView || document.hidden || !video) return
      if (source === film || video.currentTime > 0) {
        fail(true)
        return
      }
      // A browser may block blob URLs while accepting the embedded source.
      source = film
      video.src = film
      video.load()
      start()
    }
    const update = (visible: boolean) => {
      if (!live) return
      inView = visible
      if (!visible) {
        clear()
        video.pause()
        return
      }
      if (!source) {
        // Set the attributes as well as the media properties before attaching
        // the source. In particular React's muted prop need not set defaultMuted.
        video.defaultMuted = true
        video.muted = true
        video.playsInline = true
        video.setAttribute('webkit-playsinline', '')
        source = movieURL(theme, film)
        video.src = source
        video.load()
      }
      start()
    }
    const onError = () => {
      if (video.error) retry()
    }
    video.addEventListener('error', onError)
    const stop = watchVisibility(node, update)
    return () => {
      live = false
      clear()
      video.removeEventListener('error', onError)
      stop()
      video.pause()
      video.removeAttribute('src')
      video.load()
      if (clip?.theme === theme && source) {
        window.clearTimeout(releaseTimer)
        releaseTimer = window.setTimeout(releaseClip, 30000)
      }
    }
  }, [still, theme, film, failed])
  return (
    <div className="lake" ref={frame} data-scene={theme} aria-hidden="true">
      <img src={image} alt="" draggable="false" />
      {!still && failed && <Water theme={theme} />}
      {!still && !failed && (
        <video
          autoPlay
          playsInline
          loop
          muted
          disablePictureInPicture
          poster={image}
          preload="metadata"
          ref={movie}
          tabIndex={-1}
          className={playing ? 'playing' : ''}
          onPlaying={() => show(true)}
        />
      )}
    </div>
  )
}
