import { afterEach, expect, it, vi } from 'vitest'
import { sampleDetailSize } from '../src/raster'

const snapdom = vi.hoisted(() => vi.fn())
vi.mock('@zumer/snapdom', () => ({ snapdom }))

class NativeContext {
  drawElementImage() {}
}

const size = { width: 358, height: 252 }
const root = {
  isConnected: true,
  offsetWidth: size.width,
  offsetHeight: size.height,
} as HTMLElement

afterEach(() => {
  vi.unstubAllGlobals()
  snapdom.mockReset()
})

async function capture(layout = size) {
  const toCanvas = vi.fn().mockResolvedValue({ getContext: () => null })
  snapdom.mockResolvedValue({ toCanvas })
  await sampleDetailSize(root, layout)
  expect(snapdom).toHaveBeenCalledOnce()
  expect(toCanvas).toHaveBeenCalledOnce()
  return { options: snapdom.mock.calls[0][1], output: toCanvas.mock.calls[0][0] }
}

it('scales native capture uniformly and sets exact pixel dimensions only at export', async () => {
  vi.stubGlobal('CanvasRenderingContext2D', NativeContext)
  const { options, output } = await capture()
  expect(options).toMatchObject({ engine: 'html-in-canvas', embedFonts: 'auto', dpr: 1 })
  expect(options).not.toHaveProperty('width')
  expect(options).not.toHaveProperty('height')
  expect(options.scale).toBeCloseTo(133 / 358, 6)
  expect(output).toMatchObject({ width: 133, height: 94, scale: 1 })
})

it('preserves explicit SVG dimensions without drawElementImage', async () => {
  vi.stubGlobal('CanvasRenderingContext2D', class {})
  const { options, output } = await capture()
  expect(options).toMatchObject({
    engine: 'svg',
    embedFonts: 'auto',
    width: 133,
    height: 94,
  })
  expect(output).toMatchObject({ width: 133, height: 94 })
})

it('respects a supplied layout that differs from the element’s own dimensions', async () => {
  vi.stubGlobal('CanvasRenderingContext2D', NativeContext)
  const { options, output } = await capture({ width: 62, height: 48 })
  expect(options).toMatchObject({
    engine: 'svg',
    width: 62,
    height: 48,
  })
  expect(output).toMatchObject({ width: 62, height: 48 })
})
