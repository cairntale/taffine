import { spring } from 'motion'
import {
  defaultMorphOptions,
  refineMorphBlur,
  resolveMorphTransition,
  resolveMorphVelocityScale,
  type MorphSpringConfig,
} from 'taffine/headless'
import { expect, it } from 'vitest'

const from = { width: 50, height: 100, fontSize: 8 }
const to = { width: 200, height: 100 }
const mixedAxisResize = { from, to: { width: 200, height: 10 }, elasticity: 1 }

function sampleSpring(config: MorphSpringConfig, start: number, end: number, velocity = 0) {
  const generator = spring({ ...config, keyframes: [start, end], velocity })
  return Array.from({ length: 1001 }, (_, ms) => generator.next(ms).value)
}

it('uses the published defaults and falls back for nonpositive durations', () => {
  expect(defaultMorphOptions).toEqual({ elasticity: 0.15, duration: 0.35, blur: 0.35 })
  const baseline = resolveMorphTransition({ from, to })
  expect(baseline).toEqual(resolveMorphTransition({ from, to, ...defaultMorphOptions }))
  expect(baseline.responseDuration).toBeGreaterThan(0.35)
  expect(baseline.blurStrength).toBeLessThan(0.35)
  for (const duration of [0, -1]) {
    expect(resolveMorphTransition({ from, to, duration })).toEqual(baseline)
  }
})

it('predicts the actual peak and finishes entry at the first target crossing', () => {
  const transition = resolveMorphTransition({ from, to })
  const { spring: config, overshootPx, responseDuration, enter, exit } = transition
  expect(overshootPx.x).toBeCloseTo(21.28)
  expect(overshootPx.y).toBe(0)
  const widths = sampleSpring(config, from.width, to.width)
  expect(Math.max(...widths) - to.width).toBeCloseTo(overshootPx.x, 1)

  expect(exit.fade).toMatchObject({ type: 'tween', delay: 0, ease: 'easeIn' })
  expect(enter.fade).toMatchObject({ type: 'tween', duration: exit.fade.duration, ease: 'easeOut' })
  expect(enter.fade.delay).toBeGreaterThan(0)
  expect(enter.fade.delay).toBeLessThan(exit.fade.duration)
  const crossing = widths.findIndex(width => width >= to.width) / 1000
  expect(enter.fade.delay + enter.fade.duration).toBeCloseTo(crossing, 2)
  const progress = spring({ ...config, keyframes: [0, 1] })
  expect(progress.next(responseDuration * 500).value).toBeCloseTo(0.9, 3)
})

it('limits the shared rebound by the shrinking axis during mixed travel', () => {
  const { spring: config, overshootPx } = resolveMorphTransition(mixedAxisResize)
  expect(overshootPx.y).toBeCloseTo(5.93)
  expect(overshootPx.x / 150).toBeCloseTo(overshootPx.y / 90)
  const heights = sampleSpring(config, from.height, mixedAxisResize.to.height)
  expect(Math.min(...heights)).toBeCloseTo(mixedAxisResize.to.height - overshootPx.y, 1)
})

it.each([0, 1])('limits only unsafe momentum at elasticity %i', elasticity => {
  const transition = resolveMorphTransition({ ...mixedAxisResize, elasticity })
  expect(resolveMorphVelocityScale(transition, { width: 50, height: -50 })).toBe(1)
  const velocity = -50000
  const scale = resolveMorphVelocityScale(transition, { width: 50, height: velocity })
  expect(scale).toBeGreaterThan(0)
  expect(scale).toBeLessThan(1)
  const heights = sampleSpring(
    transition.spring,
    from.height,
    mixedAxisResize.to.height,
    velocity * scale,
  )
  const floor = (mixedAxisResize.to.height - transition.overshootPx.y) / 2
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(floor)
})

it('disables bounce and fades both layers together at zero elasticity', () => {
  const transition = resolveMorphTransition({ from, to, elasticity: 0 })
  expect(transition.overshootPx).toEqual({ x: 0, y: 0 })
  const widths = sampleSpring(transition.spring, from.width, to.width)
  expect(Math.max(...widths)).toBeLessThanOrEqual(to.width)
  expect(transition.enter.fade).toEqual(transition.exit.fade)
  expect(transition.enter.fade).toEqual({
    type: 'tween',
    delay: 0,
    duration: transition.responseDuration,
    ease: 'easeOut',
  })
})

it('keeps both layers unblurred even after sampling when blur is zero', async () => {
  const transition = resolveMorphTransition({ from, to, blur: 0 })
  const refined = await refineMorphBlur(transition, Promise.resolve(4), Promise.resolve(12))
  for (const layer of [transition.enter, transition.exit, refined.enter, refined.exit]) {
    expect(layer).toMatchObject({ maxBlurPx: 0, blurSource: 'off' })
  }
})

it('uses supplied detail sizes without requiring pixel sampling', () => {
  const transition = resolveMorphTransition({
    from: { ...from, detailSize: 4 },
    to: { ...to, detailSize: 12 },
  })
  expect(transition.enter.blurSource).toBe('detailSize')
  expect(transition.exit.blurSource).toBe('detailSize')
  expect(transition.enter.maxBlurPx).toBeCloseTo(12 * transition.blurStrength)
  expect(transition.exit.maxBlurPx).toBeCloseTo(10 * transition.blurStrength)
})

it('weights measured and fallback detail by coverage without retiming', async () => {
  const transition = resolveMorphTransition({ from, to })
  const { blurStrength, spring, enter, exit } = transition
  // The smaller text layer covers one quarter of the larger graphic.
  expect(enter.blurSource).toBe('fallback')
  expect(enter.maxBlurPx).toBeCloseTo(40 * blurStrength)
  expect(exit.maxBlurPx).toBeCloseTo(35 * blurStrength)

  const measured = await refineMorphBlur(transition, Promise.resolve(4), Promise.resolve(12))
  expect(measured.enter.blurSource).toBe('detailSize')
  expect(measured.enter.maxBlurPx).toBeCloseTo(12 * blurStrength)
  expect(measured.exit.blurSource).toBe('detailSize')
  expect(measured.exit.maxBlurPx).toBeCloseTo(10 * blurStrength)
  expect(measured).toMatchObject({ spring, enter: { fade: enter.fade }, exit: { fade: exit.fade } })

  const partial = await refineMorphBlur(measured, Promise.resolve(undefined), Promise.resolve(12))
  expect(partial.exit.blurSource).toBe('mixed')
  expect(partial.exit.maxBlurPx).toBeCloseTo(14 * blurStrength)
  expect(partial.enter).toEqual(measured.enter)
})
