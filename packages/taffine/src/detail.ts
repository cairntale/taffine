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

// A solid disc has standard deviation diameter / 4 on either axis.
// Use the narrower spread of visible ink so padding and long rows do not
// dictate the perceived scale of an icon.
export function graphicSpan({ data, width }: ImageData) {
  let mass = 0
  let x = 0
  let y = 0
  let xx = 0
  let yy = 0
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]
    if (!alpha) continue
    const col = (i / 4) % width
    const row = Math.floor(i / 4 / width)
    mass += alpha
    x += alpha * col
    y += alpha * row
    xx += alpha * col * col
    yy += alpha * row * row
  }
  if (!mass) return 0
  const variance = Math.min(xx / mass - (x / mass) ** 2, yy / mass - (y / mass) ** 2)
  // A sample covers a unit pixel, whose own variance is 1/12.
  return 4 * Math.sqrt(variance + 1 / 12)
}

/** Characteristic detail in image pixels: 4σ at 25% contrast energy loss. */
export function measureFeatureSize(image: ImageData): number | undefined {
  const { data, width, height } = image
  const pixels = new Float32Array(data.length)

  // Premultiplied RGB centered at gray, plus coverage. Squared distance
  // tracks mean squared contrast over black and white backdrops.
  const mid = data.BYTES_PER_ELEMENT === 1 ? 127.5 : 0.5
  const coverageScale = Math.sqrt(3) * mid
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]
    pixels[i] = (data[i] - mid) * alpha
    pixels[i + 1] = (data[i + 1] - mid) * alpha
    pixels[i + 2] = (data[i + 2] - mid) * alpha
    pixels[i + 3] = coverageScale * alpha
  }

  let level: Level = { pixels, width, height }
  let before = energy(pixels)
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
