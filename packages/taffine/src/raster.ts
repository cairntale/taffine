import type { SnapdomPlugin } from '@zumer/snapdom'
import { graphicSpan, measureFeatureSize } from './detail'

const maxSide = 256
const pixelBudget = 12_288

// Reset only the root: descendant transforms and effects belong to the artwork.
const normalizeLayerClone: SnapdomPlugin = {
  name: 'taffine-normalize-layer',
  afterClone({ clone }) {
    if (!clone) return
    for (const property of ['transform', 'scale', 'filter']) {
      clone.style.setProperty(property, 'none', 'important')
    }
    clone.style.setProperty('opacity', '1', 'important')
    clone.style.setProperty('visibility', 'visible', 'important')
  },
}

function measureTextLayout(root: HTMLElement, height: number) {
  if (!root.textContent?.trim()) return
  const bounds = root.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  const boxes: DOMRect[] = []
  let top = Infinity
  let bottom = -Infinity
  let totalTextWidth = 0
  let weightedFontSizeSum = 0
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    if (!node.textContent?.trim() || !node.parentElement) continue
    range.selectNodeContents(node)
    const fontSize = parseFloat(getComputedStyle(node.parentElement).fontSize)
    for (const box of range.getClientRects()) {
      if (!box.width || !box.height) continue
      boxes.push(box)
      weightedFontSizeSum += fontSize * box.width
      totalTextWidth += box.width
      top = Math.min(top, box.top)
      bottom = Math.max(bottom, box.bottom)
    }
  }
  if (!totalTextWidth) return
  return {
    boxes,
    bounds,
    weightedFontSize: weightedFontSizeSum / totalTextWidth,
    textHeight: ((bottom - top) * height) / bounds.height,
  }
}

type TextLayout = NonNullable<ReturnType<typeof measureTextLayout>>

// Follow connected ink beyond the text boxes so a solid button background
// isn't split between lettering and artwork or counted twice.
function extractTextPixels(image: ImageData, { boxes, bounds }: TextLayout) {
  const { data, width, height } = image
  const textImage = new ImageData(width, height)
  const queue = new Uint32Array(width * height)
  let count = 0
  let textInk = 0

  function visit(pixel: number) {
    const i = 4 * pixel
    const alpha = data[i + 3]
    if (!alpha) return
    textInk += alpha
    textImage.data[i] = data[i]
    textImage.data[i + 1] = data[i + 1]
    textImage.data[i + 2] = data[i + 2]
    textImage.data[i + 3] = alpha
    data[i + 3] = 0
    queue[count++] = pixel
  }

  const sx = width / bounds.width
  const sy = height / bounds.height
  for (const box of boxes) {
    const left = Math.max(0, Math.floor((box.left - bounds.left) * sx))
    const right = Math.min(width, Math.ceil((box.right - bounds.left) * sx))
    const top = Math.max(0, Math.floor((box.top - bounds.top) * sy))
    const bottom = Math.min(height, Math.ceil((box.bottom - bounds.top) * sy))
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) visit(y * width + x)
    }
  }
  for (let i = 0; i < count; i++) {
    const p = queue[i]
    if (p % width) visit(p - 1)
    if ((p + 1) % width) visit(p + 1)
    if (p >= width) visit(p - width)
    if (p + width < queue.length) visit(p + width)
  }

  let graphicInk = 0
  for (let i = 3; i < data.length; i += 4) graphicInk += data[i]
  return { textImage, graphicShare: graphicInk ? graphicInk / (textInk + graphicInk) : 0 }
}

function graphicDetailSize(image: ImageData, rasterScale: number) {
  const featureSize = measureFeatureSize(image)
  if (featureSize === undefined) return
  return Math.cbrt(featureSize * (0.4 * graphicSpan(image)) ** 2) / rasterScale
}

function contentDetailSize(image: ImageData, rasterScale: number, text?: TextLayout) {
  if (!text) return graphicDetailSize(image, rasterScale)

  // Measure the full span first. extractTextPixels clears alpha in place.
  const span = Math.max(text.textHeight, graphicSpan(image) / rasterScale)
  const { textImage, graphicShare } = extractTextPixels(image, text)
  const textFeatureSize = measureFeatureSize(textImage)
  if (textFeatureSize === undefined) return graphicDetailSize(image, rasterScale)

  // Limit the influence of solid backgrounds on the estimated glyph size.
  const glyphSize = 2 / (1 / text.weightedFontSize + rasterScale / (8 * textFeatureSize))
  const textDetail = Math.cbrt(glyphSize ** 2 * span)
  if (!graphicShare) return textDetail

  // Combine blur variances, weighting the artwork by its share of visible ink.
  const graphicDetail = graphicDetailSize(image, rasterScale) ?? 0
  return Math.hypot(textDetail, graphicDetail * Math.sqrt(graphicShare))
}

/**
 * Samples a rendered clone at the supplied layout size. Returns the characteristic
 * detail size in CSS pixels, or `undefined` if capture or measurement fails.
 */
export async function sampleDetailSize(root: HTMLElement, size: { width: number; height: number }) {
  const { width, height } = size
  if (width <= 0 || height <= 0 || !root.isConnected) return

  try {
    const text = measureTextLayout(root, height)
    const rasterScale = Math.min(
      1,
      maxSide / Math.max(width, height),
      Math.sqrt(pixelBudget / (width * height)),
    )
    const { snapdom } = await import('@zumer/snapdom')
    if (!root.isConnected) return
    const output = {
      width: Math.ceil(width * rasterScale),
      height: Math.ceil(height * rasterScale),
    }
    // Native capture scales the element's layout box. Keep SVG when a
    // caller supplies a different size so the pixel budget still holds.
    const layoutWidth = Math.round(width)
    const layoutHeight = Math.round(height)
    const useNative =
      typeof CanvasRenderingContext2D !== 'undefined' &&
      'drawElementImage' in CanvasRenderingContext2D.prototype &&
      layoutWidth > 0 &&
      layoutHeight > 0 &&
      root.offsetWidth === layoutWidth &&
      root.offsetHeight === layoutHeight
    // Explicit dimensions at capture time force SVG. Apply them at export
    // instead so both engines return the same rounded sampling grid.
    const capture = await snapdom(root, {
      engine: useNative ? 'html-in-canvas' : 'svg',
      ...(useNative
        ? { scale: Math.min(1, output.width / layoutWidth, output.height / layoutHeight) }
        : output),
      embedFonts: 'auto',
      dpr: 1,
      plugins: [normalizeLayerClone],
      exclude: 'input, textarea, select, [contenteditable], iframe',
      placeholders: false,
    })
    const canvas = await capture.toCanvas({ ...output, scale: 1 })
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
    return contentDetailSize(image, rasterScale, text)
  } catch {
    return
  }
}
