import assert from 'node:assert/strict'
import { test } from 'node:test'
import { motionValue, processFrame, time } from 'motion/react'
import { animateSheetExit, resolveSheetRelease } from '../app/contents-drag.ts'

function release({ y, dy = y, dx = 0, speed = 0, height = 600, type = 'pointerup' }) {
  return resolveSheetRelease(
    type,
    { offset: { x: dx, y: dy }, velocity: { x: 0, y: speed } },
    y,
    height,
  )
}

const restore = { dismiss: false, velocity: 0 }

test('catching the opening spring with a tap or jitter never closes the sheet', () => {
  assert.deepEqual(release({ y: 380, dy: 0 }), restore)
  assert.deepEqual(release({ y: 380, dy: 2, speed: 900 }), restore)
  assert.deepEqual(release({ y: 380, dy: 10, dx: -50 }), restore)
  assert.deepEqual(release({ y: 380, dy: -20 }), restore)
})

test('a canceled gesture returns to open without carrying downward velocity', () => {
  assert.deepEqual(release({ type: 'pointercancel', y: 360, speed: 1200 }), restore)
})

test('a re-grab projects from the actual sheet position and uses the current height', () => {
  assert.equal(release({ y: 210 }).dismiss, false)
  assert.equal(release({ y: 211, dy: 40 }).dismiss, true)
  assert.equal(release({ y: 211, dy: 40, height: 800 }).dismiss, false)
})

test('a short flick can dismiss and a reversal can prevent dismissal', () => {
  assert.deepEqual(release({ y: 60 }), restore)
  assert.deepEqual(release({ y: 60, speed: 1000 }), { dismiss: true, velocity: 1000 })
  assert.deepEqual(release({ y: 240, speed: -300 }), { dismiss: false, velocity: -300 })
})

test('a sheet released at the bottom closes immediately even with flick velocity', () => {
  const y = motionValue(692)
  let closed = 0
  animateSheetExit(y, { clientHeight: 692 }, () => closed++, 2000)
  assert.equal(closed, 1)
  assert.equal(y.isAnimating(), false)
})

test('the first offscreen frame releases the modal without waiting for spring settling', () => {
  const y = motionValue(688)
  let closed = 0
  const start = time.now()
  animateSheetExit(y, { clientHeight: 692 }, () => closed++, 2000)
  processFrame(start)
  assert.equal(closed, 0)
  processFrame(start + 17)
  assert.ok(y.get() >= 692)
  assert.equal(closed, 1)
  assert.equal(y.isAnimating(), false)
  processFrame(start + 500)
  assert.equal(closed, 1)
})

test('a growing sheet stays open when the spring crosses the old edge before ResizeObserver', () => {
  const panel = { clientHeight: 450 }
  const y = motionValue(446)
  let closed = 0
  const finish = () => closed++
  const start = time.now()
  animateSheetExit(y, panel, finish, 2000)
  processFrame(start)

  panel.clientHeight = 490
  processFrame(start + 17)
  assert.ok(y.get() >= 450 && y.get() < panel.clientHeight)
  assert.equal(closed, 0)

  // ResizeObserver delivers the new height after the animation frame.
  animateSheetExit(y, panel, finish)
  for (let frame = 2; frame <= 32; frame++) {
    processFrame(start + frame * 17)
    assert.equal(closed, y.get() >= panel.clientHeight ? 1 : 0)
  }
  assert.ok(y.get() >= panel.clientHeight)
  assert.equal(closed, 1)
  assert.equal(y.isAnimating(), false)
})
