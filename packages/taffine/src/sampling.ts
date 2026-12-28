import { capture, timeoutMs, whenIdle, type SampleLayer } from './sampleQueue'

export type { SampleLayer }

// Only the mounted content is speculative. A switch can join an in-flight
// capture immediately, without waiting for an idle callback to run.
export function watchDetail(layer: SampleLayer, mode: 'idle' | 'entering' | 'exiting') {
  const { node } = layer
  const canPrewarm = mode !== 'exiting' && typeof requestIdleCallback === 'function'
  let cancelIdle: (() => void) | undefined
  let settle: ReturnType<typeof setTimeout> | undefined

  function schedule() {
    if (cancelIdle || layer.sample) return
    cancelIdle = whenIdle(() => {
      cancelIdle = undefined
      if (!node.isConnected || layer.size.width <= 0 || layer.size.height <= 0) return
      void capture(layer)
    })
  }

  function invalidate() {
    layer.sample = undefined
    // Animated descendants can mutate every frame. Wait until they settle.
    cancelIdle?.()
    cancelIdle = undefined
    clearTimeout(settle)
    // Only prepareDetails may retry an outgoing sample, within its deadline.
    if (canPrewarm) settle = setTimeout(schedule, 100)
  }

  layer.invalidate = invalidate
  // SnapDOM inlines images independently. A load event alone doesn't make
  // the sample stale; DOM changes and layout resizes still invalidate it.
  const observer = new MutationObserver(invalidate)
  observer.observe(node, { childList: true, characterData: true, attributes: true, subtree: true })
  document.fonts?.addEventListener('loadingdone', invalidate)
  if (canPrewarm && mode === 'idle') schedule()

  return () => {
    clearTimeout(settle)
    cancelIdle?.()
    if (observer.takeRecords().length) layer.sample = undefined
    observer.disconnect()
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
  const controller = new AbortController()
  const { signal } = controller
  const timer = setTimeout(() => finish(), timeoutMs)

  function cancel() {
    controller.abort()
    clearTimeout(timer)
  }

  function finish(details?: Details) {
    if (signal.aborted) return
    cancel()
    start(details)
  }

  function sample(retry: boolean) {
    const a = from ?? capture(exiting, signal, deadline)
    const b = to ?? capture(entering, signal, deadline)
    void Promise.all([requireDetail(a), requireDetail(b)]).then(
      ([oldDetail, newDetail]) => {
        if (signal.aborted) return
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
