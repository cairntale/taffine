import { spring } from 'motion'

/** Layout dimensions and optional visual measurements, all in CSS pixels. */
export interface MorphSize {
  width: number
  height: number
  /** Used to estimate text blur when detail is unavailable. Omit for graphics. */
  fontSize?: number
  /** Supply directly or measure with `sampleDetailSize`. Overrides the font-based estimate. */
  detailSize?: number
}

export interface MorphOptions {
  /**
   * Rebound strength relative to the destination size (0-1). Set to 0 for no rebound.
   * @default 0.15
   */
  elasticity?: number
  /**
   * Base response time in seconds. Larger size changes take longer. Nonpositive values
   * use the default rather than disabling the animation.
   * @default 0.35
   */
  duration?: number
  /**
   * Blur strength relative to visual detail, not a pixel radius. Set to 0 to
   * disable both blur and sampling in Taffine.
   * @default 0.35
   */
  blur?: number
}

export const defaultMorphOptions: Readonly<Required<MorphOptions>> = Object.freeze({
  elasticity: 0.15,
  duration: 0.35,
  blur: 0.35,
})

/** Motion configuration for size, position, or a shared progress value. */
export interface MorphSpringConfig {
  readonly type: 'spring'
  readonly stiffness: number
  readonly damping: number
  readonly restDelta: number
  readonly restSpeed: number
}

interface MorphFadeConfig {
  readonly type: 'tween'
  readonly delay: number
  readonly duration: number
  readonly ease: 'easeIn' | 'easeOut'
}

interface MorphBlur {
  /** Maximum screen-space radius in CSS pixels, before weighting by opacity. */
  readonly maxBlurPx: number
  /** `detailSize` uses a supplied detail size. `mixed` blends it with a fallback estimate. */
  readonly blurSource: 'off' | 'fallback' | 'detailSize' | 'mixed'
}

interface MorphLayerTransition extends MorphBlur {
  /** Motion opacity tween. Delay and duration are in seconds. */
  readonly fade: MorphFadeConfig
}

export interface MorphTransition {
  /** Current dimensions at the switch, including any interrupted motion. */
  readonly from: Readonly<MorphSize>
  readonly to: Readonly<MorphSize>
  /** Predicted travel past the target from rest, in CSS pixels on each axis. */
  readonly overshootPx: { readonly x: number; readonly y: number }
  /** Size-adjusted response time in seconds, not the spring's settling time. */
  readonly responseDuration: number
  readonly spring: MorphSpringConfig
  /** Size-adjusted blur multiplier applied to each layer's visual detail. */
  readonly blurStrength: number
  readonly enter: MorphLayerTransition
  readonly exit: MorphLayerTransition
}

interface MorphTransitionInput extends MorphOptions {
  from: MorphSize
  to: MorphSize
}

function relativeTravel(a: number, b: number) {
  return a > 0 && b > 0 ? Math.abs(a - b) / Math.min(a, b) : 0
}

// Calibrated for about 37% extra time on a 16× by 7× resize.
function sizeCompensation(widthTravel: number, heightTravel: number) {
  const x = Math.log2(1 + widthTravel)
  const y = Math.log2(1 + heightTravel)
  return 1 + 0.0205 * (x + y + x * y)
}

// Both axes share one spring. Limit overshoot relative to the destination
// so a shrinking axis stays positive even when the other expands.
function rebound(from: MorphSize, to: MorphSize, travel: number, elasticity: number) {
  const dx = Math.abs(to.width - from.width)
  const dy = Math.abs(to.height - from.height)
  const maxTargetRelativeChange = Math.max(
    to.width > 0 ? dx / to.width : 0,
    to.height > 0 ? dy / to.height : 0,
  )
  const relativeSizeChange = travel / (1 + travel)
  const overshootRatio =
    maxTargetRelativeChange && elasticity > 0 && elasticity <= 1
      ? -Math.expm1(-elasticity * relativeSizeChange) / maxTargetRelativeChange
      : 0
  const logAttenuation = overshootRatio ? -Math.log(overshootRatio) : 0
  return {
    dampingRatio: overshootRatio ? logAttenuation / Math.hypot(Math.PI, logAttenuation) : 1,
    overshootPx: { x: dx * overshootRatio, y: dy * overshootRatio },
  }
}

// From rest, target 90% travel halfway through the response time.
// Even at critical damping the unit spring reaches 90% before t = 4.
function solveAngularFrequency(dampingRatio: number, duration: number) {
  const unitSpring = spring({
    keyframes: [0, 1],
    stiffness: 1,
    damping: 2 * dampingRatio,
    restDelta: 0,
  })
  let low = 0
  let high = 4
  for (let i = 0; i < 14; i++) {
    const mid = (low + high) / 2
    if (unitSpring.next(mid * 1000).value < 0.9) low = mid
    else high = mid
  }
  return (low + high) / duration
}

function axisVelocityScale(
  from: number,
  to: number,
  overshootPx: number,
  velocity: number,
  { stiffness, damping }: MorphSpringConfig,
) {
  if (!velocity || from <= 0 || to <= 0) return 1

  const minimumFromRest = from <= to ? from : to - overshootPx
  const floor = minimumFromRest / 2
  const offset = from - to
  const decayRate = damping / 2
  const dampedAngularFrequency = Math.sqrt(Math.max(0, stiffness - decayRate ** 2))

  function clearsFloor(initialVelocity: number) {
    // The first trough is the deepest. Solve for the first upward zero crossing
    // of velocity, whose oscillating part is v cos(ωt) − coefficient sin(ωt) / ω.
    const coefficient = stiffness * offset + decayRate * initialVelocity
    let timeToMinimum: number
    if (dampedAngularFrequency > 0) {
      timeToMinimum =
        (Math.atan2(initialVelocity * dampedAngularFrequency, coefficient) + Math.PI) /
        dampedAngularFrequency
    } else {
      // At critical damping the expression reduces to v − coefficient × t.
      if (initialVelocity >= 0 || coefficient >= 0) return true
      timeToMinimum = initialVelocity / coefficient
    }

    const amplitude =
      Math.hypot(initialVelocity + decayRate * offset, dampedAngularFrequency * offset) /
      Math.sqrt(stiffness)
    return to - amplitude * Math.exp(-decayRate * timeToMinimum) >= floor
  }

  // Keep full momentum up to half the safe speed, then approach the limit
  // with a matching slope at the join. Search only on fast interruptions.
  if (clearsFloor(2 * velocity)) return 1
  let low = 0
  let high = 1
  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2
    if (clearsFloor(2 * velocity * mid)) low = mid
    else high = mid
  }

  // low is the safe speed divided by twice the incoming speed.
  return low * (2 - low)
}

/**
 * Fraction of incoming velocity to retain when interrupting a morph (0-1).
 * Pass signed width and height velocities in CSS px/s at `transition.from`.
 * Apply the same factor to both axes, or to the progress velocity if a single
 * progress value interpolates the two sizes linearly.
 */
export function resolveMorphVelocityScale(
  transition: MorphTransition,
  velocity: { width: number; height: number },
): number {
  const { from, to, overshootPx, spring } = transition
  return Math.min(
    axisVelocityScale(from.width, to.width, overshootPx.x, velocity.width, spring),
    axisVelocityScale(from.height, to.height, overshootPx.y, velocity.height, spring),
  )
}

function resolveFades(
  responseDuration: number,
  dampingRatio: number,
  angularFrequency: number,
): { enter: MorphFadeConfig; exit: MorphFadeConfig } {
  // End the handoff at the predicted first crossing from rest, before rebound.
  // Without a crossing, fade both layers together.
  const firstCrossingTime =
    dampingRatio < 1
      ? Math.acos(-dampingRatio) / (angularFrequency * Math.sqrt(1 - dampingRatio ** 2))
      : null
  const enterDelay = firstCrossingTime === null ? 0 : firstCrossingTime * 0.2
  const fadeDuration = (firstCrossingTime ?? responseDuration) - enterDelay

  return {
    exit: {
      type: 'tween',
      delay: 0,
      duration: fadeDuration,
      // Mirror a delayed entry. Synchronous fades stay complementary.
      ease: enterDelay > 0 ? 'easeIn' : 'easeOut',
    },
    enter: { type: 'tween', delay: enterDelay, duration: fadeDuration, ease: 'easeOut' },
  }
}

function baseBlur(size: MorphSize, strength: number): MorphBlur {
  if (!strength) return { maxBlurPx: 0, blurSource: 'off' }
  if (size.detailSize !== undefined) {
    return { maxBlurPx: strength * size.detailSize, blurSource: 'detailSize' }
  }
  const side = Math.min(size.width, size.height)
  const estimate = size.fontSize ? Math.sqrt(size.fontSize * side) : 0.4 * side
  return { maxBlurPx: strength * estimate, blurSource: 'fallback' }
}

// As the smaller layer stretches, use the larger layer's blur for the extra area.
function screenBlur(size: MorphSize, other: MorphSize, strength: number): MorphBlur {
  const own = baseBlur(size, strength)
  const area = size.width * size.height
  const otherArea = other.width * other.height
  if (!strength || area <= 0 || area >= otherArea) return own
  const coverage = area / otherArea
  const otherBlur = baseBlur(other, strength)
  return {
    maxBlurPx: coverage * own.maxBlurPx + (1 - coverage) * otherBlur.maxBlurPx,
    blurSource: own.blurSource === otherBlur.blurSource ? own.blurSource : 'mixed',
  }
}

/** Resolves a Motion-ready transition synchronously, without measuring the DOM. */
export function resolveMorphTransition({
  from,
  to,
  elasticity = defaultMorphOptions.elasticity,
  duration = defaultMorphOptions.duration,
  blur = defaultMorphOptions.blur,
}: MorphTransitionInput): MorphTransition {
  const widthTravel = relativeTravel(from.width, to.width)
  const heightTravel = relativeTravel(from.height, to.height)
  const travel = Math.max(widthTravel, heightTravel)
  const sizeFactor = sizeCompensation(widthTravel, heightTravel)
  const responseDuration = (duration > 0 ? duration : defaultMorphOptions.duration) * sizeFactor
  const blurStrength = Math.max(0, blur) / Math.sqrt(sizeFactor)
  const { dampingRatio, overshootPx } = rebound(from, to, travel, elasticity)
  const angularFrequency = solveAngularFrequency(dampingRatio, responseDuration)
  const fades = resolveFades(responseDuration, dampingRatio, angularFrequency)

  return {
    from,
    to,
    overshootPx,
    responseDuration,
    spring: {
      type: 'spring',
      stiffness: angularFrequency ** 2,
      damping: 2 * dampingRatio * angularFrequency,
      restDelta: 0.002,
      restSpeed: 0.01,
    },
    blurStrength,
    enter: { fade: fades.enter, ...screenBlur(to, from, blurStrength) },
    exit: { fade: fades.exit, ...screenBlur(from, to, blurStrength) },
  }
}

/**
 * Updates blur from asynchronous detail samples without changing spring or fade
 * timing. An unavailable sample (`undefined`) falls back to a size-based estimate.
 */
export async function refineMorphBlur(
  transition: MorphTransition,
  exitDetail: Promise<number | undefined>,
  enterDetail: Promise<number | undefined>,
): Promise<MorphTransition> {
  const [exitDetailSize, enterDetailSize] = await Promise.all([exitDetail, enterDetail])
  const from = { ...transition.from, detailSize: exitDetailSize }
  const to = { ...transition.to, detailSize: enterDetailSize }
  return {
    ...transition,
    from,
    to,
    enter: { ...transition.enter, ...screenBlur(to, from, transition.blurStrength) },
    exit: { ...transition.exit, ...screenBlur(from, to, transition.blurStrength) },
  }
}
