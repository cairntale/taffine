import { sampleDetailSize } from './raster'
import type { MorphSize } from './transition'

export interface SampleLayer {
  node: HTMLElement
  size: MorphSize
  sample?: Promise<number | undefined>
  invalidate?: () => void
}

// One shared budget for mounted Taffine instances. Two slots let a switch
// capture both layers together without letting a burst monopolize the thread.
const maxCaptures = 2
const minIdleMs = 4
export const timeoutMs = 500

const demands = new Set<() => void>()
const idle = new Set<() => void>()
let running = 0
let idleId: number | undefined

function pump() {
  while (running < maxCaptures && demands.size) {
    const [next] = demands
    demands.delete(next)
    next()
  }

  if (running || !idle.size) {
    if (idleId !== undefined) cancelIdleCallback(idleId)
    idleId = undefined
    return
  }
  idleId ??= requestIdleCallback(deadline => {
    idleId = undefined
    if (!running && idle.size && deadline.timeRemaining() >= minIdleMs) {
      const [next] = idle
      idle.delete(next)
      next()
    }
    pump()
  })
}

export function whenIdle(run: () => void) {
  idle.add(run)
  pump()
  return () => {
    if (idle.delete(run)) pump()
  }
}

// Only queued work can be cancelled. A later switch may reuse a capture
// that is already running, even if its original switch was superseded.
export function capture(layer: SampleLayer, signal?: AbortSignal, deadline = Infinity) {
  if (layer.sample) return layer.sample

  const sample = new Promise<number | undefined>(resolve => {
    function cancel() {
      if (demands.delete(start)) {
        if (layer.sample === sample) layer.sample = undefined
        resolve(undefined)
      }
    }

    function start() {
      signal?.removeEventListener('abort', cancel)
      const remaining = deadline - performance.now()
      if (remaining <= 0 || !layer.node.isConnected) {
        if (layer.sample === sample) layer.sample = undefined
        resolve(undefined)
        return
      }
      // A queued capture has not read the DOM yet. Use its latest size.
      layer.sample = sample
      running++
      // A stalled raster must not permanently occupy a slot, even when it
      // started speculatively and has no switch waiting for it.
      let active = true
      const timer = setTimeout(() => finish(undefined), Math.min(timeoutMs, remaining))
      function finish(value: number | undefined) {
        if (!active) return
        active = false
        clearTimeout(timer)
        running--
        if (value === undefined && layer.sample === sample) layer.sample = undefined
        resolve(value)
        pump()
      }
      void sampleDetailSize(layer.node, layer.size).then(finish, () => finish(undefined))
    }

    signal?.addEventListener('abort', cancel, { once: true })
    demands.add(start)
  })
  layer.sample = sample
  pump()
  return sample
}
