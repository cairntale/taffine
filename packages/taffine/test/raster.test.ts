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

function samplePixels(data: Uint8ClampedArray, textContent: string, tagName = 'SPAN') {
  const width = 4
  const height = 4
  const node = { isConnected: true, offsetWidth: width, offsetHeight: height, tagName, textContent }
  const image = { data, width, height }
  snapdom.mockResolvedValue({
    toCanvas: async () => ({ width, height, getContext: () => ({ getImageData: () => image }) }),
  })
  return sampleDetailSize(node as HTMLElement, { width, height })
}

it('measures the same rendered glyph equally as a bitmap, SVG, element or text', async () => {
  const pixels = new Uint8ClampedArray(4 * 4 * 4)
  for (const i of [0, 1, 2, 5, 9, 13]) pixels[4 * i + 3] = 255
  const image = await samplePixels(pixels.slice(), '', 'IMG')
  expect(image).toBeGreaterThan(0)
  expect(await samplePixels(pixels.slice(), '', 'svg')).toBe(image)
  expect(await samplePixels(pixels.slice(), '', 'DIV')).toBe(image)
  expect(await samplePixels(pixels.slice(), 'T')).toBe(image)
})

it('responds to visible detail but not to text in a transparent capture', async () => {
  const solid = new Uint8ClampedArray(4 * 4 * 4).fill(255)
  const striped = solid.slice()
  for (let i = 0; i < striped.length; i += 8) striped.fill(0, i, i + 3)
  const coarse = await samplePixels(solid, 'T')
  const fine = await samplePixels(striped, 'T')
  expect(coarse).toBeGreaterThan(0)
  expect(fine).toBeLessThan(coarse!)
  expect(await samplePixels(new Uint8ClampedArray(solid.length), 'T')).toBeUndefined()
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
