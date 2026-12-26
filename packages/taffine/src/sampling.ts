import { sampleDetailSize } from './raster'
import type { MorphSize } from './transition'

const timeoutMs = 500

export interface SampleLayer {
  node: HTMLElement
  size: MorphSize
  sample?: Promise<number | undefined>
  invalidate?: () => void
}

function capture(layer: SampleLayer) {
  return (layer.sample ??= sampleDetailSize(layer.node, layer.size))
}

// Only the mounted content is speculative. A switch can join an in-flight
// capture immediately, without waiting for an idle callback to run.
export function watchDetail(layer: SampleLayer, mode: 'idle' | 'entering' | 'exiting') {
  const { node } = layer
  let cancelIdle: (() => void) | undefined
  let settle: ReturnType<typeof setTimeout> | undefined

  function schedule() {
    if (cancelIdle || layer.sample) return
    const run = () => {
      cancelIdle = undefined
      if (!node.isConnected || layer.size.width <= 0 || layer.size.height <= 0) return
      const sample = capture(layer)
      void sample.then(value => {
        if (value === undefined && layer.sample === sample) layer.sample = undefined
      })
    }
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(run)
      cancelIdle = () => cancelIdleCallback(id)
    } else {
      const id = setTimeout(run, 0)
      cancelIdle = () => clearTimeout(id)
    }
  }

  function invalidate() {
    layer.sample = undefined
    // Animated descendants can mutate every frame. Wait until they settle.
    cancelIdle?.()
    cancelIdle = undefined
    clearTimeout(settle)
    // Only prepareDetails may retry an outgoing sample, within its deadline.
    if (mode !== 'exiting') settle = setTimeout(schedule, 100)
  }

  layer.invalidate = invalidate
  const observer = new MutationObserver(invalidate)
  observer.observe(node, { childList: true, characterData: true, attributes: true, subtree: true })
  node.addEventListener('load', invalidate, true)
  document.fonts?.addEventListener('loadingdone', invalidate)
  if (mode === 'idle') schedule()

  return () => {
    clearTimeout(settle)
    cancelIdle?.()
    if (observer.takeRecords().length) layer.sample = undefined
    observer.disconnect()
    node.removeEventListener('load', invalidate, true)
    document.fonts?.removeEventListener('loadingdone', invalidate)
    layer.invalidate = undefined
  }
}

export type Details = { from: number; to: number }

// Raster failures resolve to undefined. Reject this pair immediately rather
// than waiting for another capture that can no longer affect the result.
async function requireDetail(sample: number | Promise<number | undefined>) {
  const value = await sample
  if (value === undefined) throw new Error('Detail unavailable')
  return value
}

// One deadline for both layers. Never change the blur of a running morph.
export function prepareDetails(
  exiting: SampleLayer,
  entering: SampleLayer,
  from: number | undefined,
  to: number | undefined,
  start: (details?: Details) => void,
) {
  if (from !== undefined && to !== undefined) {
    start({ from, to })
    return
  }

  const deadline = performance.now() + timeoutMs
  let pending = true
  const timer = setTimeout(() => finish(), timeoutMs)

  function cancel() {
    pending = false
    clearTimeout(timer)
  }

  function finish(details?: Details) {
    if (!pending) return
    cancel()
    if (!details) entering.sample = undefined
    start(details)
  }

  function sample(retry: boolean) {
    const a = from ?? capture(exiting)
    const b = to ?? capture(entering)
    void Promise.all([requireDetail(a), requireDetail(b)]).then(
      ([oldDetail, newDetail]) => {
        if (!pending) return
        if (performance.now() >= deadline) {
          finish()
          return
        }

        // A mount effect can change the artwork during its first capture.
        // Retry once, keeping the original deadline and the unaffected sample.
        if (
          (from === undefined && a !== exiting.sample) ||
          (to === undefined && b !== entering.sample)
        ) {
          if (retry) sample(false)
          else finish()
          return
        }
        finish({ from: oldDetail, to: newDetail })
      },
      () => finish(),
    )
  }

  sample(true)
  return cancel
}
