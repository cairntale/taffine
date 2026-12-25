import { expect, it } from 'vitest'
import { createDimension } from '../src/dimension'
import { resolveMorphTransition } from 'taffine/headless'

function start(from: number, to: number) {
  const axis = createDimension()
  const { spring } = resolveMorphTransition({
    from: { width: from, height: 44 },
    to: { width: to, height: 44 },
  })
  axis.moveTo(from)
  axis.moveTo(to, spring)
  return { ...axis, spring }
}

it('keeps the toolbar spring running across a subpixel resize', () => {
  const { position, value, resize } = start(236.555, 108.016)
  position.set(228.697)
  resize(108)
  expect(value.get()).toBeCloseTo(228.681, 6)
  expect(position.isAnimating()).toBe(true)
  position.set(108.016)
  expect(value.get()).toBe(108)
  position.stop()
})

it('tracks nested motion without accumulating offsets or starting another spring', () => {
  const { position, value, resize } = start(250, 42)
  position.set(142)
  for (const width of [50, 100, 170, 200, 205, 200]) {
    resize(width)
    expect(value.get()).toBe(width + 100)
  }
  position.jump(42)
  expect(value.get()).toBe(200)
  resize(80)
  expect(value.get()).toBe(80)
  expect(position.isAnimating()).toBe(false)
})

it('preserves compression on a large shrink and reverses from the displayed size', () => {
  const { position, value, resize, moveTo, spring } = start(42, 200)
  position.set(50)
  resize(40)
  expect(value.get()).toBe(10)
  moveTo(90, spring)
  expect(position.get()).toBe(10)
  expect(value.get()).toBe(10)
  position.stop()
})

it('holds hidden sizes and discards the old offset on instant switches', () => {
  const { position, value, resize, moveTo, spring } = start(200, 80)
  position.set(120)
  moveTo(0, spring)
  expect(value.get()).toBe(120)
  resize(60)
  expect(value.get()).toBe(60)
  moveTo(150, spring)
  position.set(100)
  moveTo(30)
  expect(value.get()).toBe(30)
  expect(position.isAnimating()).toBe(false)
})
