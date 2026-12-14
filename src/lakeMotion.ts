import type { Theme } from './state'

// Silent fallback for browsers without a working video decoder. Coordinates
// follow the same three panoramas, shoreline and boat as tools/render.cjs.
const tau = 2 * Math.PI
const clamp = (n: number) => Math.max(0, Math.min(1, n))
const glow = (n: number) => Math.exp(-n * n)

export function lakePainter(canvas: HTMLCanvasElement, image: HTMLImageElement, theme: Theme) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const night = theme === 'night'
  const sunset = theme === 'sunset'
  const horizon = night ? 262 : sunset ? 253 : 249
  const waterline = night ? 278 : sunset ? 274 : 271
  // Only the water needs per-pixel updates. The underlying photo stays sharp.
  const height = canvas.clientHeight < 280 ? 300 : 420
  const width = (height * 2176) / 480
  canvas.width = width
  canvas.height = height
  const scale = width / 1536
  const top = Math.floor(horizon * scale)
  const rows = height - top
  ctx.drawImage(image, 0, 0, width, height)
  const source = ctx.getImageData(0, top, width, rows).data
  const water = ctx.createImageData(width, rows)
  const pixels = water.data
  ctx.clearRect(0, 0, width, height)

  // Precompute the shore mask, moon/sun reflections and two wave directions.
  const shine = new Float32Array(width * rows)
  const a = new Float32Array(width * 2)
  const b = new Float32Array(width * 2)
  for (let col = 0; col < width; col++) {
    const x = col / scale
    a[2 * col] = Math.sin(x * 0.048)
    a[2 * col + 1] = Math.cos(x * 0.048)
    b[2 * col] = Math.sin(x * 0.133)
    b[2 * col + 1] = Math.cos(x * 0.133)
    for (let row = 0; row < rows; row++) {
      const y = (row + top) / scale
      const i = row * width + col
      const shore = clamp((x - 510) / 14) + clamp((x - 240) / 42) * clamp((y - 311) / 6)
      const hull = clamp((Math.abs(x - 1185) - 46) / 7) + clamp((y - waterline - 2) / 4)
      pixels[4 * i + 3] = 255 * clamp(shore) * clamp(hull) * clamp((y - horizon) / 5)
      shine[i] = night
        ? glow((x - 1067) / 76)
        : glow((x - 880) / 100) + (sunset ? 0.76 * glow((x - 1045) / 61) : 0)
    }
  }

  return (elapsed: number) => {
    const phase = ((elapsed % 20000) / 20000) * tau
    for (let row = 0; row < rows; row++) {
      const depth = row / rows
      const angle = 29 * Math.log1p(depth * 3)
      const p = angle - 3 * phase
      const q = 2.2 * angle + 5 * phase + 0.5 * Math.sin(p)
      const ca = Math.cos(p)
      const sa = Math.sin(p)
      const cb = Math.cos(q)
      const sb = Math.sin(q)
      for (let col = 0; col < width; col++) {
        const i = row * width + col
        const k = 4 * i
        if (!pixels[k + 3]) continue
        const j = 2 * col
        const slope = 0.67 * (a[j] * ca + a[j + 1] * sa) + 0.33 * (b[j] * cb + b[j + 1] * sb)
        const offset = slope > 0 ? Math.min(row + 1, rows - 1) : Math.max(row - 1, 0)
        const reflected = k + (offset - row) * width * 4
        const weight = Math.abs(slope) * (0.25 + 0.65 * depth)
        const light = slope * (night ? 4 : 6) + shine[i] * Math.max(0, slope - 0.58) * (night ? 115 : 81)
        for (let channel = 0; channel < 3; channel++) {
          const value = source[k + channel]
          pixels[k + channel] = value + weight * (source[reflected + channel] - value) + light
        }
      }
    }
    ctx.clearRect(1118 * scale, 145 * scale, 134 * scale, top - 145 * scale + 1)
    ctx.putImageData(water, 0, top)
    // Pivot the boat at the waterline. Leave the far bank and sky in place.
    ctx.save()
    ctx.scale(scale, scale)
    ctx.translate(1185 + 0.7 * Math.sin(2 * phase), waterline + 0.67 * Math.sin(3 * phase))
    ctx.rotate(0.012 * Math.sin(3 * phase) + 0.005 * Math.sin(5 * phase))
    ctx.beginPath()
    ctx.moveTo(-50, 5)
    ctx.lineTo(-50, -12)
    ctx.lineTo(-4, -115)
    ctx.lineTo(5, -115)
    ctx.lineTo(50, -12)
    ctx.lineTo(50, 5)
    ctx.closePath()
    ctx.clip()
    ctx.drawImage(image, -1185, -waterline, 1536, height / scale)
    ctx.restore()
  }
}
