// Each frame stores the central layer followed by the six orbiting controls.
import { resolveMorphTransition } from 'taffine/headless'
import { spring, keyframes } from 'motion'
import { writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
const fps = 60,
  frames = 273
const sizes = [
  [288, 73.376, 37, 18],
  [187, 187, 94, 13],
  [286, 104.68, 34, 11],
  [78, 262.76, 39, 14],
  [208, 115.15, 58, 19],
  [268, 90.77, 46, 17],
  [153, 236.7, 32, 15],
  [100, 100, 50, 18],
  [91, 91, 46, 20],
  [1200, 630, 0, 95],
  [266, 266, 133, 39],
]
function dims(i) {
  const [width, height, , detailSize] = sizes[i]
  return { width, height, detailSize }
}
const lerp = (a, b, p) => a + (b - a) * p
const clamp = x => Math.min(1, Math.max(0, x))
sizes.push([1256, 678, 0, 95], [240, 240, 120, 35])
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
const table = new Map()
function tween(fade, from, to) {
  const gen = keyframes({ ...fade, duration: fade.duration * 1000, keyframes: [from, to] })
  return t => gen.next(Math.max(0, t - fade.delay) * 1000).value
}
function transition(a, b, duration, elasticity) {
  const key = [a, b, duration, elasticity].join(',')
  if (table.has(key)) return table.get(key)
  const tr = resolveMorphTransition({
    from: dims(a),
    to: dims(b),
    duration,
    elasticity,
    blur: 0.36,
  })
  const make = (from, to) => spring({ ...tr.spring, keyframes: [from, to] })
  const width = make(tr.from.width, tr.to.width),
    height = make(tr.from.height, tr.to.height)
  const out = tween(tr.exit.fade, 1, 0),
    enter = tween(tr.enter.fade, 0, 1)
  const run = elapsed => {
    const ms = Math.max(0, elapsed * 1000)
    const w = width.next(ms).value,
      h = height.next(ms).value
    const p = a === b ? 1 : (w - sizes[a][0]) / (sizes[b][0] - sizes[a][0])
    const fadeOut = out(elapsed),
      fadeIn = enter(elapsed)
    return {
      w,
      h,
      p,
      fadeOut,
      fadeIn,
      bo: tr.exit.maxBlurPx * (1 - fadeOut),
      bi: tr.enter.maxBlurPx * (1 - fadeIn),
    }
  }
  table.set(key, run)
  return run
}
// One attack every 54 frames. Preserve the original approach and first morph.
const start = 17,
  release = 217
const inner = transition(11, 12, 0.47, 0.196),
  outer = transition(12, 9, 0.41, 0.061)
// Keep the original 266px trajectory reference separate from the 240px candy.
const pull = transition(9, 10, 0.55, 0.144)
const row = (x, y, r, a, b, o) => [x, y, o.w, o.h, r, a, b, o.fadeOut, o.fadeIn, o.bo, o.bi]
const beats = [
  [43, [3, 0, 5, 1, 4, 2], 0.343],
  [97, [6, 4, 2, 3, 0, 5], 0.36],
  [151, [1, 2, 0, 6, 5, 4], 0.36],
  [205, [8, 8, 8, 8, 8, 8], 0.332],
]
const data = []
for (let n = 0; n < frames; n++) {
  const out = n >= release
  const scene = out ? outer((n - release) / fps) : inner((n - start) / fps)
  const charge = smooth((n - 8) / 9)
  if (n < start) {
    scene.w = lerp(1200, 1256, charge)
    scene.h = lerp(630, 678, charge)
  } else if (out && n >= 252 && scene.w < 1200) {
    scene.w = 1200
    scene.h = 630
    scene.p = 1
  }
  const fold = clamp(out ? 1 - scene.p : scene.p)
  const r = 0.5 * Math.min(scene.w, scene.h) * smooth(fold)
  data.push(row(600, 315, r, out ? 10 : 9, out ? 9 : 10, scene))
  const drift = n - 11 * [67, 121, 175].reduce((acc, cue) => acc + smooth((n - cue) / 26), 0)
  const twist =
    -0.124 +
    0.063 * smooth((n - 38) / 21) +
    0.076 * smooth((n - 93) / 19) +
    0.069 * smooth((n - 147) / 24) +
    0.04 * smooth((drift - 36) / 142)
  for (let i = 0; i < 6; i++) {
    const delay = i * 1.65
    const v = pull((n - start - 0.5 - delay) / fps).p
    // Run the original attraction in reverse without its inward overshoot.
    // The opposite arc keeps the angular direction continuous through release.
    const remaining = (255 - n - start - 0.5 - delay) / fps
    const retreat = n < 205 ? 0 : clamp(1 - pull(remaining).p)
    const e = retreat * smooth((n - 205) / 8)
    const phase = (i * Math.PI) / 3 + twist - 0.46 * (1 - v) + 0.46 * e
    const dist = 1 - v + e
    const x = 600 + Math.cos(phase) * (423 + 430 * dist)
    const y = 315 + Math.sin(phase) * (230 + 352 * dist)
    let a = 8,
      b = 8,
      at = 0,
      duration = 0
    for (const [frame, kinds, d] of beats)
      if (n >= frame) {
        a = b
        b = kinds[i]
        at = frame
        duration = d
      }
    const o =
      a === b
        ? { w: 91, h: 91, p: 1, fadeOut: 1, fadeIn: 0, bo: 0, bi: 0 }
        : transition(a, b, duration, 0.154)((n - at) / fps)
    const rad = Math.max(0, lerp(sizes[a][2], sizes[b][2], o.p))
    data.push(row(x, y, rad, a, b, o))
  }
}
assert(data.flat().every(Number.isFinite))
assert.deepEqual(data[0].slice(2, 5), [1200, 630, 0])
for (const [cue, kinds] of beats) {
  assert.deepEqual(
    data.slice(cue * 7 + 1, cue * 7 + 7).map(o => o[6]),
    kinds,
  )
}
writeFileSync(process.argv[2], Buffer.from(new Float64Array(data.flat()).buffer))
