import { animate, motionValue } from 'motion/react'
import type { MorphSpringConfig } from './transition'

/** One axis of a morph. Only a layer switch can replace the spring. */
export function createDimension() {
  const value = motionValue(0)
  const position = motionValue(0)
  let target = 0
  let natural = 0

  function update() {
    const current = position.get()
    if (natural === target) {
      value.set(current)
      return
    }
    // Preserve the remaining distance in pixels. If the content shrinks while
    // compressed, preserve its compression ratio instead so it stays positive.
    if (current < target && natural < target) {
      value.set(natural * (current / target))
    } else {
      value.set(natural + (current - target))
    }
  }
  position.on('change', update)

  function moveTo(next: number, spring?: MorphSpringConfig, velocity = 0) {
    const from = value.get()
    // A hidden layer has no usable target yet. Hold until its first resize.
    target = natural = next > 0 ? next : from
    if (!spring || !from || from === target) {
      position.jump(target)
      value.jump(target)
      return
    }
    position.jump(from)
    animate(position, target, { ...spring, velocity })
  }

  function resize(next: number) {
    if (next <= 0 || next === natural) return
    natural = next
    update()
  }

  return { value, position, moveTo, resize }
}
