import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { sampleDetailSize } from '../src/raster'
import { prepareDetails, watchDetail, type SampleLayer } from '../src/sampling'

vi.mock('../src/raster', () => ({ sampleDetailSize: vi.fn() }))
const capture = vi.mocked(sampleDetailSize)

function layer(): SampleLayer {
  const node = Object.assign(new EventTarget(), { isConnected: true }) as HTMLElement
  return { node, size: { width: 100, height: 20 } }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  capture.mockReset()
})

function stubObservers() {
  vi.stubGlobal('requestIdleCallback', undefined)
  vi.stubGlobal('document', {})
  vi.stubGlobal(
    'MutationObserver',
    class {
      observe() {}
      takeRecords() {
        return []
      }
      disconnect() {}
    },
  )
}

it('joins idle work and starts only when both details are ready', async () => {
  const frame = idleFrames()
  const old = layer()
  const pending = Promise.withResolvers<number>()
  capture.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(7)
  const stop = watchDetail(old, 'idle')
  expect(capture).not.toHaveBeenCalled()
  frame(8)
  expect(capture).toHaveBeenCalledWith(old.node, old.size)
  stop()

  const start = vi.fn()
  prepareDetails(old, layer(), undefined, undefined, start)
  await vi.advanceTimersByTimeAsync(20)
  expect(capture).toHaveBeenCalledTimes(2)
  expect(start).not.toHaveBeenCalled()
  pending.resolve(3)
  await vi.advanceTimersByTimeAsync(0)
  expect(start).toHaveBeenCalledExactlyOnceWith({ from: 3, to: 7 })
  expect(vi.getTimerCount()).toBe(0)
})

it('captures both missing layers in parallel and ignores late results', async () => {
  const pending = Promise.withResolvers<number>()
  capture.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(7)
  const start = vi.fn()
  prepareDetails(layer(), layer(), undefined, undefined, start)
  expect(capture).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(499)
  expect(start).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(start).toHaveBeenCalledExactlyOnceWith(undefined)
  pending.resolve(3)
  await vi.advanceTimersByTimeAsync(100)
  expect(start).toHaveBeenCalledTimes(1)
})

it('retries only invalidated content within the original deadline', async () => {
  const pending = Promise.withResolvers<number>()
  capture.mockReturnValueOnce(pending.promise).mockReturnValueOnce(new Promise(() => {}))
  const target = layer()
  const start = vi.fn()
  prepareDetails(layer(), target, 3, undefined, start)
  await vi.advanceTimersByTimeAsync(400)
  target.sample = undefined
  pending.resolve(7)
  await vi.advanceTimersByTimeAsync(99)
  expect(capture).toHaveBeenCalledTimes(2)
  expect(start).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(start).toHaveBeenCalledExactlyOnceWith(undefined)
})

it('keeps cached and in-flight samples when resources load during a switch', async () => {
  stubObservers()
  const old = layer()
  const target = layer()
  const cached = Promise.resolve(2)
  old.sample = cached
  capture.mockResolvedValue(7)
  const leave = watchDetail(old, 'exiting')
  const enter = watchDetail(target, 'entering')
  const start = vi.fn()
  prepareDetails(old, target, undefined, undefined, start)

  old.node.dispatchEvent(new Event('load'))
  target.node.dispatchEvent(new Event('load'))
  await vi.advanceTimersByTimeAsync(0)

  expect(old.sample).toBe(cached)
  expect(capture).toHaveBeenCalledExactlyOnceWith(target.node, target.size)
  expect(start).toHaveBeenCalledExactlyOnceWith({ from: 2, to: 7 })
  leave()
  enter()
})

it('resamples changed outgoing artwork without scheduling extra idle work', async () => {
  idleFrames()
  const old = layer()
  old.sample = Promise.resolve(2)
  const stop = watchDetail(old, 'exiting')
  const pending = Promise.withResolvers<number>()
  capture.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(5)
  const start = vi.fn()
  prepareDetails(old, layer(), undefined, undefined, start)
  const timers = vi.getTimerCount()
  old.invalidate!()
  expect(vi.getTimerCount()).toBe(timers)
  await vi.advanceTimersByTimeAsync(200)
  expect(capture).toHaveBeenCalledTimes(1)
  pending.resolve(7)
  await vi.advanceTimersByTimeAsync(0)
  expect(capture).toHaveBeenLastCalledWith(old.node, old.size)
  expect(start).toHaveBeenCalledExactlyOnceWith({ from: 5, to: 7 })
  stop()
  expect(old.invalidate).toBeUndefined()
  expect(old.sample).toBeDefined()
})

it.each(['old', 'new'])('falls back immediately if the %s capture fails first', async failed => {
  const pending = Promise.withResolvers<number>()
  const unavailable = Promise.resolve(undefined)
  capture.mockReturnValueOnce(failed === 'old' ? unavailable : pending.promise)
  capture.mockReturnValueOnce(failed === 'new' ? unavailable : pending.promise)
  const start = vi.fn()
  prepareDetails(layer(), layer(), undefined, undefined, start)
  await vi.advanceTimersByTimeAsync(0)
  expect(start).toHaveBeenCalledExactlyOnceWith(undefined)
  pending.resolve(7)
  await vi.advanceTimersByTimeAsync(0)
  expect(vi.getTimerCount()).toBe(0)
  await vi.advanceTimersByTimeAsync(500)
  expect(start).toHaveBeenCalledTimes(1)
})

it('does not start a superseded transition', async () => {
  capture.mockResolvedValueOnce(7)
  const start = vi.fn()
  const cancel = prepareDetails(layer(), layer(), 3, undefined, start)
  cancel?.()
  await vi.advanceTimersByTimeAsync(0)
  expect(vi.getTimerCount()).toBe(0)
  await vi.advanceTimersByTimeAsync(500)
  expect(start).not.toHaveBeenCalled()
})

it('starts synchronously with two precomputed details', () => {
  const start = vi.fn()
  prepareDetails(layer(), layer(), 3, 7, start)
  expect(start).toHaveBeenCalledExactlyOnceWith({ from: 3, to: 7 })
  expect(capture).not.toHaveBeenCalled()
  expect(vi.getTimerCount()).toBe(0)
})

function idleFrames() {
  stubObservers()
  let next: IdleRequestCallback | undefined
  vi.stubGlobal('requestIdleCallback', (callback: IdleRequestCallback) => {
    expect(next).toBeUndefined()
    next = callback
    return 1
  })
  vi.stubGlobal('cancelIdleCallback', () => {
    next = undefined
  })
  return (budget: number) => {
    const callback = next
    next = undefined
    expect(callback).toBeDefined()
    callback?.({ didTimeout: false, timeRemaining: () => budget })
  }
}

it('requires fresh idle budget for each capture across instances', async () => {
  const frame = idleFrames()
  const pending = Promise.withResolvers<number>()
  capture.mockReturnValueOnce(pending.promise).mockResolvedValue(2)
  const first = layer()
  const second = layer()
  const stop = [first, second, layer()].map(item => watchDetail(item, 'idle'))
  frame(1)
  expect(capture).not.toHaveBeenCalled()
  frame(8)
  expect(capture).toHaveBeenCalledExactlyOnceWith(first.node, first.size)
  stop[2]()
  pending.resolve(1)
  await vi.advanceTimersByTimeAsync(0)
  expect(capture).toHaveBeenCalledTimes(1)
  frame(8)
  expect(capture).toHaveBeenLastCalledWith(second.node, second.size)
  await vi.advanceTimersByTimeAsync(0)
  stop[0]()
  stop[1]()
})

it('promotes a waiting layer and serves switches before more idle work', async () => {
  const frame = idleFrames()
  const old = layer()
  const background = layer()
  const stop = watchDetail(background, 'idle')
  const leave = watchDetail(old, 'idle')
  const pending = Promise.withResolvers<number>()
  capture.mockReturnValueOnce(pending.promise).mockResolvedValue(3)
  leave()
  const start = vi.fn()
  prepareDetails(old, layer(), undefined, undefined, start)
  expect(capture).toHaveBeenCalledTimes(2)
  expect(capture).toHaveBeenNthCalledWith(1, old.node, old.size)
  pending.resolve(2)
  await vi.advanceTimersByTimeAsync(0)
  expect(start).toHaveBeenCalledExactlyOnceWith({ from: 2, to: 3 })
  frame(8)
  expect(capture).toHaveBeenCalledTimes(3)
  expect(capture).toHaveBeenLastCalledWith(background.node, background.size)
  await vi.advanceTimersByTimeAsync(0)
  stop()
})

it('limits concurrent captures and removes superseded queued work', async () => {
  const first = Promise.withResolvers<number>()
  const second = Promise.withResolvers<number>()
  capture
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise)
    .mockResolvedValue(5)
  prepareDetails(layer(), layer(), undefined, undefined, vi.fn())
  const old = layer()
  const cancelled = vi.fn()
  const cancel = prepareDetails(old, layer(), undefined, undefined, cancelled)
  cancel?.()
  const start = vi.fn()
  prepareDetails(old, layer(), undefined, undefined, start)
  expect(capture).toHaveBeenCalledTimes(2)
  first.resolve(3)
  await vi.advanceTimersByTimeAsync(0)
  expect(capture).toHaveBeenCalledTimes(4)
  expect(capture).toHaveBeenNthCalledWith(3, old.node, old.size)
  expect(cancelled).not.toHaveBeenCalled()
  expect(start).toHaveBeenCalledExactlyOnceWith({ from: 5, to: 5 })
  second.resolve(4)
  await vi.advanceTimersByTimeAsync(0)
  expect(vi.getTimerCount()).toBe(0)
})

it('counts queue time toward the deadline and recovers from stalled captures', async () => {
  capture.mockReturnValue(new Promise(() => {}))
  prepareDetails(layer(), layer(), undefined, undefined, vi.fn())
  const start = vi.fn()
  prepareDetails(layer(), layer(), undefined, undefined, start)
  await vi.advanceTimersByTimeAsync(500)
  expect(start).toHaveBeenCalledExactlyOnceWith(undefined)
  expect(capture).toHaveBeenCalledTimes(2)
  capture.mockResolvedValue(3)
  const next = vi.fn()
  prepareDetails(layer(), layer(), undefined, undefined, next)
  await vi.advanceTimersByTimeAsync(0)
  expect(next).toHaveBeenCalledExactlyOnceWith({ from: 3, to: 3 })
  expect(vi.getTimerCount()).toBe(0)
})

it('samples only on demand without requestIdleCallback', async () => {
  stubObservers()
  const old = layer()
  const stop = watchDetail(old, 'idle')
  old.invalidate!()
  expect(vi.getTimerCount()).toBe(0)
  expect(capture).not.toHaveBeenCalled()
  stop()

  capture.mockResolvedValueOnce(3).mockResolvedValueOnce(7)
  const start = vi.fn()
  prepareDetails(old, layer(), undefined, undefined, start)
  expect(capture).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(0)
  expect(start).toHaveBeenCalledExactlyOnceWith({ from: 3, to: 7 })
})
