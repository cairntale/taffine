import type { SnapdomPlugin } from '@zumer/snapdom'
import { measureDetailSize } from './detail'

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

/**
 * Samples a rendered clone at the supplied layout size. Returns the characteristic
 * detail size in CSS pixels, or `undefined` if capture or measurement fails.
 */
export async function sampleDetailSize(root: HTMLElement, size: { width: number; height: number }) {
  const { width, height } = size
  if (width <= 0 || height <= 0 || !root.isConnected) return

  try {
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
    return measureDetailSize(image, rasterScale)
  } catch {
    return
  }
}
