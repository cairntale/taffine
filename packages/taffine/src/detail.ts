import { calibratedDetail } from './calibration'

type Level = { pixels: Float32Array; width: number; height: number }

// Binomial filters. Measure the first half-pixel of blur without subsampling;
// thereafter halve the resolution, low-passing first to avoid aliasing.
const fine = [0.5, 0.5]
const coarse = [1, 4, 6, 4, 1].map(n => n / 16)

// Transpose on output so a second pass filters the other axis.
// Outside the image is transparent; include any energy spilling over the edge.
function filterRowsAndTranspose({ pixels, width, height }: Level, kernel: number[], step: number) {
  const size = Math.ceil((width + kernel.length - 1) / step)
  const out = new Float32Array(size * height * 4)
  for (let y = 0; y < height; y++) {
    let dest = 4 * y
    for (let x = 1 - kernel.length; x < width; x += step) {
      const end = Math.min(x + kernel.length, width)
      for (let k = Math.max(x, 0); k < end; k++) {
        const weight = kernel[k - x]
        const i = 4 * (y * width + k)
        for (let c = 0; c < 4; c++) out[dest + c] += weight * pixels[i + c]
      }
      dest += 4 * height
    }
  }
  return { pixels: out, width: height, height: size }
}

function energy(pixels: Float32Array) {
  let sum = 0
  for (let i = 0; i < pixels.length; i++) sum += pixels[i] * pixels[i]
  return sum
}

// Measure gradients at cell centers, including a transparent ring outside the
// bitmap. The two components then refer to the same point even on diagonals.
function forEachEdge({ data, width, height }: ImageData, visit: (dx: number, dy: number) => void) {
  for (let row = 0; row <= height; row++) {
    let left = 0
    let aboveLeft = 0
    for (let col = 0; col <= width; col++) {
      const i = 4 * (row * width + col) + 3
      const alpha = row < height && col < width ? data[i] : 0
      const above = row && col < width ? data[i - 4 * width] : 0
      const dx = alpha - left + above - aboveLeft
      const dy = alpha - above + left - aboveLeft
      if (dx || dy) visit(dx, dy)
      left = alpha
      aboveLeft = above
    }
  }
}

// Estimate the dominant edge normal modulo π, so opposite sides of a stroke
// reinforce each other. Compare total variation in that frame, not screen X/Y.
function edgeAlignment(image: ImageData) {
  let cos2 = 0
  let sin2 = 0
  forEachEdge(image, (dx, dy) => {
    const magnitude = Math.sqrt(dx * dx + dy * dy)
    cos2 += (dx * dx - dy * dy) / magnitude
    sin2 += (2 * dx * dy) / magnitude
  })
  const angle = Math.atan2(sin2, cos2) / 2
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  let normal = 0
  let tangent = 0
  forEachEdge(image, (dx, dy) => {
    normal += Math.abs(c * dx + s * dy)
    tangent += Math.abs(c * dy - s * dx)
  })
  return Math.abs(normal - tangent) / (normal + tangent)
}

// Collect the alpha moments and the premultiplied contrast field together.
function measureInk({ data, width, height }: ImageData) {
  const pixels = new Float32Array(data.length)
  const mid = data.BYTES_PER_ELEMENT === 1 ? 127.5 : 0.5
  const coverageScale = Math.sqrt(3) * mid
  let referenceEnergy = 0
  let mass = 0
  let weightedOpacity = 0
  let x = 0
  let y = 0
  let xx = 0
  let yy = 0
  let xy = 0
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const i = 4 * (row * width + col)
      const alpha = data[i + 3]
      if (!alpha) continue

      // Estimate local opacity from edge-sharing pixels. One opaque speck
      // must not set the reference opacity for an entire translucent panel.
      const peak = Math.max(
        alpha,
        col ? data[i - 1] : 0,
        col + 1 < width ? data[i + 7] : 0,
        row ? data[i - 4 * width + 3] : 0,
        row + 1 < height ? data[i + 4 * width + 3] : 0,
      )
      weightedOpacity += alpha * peak
      mass += alpha
      x += alpha * col
      y += alpha * row
      xx += alpha * col * col
      yy += alpha * row * row
      xy += alpha * col * row

      // Squared contrast averaged over black and white backdrops.
      const r = data[i] - mid
      const g = data[i + 1] - mid
      const b = data[i + 2] - mid
      pixels[i] = r * alpha
      pixels[i + 1] = g * alpha
      pixels[i + 2] = b * alpha
      pixels[i + 3] = coverageScale * alpha

      // A partial pixel can be a translucent fill (α²) or an antialiased
      // edge (α × local peak before averaging). Use the midpoint of these
      // two energy estimates only for the unfiltered reference.
      const contrast = r * r + g * g + b * b + coverageScale * coverageScale
      referenceEnergy += contrast * alpha * ((alpha + peak) / 2)
    }
  }
  if (!mass) return

  // Eigenvalues of the alpha-weighted covariance are independent of rotation.
  // Each square pixel contributes 1/12 variance along both principal axes.
  const vx = xx / mass - (x / mass) ** 2 + 1 / 12
  const vy = yy / mass - (y / mass) ** 2 + 1 / 12
  const cov = xy / mass - (x / mass) * (y / mass)
  const gap = Math.hypot(vx - vy, 2 * cov)
  const minor = 4 * Math.sqrt((vx + vy - gap) / 2)
  const major = 4 * Math.sqrt((vx + vy + gap) / 2)

  // Divide ink mass by its alpha-weighted mean local opacity. Uniform
  // dimming cancels, and transparent margins enter neither term.
  const area = (mass * mass) / weightedOpacity
  return {
    level: { pixels, width, height },
    referenceEnergy,
    span: minor,
    aspect: major / minor,
    density: area / (minor * major),
  }
}

/** Characteristic detail in image pixels: 4σ at 25% contrast energy loss. */
function measureFeatureSize(level: Level, before: number): number | undefined {
  const target = 0.75 * before
  let sigma = 0
  for (let spacing = 1; before > target; spacing *= 2) {
    const kernel = spacing === 1 ? fine : coarse
    const step = spacing === 1 ? 1 : 2
    level = filterRowsAndTranspose(filterRowsAndTranspose(level, kernel, step), kernel, step)

    // Each coarse filter adds one previous pixel squared in variance.
    const nextSigma = Math.sqrt(0.25 + (spacing * spacing - 1) / 3)
    // Each remaining sample represents spacing² original pixels.
    const after = energy(level.pixels) * spacing * spacing
    if (after <= target) {
      const fraction = (before - target) / (before - after)
      return 4 * (sigma + fraction * (nextSigma - sigma))
    }
    before = after
    sigma = nextSigma
  }
}

// Measure the whole bitmap once. Equal pixels at the same scale must yield
// the same detail size, regardless of how the content was rendered.
export function measureDetailSize(image: ImageData, rasterScale: number) {
  const ink = measureInk(image)
  if (!ink) return
  const featureSize = measureFeatureSize(ink.level, ink.referenceEnergy)
  if (featureSize === undefined) return
  const scale = 0.4 * ink.span
  const detail = Math.cbrt(featureSize * scale ** 2) / rasterScale
  return calibratedDetail(detail, {
    aspect: ink.aspect,
    density: ink.density,
    measureDirectionality: () => edgeAlignment(image),
    featureAreaRatio: (featureSize / scale) ** 2,
  })
}
