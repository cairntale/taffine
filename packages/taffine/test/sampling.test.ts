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
  stubObservers()
  const old = layer()
  const pending = Promise.withResolvers<number>()
  capture.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(7)
  const stop = watchDetail(old, 'idle')
  expect(capture).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(0)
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

it('resamples changed outgoing artwork without scheduling extra idle work', async () => {
  stubObservers()
  const old = layer()
  old.sample = Promise.resolve(2)
  const stop = watchDetail(old, 'exiting')
  const pending = Promise.withResolvers<number>()
  capture.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(5)
  const start = vi.fn()
  prepareDetails(old, layer(), undefined, undefined, start)
  old.node.dispatchEvent(new Event('load'))
  await vi.advanceTimersByTimeAsync(200)
  expect(capture).toHaveBeenCalledTimes(1)
  pending.resolve(7)
  await vi.advanceTimersByTimeAsync(0)
  expect(capture).toHaveBeenLastCalledWith(old.node, old.size)
  expect(start).toHaveBeenCalledExactlyOnceWith({ from: 5, to: 7 })
  stop()
  old.node.dispatchEvent(new Event('load'))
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
  expect(vi.getTimerCount()).toBe(0)
  pending.resolve(7)
  await vi.advanceTimersByTimeAsync(500)
  expect(start).toHaveBeenCalledTimes(1)
})

it('does not start a superseded transition', async () => {
  capture.mockResolvedValueOnce(7)
  const start = vi.fn()
  const cancel = prepareDetails(layer(), layer(), 3, undefined, start)
  cancel?.()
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
