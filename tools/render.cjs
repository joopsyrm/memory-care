// Run from the project root using Node.js, sharp and FFmpeg (libx264).
// Each independent frame samples the same field of waves at a periodic phase.
// The camera stays fixed. Motion masks are in coordinates of the 1536 px master painting.
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads')
const { spawn } = require('node:child_process')
const fs = require('node:fs'),
  path = require('node:path')
const W = 2176,
  H = 480,
  FPS = 25,
  N = 20 * FPS,
  TAU = Math.PI * 2
const { min, max, sin, cos, exp, round, sqrt } = Math
const clip = (x) => (x < 0 ? 0 : x > 1 ? 1 : x)
const byte = (x) => (x < 0 ? 0 : x > 255 ? 255 : (x + 0.5) | 0)
const mix = (a, b, t) => a + (b - a) * t
function ramp(a, b, x) {
  const f = clip((x - a) / (b - a))
  return f * f * (3 - 2 * f)
}
const gauss = (x, y) => exp(-x * x - y * y)
function line(nodes, x) {
  for (let k = 2; k < nodes.length; k += 2)
    if (x <= nodes[k])
      return mix(nodes[k - 1], nodes[k + 1], (x - nodes[k - 2]) / (nodes[k] - nodes[k - 2]))
  return nodes.at(-1)
}
const rgbIndex = (x, y) => 3 * (W * y + x)
function read(img, x, y, c) {
  x = min(W - 1.001, max(0, x))
  y = min(H - 1.001, max(0, y))
  const i = rgbIndex(x | 0, y | 0) + c,
    dx = x - (x | 0),
    dy = y - (y | 0),
    j = i + W * 3
  return mix(mix(img[i], img[i + 3], dx), mix(img[j], img[j + 3], dx), dy)
}

const S = W / 1536
// Shoreline, mist, tree and grass masks in master painting coordinates.
// Precompute static terms once, including view-dependent reflection falloff.
function plate(src, name) {
  const zones = [],
    night = name === 'night',
    evening = name === 'sunset',
    shift = night ? 9 : evening ? 3 : 0
  for (let ix = 0; ix < W; ix++) {
    const x = ix / S,
      shore = line(
        [
          0,
          349,
          170,
          345,
          210,
          302,
          292,
          300,
          385,
          296,
          499,
          295,
          515,
          249 + shift,
          1213,
          249 + shift,
          1250,
          252 + shift,
          1536,
          252 + shift,
        ],
        x,
      )
    const upper = line([320, 239, 358, 250, 416, 266, 451, 280, 492, 292, 517, 296], x)
    for (let iy = 0; iy < H; iy++) {
      const y = iy / S,
        p = rgbIndex(ix, iy)
      const water = max(
        ramp(shore, shore + 4, y),
        x > 340 && x < 516
          ? ramp(247 + shift, 253 + shift, y) * ramp(upper + shift, upper + shift - 5, y)
          : 0,
      )
      const tree =
        x < 333
          ? ramp(330, 275, x) *
            ramp(212, 36, y) *
            max(ramp(117, 59, x), ramp(139, 245, x), ramp(73, 5, y))
          : 0
      const grass = x < 282 && y >= 204 ? ramp(250, 142, x) * ramp(333, 245, y) * ramp(206, 250, y) : 0
      const haze =
        (1 - water) *
        ramp(250, 228, y) *
        ramp(325, 445, x) *
        (gauss((x - 486) / 240, (y - 156 - 0.22 * (x - 486)) / 23) +
          gauss((x - 1280) / 300, (y - 166 + 0.2 * (x - 1280)) / 30) +
          0.5 * gauss((x - 825) / 310, (y - 229) / 13))
      if (!water && !tree && !grass && haze < 0.015) continue
      const depth = clip((y - 244 - shift) / 96),
        ref = gauss((x - 1184) / 41, (y - 277) / 42)
      const shine = night
        ? gauss((x - 1068) / (54 + 68 * depth), (y - 260) / 79)
        : max(
            gauss((x - 879) / (79 + 100 * depth), (y - 271) / 103),
            evening ? 0.7 * gauss((x - 1047) / 56, (y - 266) / 110) : 0,
          )
      zones.push(ix, iy, water, haze, tree, grass, depth, ref, shine)
    }
  }
  return { base: src, zones: new Float32Array(zones) }
}
// Nonparallel directional waves have integer temporal frequencies, so both
// position and velocity are continuous when the player starts over.
function render(base, zones, name, frame) {
  const out = new Uint8Array(base),
    t = (TAU * (frame % N)) / N,
    night = name === 'night',
    eve = name === 'sunset'
  const roll = 0.012 * sin(3 * t - 0.6) + 0.0065 * sin(5 * t + 0.43) + 0.003 * sin(7 * t)
  const rise = 0.72 * sin(3 * t + 0.41) + 0.31 * sin(5 * t - 0.54) + 0.13 * sin(8 * t)
  const surge = 0.61 * sin(2 * t) + 0.45 * sin(4 * t + 1)
  const cs = cos(roll),
    sn = sin(roll)
  for (let k = 0; k < zones.length; k += 9) {
    const ix = zones[k],
      iy = zones[k + 1],
      lake = zones[k + 2],
      haze = zones[k + 3],
      wind = zones[k + 4],
      grass = zones[k + 5],
      u = zones[k + 6],
      reflection = zones[k + 7],
      shine = zones[k + 8]
    const x = ix / S,
      y = iy / S,
      i = rgbIndex(ix, iy)
    let dx = 0,
      dy = 0,
      light = 0
    if (lake) {
      const depth = 0.18 + 0.82 * u,
        phase = 51 * Math.log(1 + u * 3.1)
      const a = sin(0.028 * x + phase * 0.52 - 3 * t)
      const b = sin(-0.053 * x + phase * 0.91 - 4 * t + a * 0.4)
      const c = sin(0.097 * x + phase * 1.35 - 6 * t + b * 0.58)
      const d = sin(0.167 * x - phase * 2.7 + 8 * t + a * 0.57)
      const e = sin(0.29 * x + phase * 3.03 - 9 * t + c * 0.7)
      const slope = 0.57 * a + 0.41 * b + 0.28 * c + 0.17 * d + 0.09 * e
      dx = (1.03 * b + 0.8 * c + 0.55 * d + 0.17 * e) * lake * (depth + 0.87 * reflection)
      dy = (1.34 * a + 0.86 * b + 0.58 * c + 0.28 * d + 0.09 * e) * depth * lake
      dx += reflection * (surge + (y - 270) * roll) * lake
      dy -= reflection * rise * lake
      const spark = ramp(0.72, 1.31, slope + 0.08 * e)
      light =
        lake *
        (slope * (night ? 4.8 : 6.7) +
          depth * (c + d + e * 0.72) +
          spark * (night ? 4.2 : 7.1) +
          shine *
            (spark * (night ? 68 : 32) + ramp(0.3, 1.06, slope) * (night ? 15 : 9)) *
            (0.92 + 0.08 * sin(2 * t + 0.45)))
    }
    if (wind) {
      dx +=
        wind *
        (0.53 * sin(2 * t + y * 0.029) + 0.27 * sin(4 * t - 0.024 * x) + 0.12 * sin(7 * t - 0.045 * y))
      dy += wind * 0.31 * sin(3 * t + 0.009 * x) * cos(y * 0.044)
    }
    if (grass) {
      dx += grass * (0.91 * sin(3 * t - x * 0.028) + 0.53 * sin(5 * t - y * 0.045))
      dy += grass * 0.27 * sin(3 * t + x * 0.02)
    }
    const x1 = ix - dx * S,
      y1 = iy - dy * S
    let r = read(base, x1, y1, 0) + light,
      g = read(base, x1, y1, 1) + light * (eve ? 0.85 : 1),
      b = read(base, x1, y1, 2) + light * (night ? 1 : eve ? 0.59 : 0.88)
    if (haze) {
      const cloud =
        0.5 +
        0.24 * sin(0.016 * x + 0.049 * y - t + 0.56 * sin(0.042 * y + 0.023 * x)) +
        0.18 * sin(0.032 * x + 0.14 * y - 2 * t) +
        0.08 * sin(0.067 * x + 0.092 * y - 3 * t)
      const w = haze * cloud * (night ? 0.13 : 0.16)
      r = mix(r, night ? 115 : 249, w)
      g = mix(g, night ? 152 : eve ? 205 : 244, w)
      b = mix(b, night ? 160 : eve ? 185 : 234, w)
    }
    out[i] = byte(r)
    out[i + 1] = byte(g)
    out[i + 2] = byte(b)
  }
  // Rotate and translate the boat around the waterline. The mainsail alone
  // catches the wind between the mast and boom.
  const baseY = night ? 278 : eve ? 274 : 271
  for (let iy = Math.floor(143 * S); iy < 293 * S; iy++) {
    for (let ix = Math.floor(1120 * S); ix < 1242 * S; ix++) {
      const x = ix / S,
        y = iy / S,
        ux = x - 1185 - surge,
        uy = y - baseY - rise
      let tx = ux * cs + uy * sn + 1185,
        ty = uy * cs - ux * sn + baseY
      const z = baseY - ty
      const left = line([-8, 1146, 3, 1145, 11, 1138, 88, 1176, 115, 1183], z)
      const right = line([-8, 1225, 4, 1231, 13, 1225, 92, 1193, 115, 1189], z)
      const weight =
        ramp(-6, 0, z) * ramp(116, 109, z) * ramp(left - 6, left, tx) * ramp(right + 6, right, tx)
      if (weight <= 0) continue
      const sail = ramp(1187, 1211, tx) * ramp(105, 65, z) * ramp(10, 33, z)
      tx += sail * (0.57 * sin(5 * t + 0.044 * ty) + 0.17 * sin(9 * t - 0.024 * ty))
      const shade = sail * (2 * sin(5 * t + 0.044 * ty) + sin(9 * t - 0.024 * ty))
      const i = rgbIndex(ix, iy)
      for (let c = 0; c < 3; c++)
        out[i + c] = byte(mix(out[i + c], read(base, tx * S, ty * S, c) + shade, weight))
    }
  }
  return out
}
if (!isMainThread) {
  const { base, zones, name } = workerData
  parentPort.on('message', (i) => {
    const data = render(base, zones, name, i)
    parentPort.postMessage({ i, data }, [data.buffer])
  })
} else {
  const sharp = require('sharp')
  const { once } = require('node:events')
  const share = (a) => {
    const b = Buffer.isBuffer(a)
      ? new Uint8Array(new SharedArrayBuffer(a.byteLength))
      : new a.constructor(new SharedArrayBuffer(a.byteLength))
    b.set(a)
    return b
  }
  async function main() {
    const raw = { width: W, height: H, channels: 3 },
      name = process.argv[2] || 'sage',
      preview = process.argv.includes('--preview')
    const y = { sage: 1, sunset: 343, night: 684 }[name]
    if (!y) throw Error('Use sage, sunset or night')
    const source = await sharp('tools/panoramas.png')
      .extract({ left: 0, top: y, width: 1536, height: 338 })
      .resize(W, H, { fit: 'cover' })
      .removeAlpha()
      .raw()
      .toBuffer()
    const plateData = plate(source, name)
    const base = share(plateData.base),
      zones = share(plateData.zones)
    const first = render(base, zones, name, 0)
    if (Buffer.compare(first, render(base, zones, name, N))) throw Error('Nonperiodic frame')
    if (preview) {
      await sharp(first, { raw })
        .png()
        .toFile('.qa/' + name + '10.png')
      await sharp(render(base, zones, name, 106), { raw })
        .png()
        .toFile('.qa/' + name + '10b.png')
      return
    }
    await sharp(first, { raw })
      .webp({ quality: 89 })
      .toFile('src/art/' + name + '.webp')
    const pathOut = path.join(process.env.MOTION_DIR || 'src/art', name + '.mp4')
    const ff = spawn(
      process.env.FFMPEG || 'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'warning',
        '-y',
        '-f',
        'rawvideo',
        '-vcodec',
        'rawvideo',
        '-s',
        W + 'x' + H,
        '-pix_fmt',
        'rgb24',
        '-framerate',
        String(FPS),
        '-i',
        'pipe:0',
        '-an',
        '-vf',
        'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        process.env.CRF || '21',
        '-threads',
        '6',
        '-x264-params',
        'keyint=500:min-keyint=500:scenecut=0:aq-mode=1:aq-strength=0.73',
        '-movflags',
        '+faststart',
        pathOut,
      ],
      { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true },
    )
    const done = once(ff, 'close')
    const workerCount = 6,
      workers = [],
      pending = new Map()
    let next = 0,
      push = 0,
      waiting = false
    function flush() {
      if (waiting) return
      while (pending.has(push)) {
        const { w, data } = pending.get(push)
        pending.delete(push++)
        if (next < N) w.postMessage(next++)
        if (!ff.stdin.write(data)) {
          waiting = true
          ff.stdin.once('drain', () => {
            waiting = false
            flush()
          })
          return
        }
      }
      if (push === N) {
        ff.stdin.end()
        for (const w of workers) w.terminate()
      }
    }
    for (let k = 0; k < workerCount; k++) {
      const w = new Worker(__filename, { workerData: { base, zones, name } })
      workers.push(w)
      w.on('message', ({ i, data }) => {
        pending.set(i, { data, w })
        flush()
      })
      w.postMessage(next++)
    }
    if ((await done)[0] !== 0) throw Error('Encoding failed')
    console.log(name, pathOut, fs.statSync(pathOut).size, 'bytes', N, 'frames @', FPS)
  }
  main().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}
