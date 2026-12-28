import { expect, it, vi } from 'vitest'
import { calibratedDetail } from '../src/calibration'
import { measureDetailSize } from '../src/detail'
import { refineMorphBlur, resolveMorphTransition } from '../src/transition'

function bitmap(width: number, height: number, opacity: (x: number, y: number) => number) {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++)
    data[4 * i + 3] = opacity(i % width, Math.floor(i / width))
  return { width, height, data } as ImageData
}

// Compare perceived detail at a fixed display scale, not the transition's
// blur radius, which also depends on the other layer and the resize.
function detail(image: ImageData) {
  const value = measureDetailSize(image, 1)
  expect(value).toBeGreaterThan(0)
  return value!
}

function expectSameDetail(original: ImageData, transformed: ImageData) {
  const before = detail(original)
  const after = detail(transformed)
  // Allow half a sample at 1× for rasterization and downsampling phase.
  expect(Math.abs(after - before), `detail: ${before} → ${after} px`).toBeLessThanOrEqual(0.5)
}

// Supersample edge coverage rather than rotating an already pixelated bitmap.
function rotated(degrees: number, inside: (u: number, v: number) => boolean) {
  const angle = (degrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const samples = 4
  return bitmap(96, 96, (x, y) => {
    let hits = 0
    for (let i = 0; i < samples; i++) {
      for (let j = 0; j < samples; j++) {
        const dx = x + (i + 0.5) / samples - 48
        const dy = y + (j + 0.5) / samples - 48
        const u = Math.abs(dx * cos + dy * sin)
        const v = Math.abs(dy * cos - dx * sin)
        if (inside(u, v)) hits++
      }
    }
    return (255 * hits) / (samples * samples)
  })
}

it.each([30, 45, 90])('preserves detail when rotating parallel strokes by %i°', degrees => {
  const strokes = (u: number, v: number) => v < 28 && (u < 2 || Math.abs(u - 22) < 2)
  expectSameDetail(rotated(0, strokes), rotated(degrees, strokes))
})

it('measures the short span of a tilted rectangle rather than its screen projections', () => {
  const rectangle = (u: number, v: number) => u < 34 && v < 10
  expectSameDetail(rotated(0, rectangle), rotated(45, rectangle))
})

function corner(x: number, y: number) {
  return x >= 0 && x < 31 && y >= 0 && y < 27 && (x < 5 || y < 7) ? 255 : 0
}

it.each([
  [1, 0],
  [0, 1],
  [17, 13],
])('preserves detail when translating by (%i, %i) without clipping', (dx, dy) => {
  expectSameDetail(
    bitmap(48, 40, corner),
    bitmap(48, 40, (x, y) => corner(x - dx, y - dy)),
  )
})

it('preserves detail under reflection', () => {
  expectSameDetail(
    bitmap(31, 27, corner),
    bitmap(31, 27, (x, y) => corner(30 - x, y)),
  )
})

it('ignores transparent padding around an unchanged outline', () => {
  const outline = (x: number, y: number) => {
    const edge = Math.min(x, y, 47 - x, 47 - y)
    return edge >= 0 && edge < 4 ? 255 : 0
  }
  expectSameDetail(
    bitmap(48, 48, outline),
    bitmap(96, 96, (x, y) => outline(x - 24, y - 24)),
  )
})

it('does not increase detail size as a filled square becomes more transparent', () => {
  const alphas = [255, 204, 153, 102, 51, 26]
  const sizes = alphas.map(alpha => detail(bitmap(32, 32, () => alpha)))

  for (let i = 1; i < sizes.length; i++) {
    const step = `alpha: ${alphas[i - 1]} → ${alphas[i]}`
    expect(sizes[i], step).toBeLessThanOrEqual(sizes[i - 1] + 0.5)
  }
})

it('does not let one opaque pixel set the opacity of a translucent surface', () => {
  expectSameDetail(
    bitmap(32, 32, () => 102),
    bitmap(32, 32, (x, y) => (x === 0 && y === 0 ? 255 : 102)),
  )
})

it('ignores RGB values hidden by fully transparent pixels', () => {
  const image = bitmap(31, 27, corner)
  const before = detail(image)
  for (let i = 0; i < image.data.length; i += 4) {
    if (!image.data[i + 3]) image.data.fill(255, i, i + 3)
  }
  expect(detail(image)).toBe(before)
})

it('preserves the measured scale of parallel strokes and compact shapes', () => {
  for (const [density, directionality, aspect] of [
    [0.34, 0.71, 5],
    [0.59, 0, 6],
    [0.32, 0.06, 1.75],
  ]) {
    const measureDirectionality = () => directionality
    expect(
      calibratedDetail(12, { density, measureDirectionality, featureAreaRatio: 0.3, aspect }),
    ).toBe(12)
  }
})

it('only measures edge alignment when fine contours can affect the result', () => {
  const measureDirectionality = vi.fn(() => 0.1)
  const ink = { featureAreaRatio: 0.3, measureDirectionality }
  calibratedDetail(12, { ...ink, density: 0.7, aspect: 4 })
  calibratedDetail(12, { ...ink, density: 0.3, aspect: 1 })
  expect(measureDirectionality).not.toHaveBeenCalled()

  calibratedDetail(12, { ...ink, density: 0.3, aspect: 4 })
  expect(measureDirectionality).toHaveBeenCalledOnce()
})

it('balances fine contours without washing out a filled panel', () => {
  const fine = calibratedDetail(10, {
    density: 0.3,
    measureDirectionality: () => 0.1,
    featureAreaRatio: 0.09,
    aspect: 4,
  })
  expect(fine).toBeGreaterThan(25)
  expect(fine).toBeLessThan(35)
  const panel = calibratedDetail(118, {
    density: 0.71,
    measureDirectionality: () => 0.19,
    featureAreaRatio: 0.96,
    aspect: 1.5,
  })
  expect(panel).toBeGreaterThan(56)
  expect(panel).toBeLessThan(62)
})

it('counts right and bottom boundaries like explicit transparent neighbors', () => {
  const bars = (x: number, y: number) => (x < 17 && y < 6 && x % 4 === 0 && y !== 2 ? 255 : 0)
  const padded = detail(bitmap(18, 7, bars))
  expect(detail(bitmap(17, 7, bars))).toBeCloseTo(padded, 5)
  expect(detail(bitmap(18, 6, bars))).toBeCloseTo(padded, 5)
  expect(detail(bitmap(17, 6, bars))).toBeCloseTo(padded, 5)
})

it('accounts for edges on both sides even at the bitmap boundary', () => {
  const bars = (x: number, y: number) => (x % 4 === 0 && y !== 2 ? 255 : 0)
  const a = measureDetailSize(bitmap(17, 9, bars), 1)
  const b = measureDetailSize(
    bitmap(9, 17, (x, y) => bars(y, x)),
    1,
  )
  expect(a).toBeGreaterThan(0)
  expect(b).toBeCloseTo(a!, 5)
  expect(
    measureDetailSize(
      bitmap(1, 1, () => 1),
      1,
    ),
  ).toBeGreaterThan(0)
  expect(
    measureDetailSize(
      bitmap(1, 1, () => 0),
      1,
    ),
  ).toBeUndefined()
})

it('uses the same radii for direct and asynchronous pixel measurements', async () => {
  const from = { width: 32, height: 16 }
  const to = { width: 64, height: 24 }
  const d1 = measureDetailSize(
    bitmap(32, 16, x => (x % 3 === 0 ? 255 : 0)),
    1,
  )
  const d2 = measureDetailSize(
    bitmap(64, 24, () => 255),
    1,
  )
  const direct = resolveMorphTransition({
    from: { ...from, detailSize: d1 },
    to: { ...to, detailSize: d2 },
  })
  const refined = await refineMorphBlur(
    resolveMorphTransition({ from, to }),
    Promise.resolve(d1),
    Promise.resolve(d2),
  )
  expect(refined.enter).toEqual(direct.enter)
  expect(refined.exit).toEqual(direct.exit)
})
