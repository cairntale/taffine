// The calibration operates only on the current raster. It does not depend
// on a particular transition, DOM markup, capture promise or example.
export interface InkMetrics {
  aspect: number
  density: number
  /** Feature area relative to a solid shape of the same short span. */
  featureAreaRatio: number
  measureDirectionality: () => number
}

function ramp(low: number, high: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}

export function calibratedDetail(detail: number, ink: InkMetrics) {
  // Separated, fine marks need more blur to hide the overlapping contours.
  // Parallel strokes and solid shapes already blend at the measured scale.
  // A uniform rectangle's 4σ spans enclose 4/3 of its actual area.
  const fill = (4 / 3) * ink.density
  const compact = (1 - ramp(1.8, 2.6, ink.aspect)) * ramp(0.15, 0.27, fill)
  const sparse = (1 - compact) * (1 - ramp(0.4, 0.49, ink.density))

  // Roll off when a single broad feature approaches the scale of the
  // whole shape. Transparent margins cannot change either measurement.
  const filled = ramp(0.65, 0.93, ink.featureAreaRatio)
  const broad = detail / Math.sqrt(1 + filled * (detail / 68) ** 2)
  if (sparse === 0) return broad

  // Only the fine-contour contribution needs the two edge scans.
  const balanced = 1 - ramp(0.35, 0.6, ink.measureDirectionality())
  const fine = (48 * detail) / Math.hypot(11, detail)
  return broad + (fine - broad) * sparse * balanced
}
