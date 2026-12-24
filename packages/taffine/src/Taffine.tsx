import {
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type Key,
  type ReactNode,
} from 'react'
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  type MotionValue,
} from 'motion/react'
import MorphLayer, { type LayerMeasurement, type StartExit } from './MorphLayer'
import { sampleDetailSize } from './raster'
import {
  defaultMorphOptions,
  refineMorphBlur,
  resolveMorphTransition,
  resolveMorphVelocityScale,
  type MorphOptions,
  type MorphSize,
  type MorphSpringConfig,
  type MorphTransition,
} from './transition'
import sheet from './Taffine.css'

export interface TaffineProps extends MorphOptions {
  children: ReactNode
  /**
   * Change this key to trigger a morph. Without it, strings, numbers and booleans
   * use their string value, and keyed elements use their React key.
   * All other children share one identity.
   */
  morphKey?: Key
  /**
   * Tag for the container and its layers.
   * @default 'span'
   */
  as?: 'span' | 'div'
  /**
   * Emits `true` when an animated switch starts and `false` when the active layer
   * finishes fading in, even if the spring is still moving. Interrupting a fade
   * does not emit another `true`. Instant switches with reduced motion skip this cycle.
   */
  onMorphingChange?: (morphing: boolean) => void
  /**
   * Runs for each animated switch, including interruptions, but not on initial
   * mount or with reduced motion. When sampling is needed, `refinement` resolves
   * to a transition with updated blur or the original object if the capture is stale.
   */
  onMorphStart?: (transition: MorphTransition, refinement?: Promise<MorphTransition>) => void
  className?: string
  style?: CSSProperties
}

/** Precomputed detail by morph key. Reused only when the measured dimensions match. */
export const MorphDetailContext = createContext<ReadonlyMap<Key, MorphSize> | null>(null)

interface LayerState extends LayerMeasurement {
  key: Key
  detailPromise?: Promise<number | undefined>
}

function resolveMorphKey(children: ReactNode, morphKey?: Key): Key {
  if (morphKey !== undefined) return morphKey
  if (
    typeof children === 'string' ||
    typeof children === 'number' ||
    typeof children === 'boolean'
  ) {
    return String(children)
  }
  if (isValidElement(children) && children.key !== null) {
    return children.key
  }
  return '__default__'
}

function getDetailSize(layer: LayerState, size: MorphSize) {
  if (size.detailSize !== undefined) return Promise.resolve(size.detailSize)
  return layer.detailPromise ?? sampleDetailSize(layer.node, layer.size)
}

export default function Taffine({
  children,
  morphKey,
  elasticity,
  duration,
  blur = defaultMorphOptions.blur,
  as = 'span',
  onMorphingChange,
  onMorphStart,
  className,
  style,
}: TaffineProps) {
  const reducedMotion = useReducedMotion() === true
  const precomputedDetails = useContext(MorphDetailContext)
  const resolvedKey = resolveMorphKey(children, morphKey)

  const [layerIdentity, setLayerIdentity] = useState<{ id: number; key: Key }>(() => ({
    id: 0,
    key: resolvedKey,
  }))
  if (layerIdentity.key !== resolvedKey) {
    setLayerIdentity({ id: layerIdentity.id + 1, key: resolvedKey })
  }

  const [hasMeasured, setHasMeasured] = useState(false)
  const width = useMotionValue(0)
  const height = useMotionValue(0)

  const activeLayerIdRef = useRef(-1)
  const morphingRef = useRef(false)
  const pendingExitsRef = useRef<StartExit[]>([])
  const lastTransitionRef = useRef<MorphTransition | null>(null)
  const activeLayerRef = useRef<LayerState | null>(null)

  function setMorphing(next: boolean) {
    if (morphingRef.current === next) return
    morphingRef.current = next
    onMorphingChange?.(next)
  }

  function sizeWithPrecomputedDetail({ key, size }: LayerState) {
    const precomputed = precomputedDetails?.get(key)
    if (
      !precomputed ||
      Math.abs(precomputed.width - size.width) > 0.01 ||
      Math.abs(precomputed.height - size.height) > 0.01
    ) {
      return size
    }
    return { ...size, detailSize: precomputed.detailSize }
  }

  function animateDimension(
    value: MotionValue<number>,
    target: number,
    spring: MorphSpringConfig,
    velocity: number,
  ) {
    if (target <= 0) return
    const current = value.get()
    if (reducedMotion || !current || current === target) {
      value.jump(target)
    } else {
      animate(value, target, { ...spring, velocity })
    }
  }

  function applyBlur(
    exitingLayer: LayerState,
    enteringLayer: LayerState,
    transition: MorphTransition,
  ) {
    exitingLayer.maxBlurRadius.set(transition.exit.maxBlurPx)
    enteringLayer.maxBlurRadius.set(transition.enter.maxBlurPx)

    const { from, to } = transition
    const needsRefinement =
      blur > 0 && (from.detailSize === undefined || to.detailSize === undefined)
    if (!needsRefinement) return

    const exitDetail = getDetailSize(exitingLayer, from)
    const enterDetail = getDetailSize(enteringLayer, to)
    enteringLayer.detailPromise = enterDetail

    return refineMorphBlur(transition, exitDetail, enterDetail).then(refinedTransition => {
      // Preserve the original object on stale captures: consumers compare by identity.
      if (
        activeLayerRef.current !== enteringLayer ||
        enteringLayer.detailPromise !== enterDetail ||
        !enteringLayer.node.isConnected ||
        !morphingRef.current
      ) {
        return transition
      }

      enteringLayer.size = refinedTransition.to
      if (refinedTransition.to.detailSize === undefined) enteringLayer.detailPromise = undefined
      exitingLayer.maxBlurRadius.set(refinedTransition.exit.maxBlurPx)
      enteringLayer.maxBlurRadius.set(refinedTransition.enter.maxBlurPx)
      return refinedTransition
    })
  }

  function onMeasure(layerId: number, measurement: LayerMeasurement) {
    if (activeLayerIdRef.current === layerId) return lastTransitionRef.current

    const enteringLayer: LayerState = { ...measurement, key: resolvedKey }
    const exitingLayer = activeLayerRef.current
    activeLayerRef.current = enteringLayer
    activeLayerIdRef.current = layerId
    const { width: nextWidth, height: nextHeight } = enteringLayer.size

    if (!exitingLayer) {
      if (nextWidth > 0) width.jump(nextWidth)
      if (nextHeight > 0) height.jump(nextHeight)
      setHasMeasured(true)
      return null
    }

    // A reversal starts at the current footprint, not the previous target size.
    const from = {
      ...sizeWithPrecomputedDetail(exitingLayer),
      width: width.get() || nextWidth,
      height: height.get() || nextHeight,
    }
    const to = sizeWithPrecomputedDetail(enteringLayer)
    const transition = resolveMorphTransition({ from, to, elasticity, duration, blur })
    lastTransitionRef.current = transition
    setMorphing(!reducedMotion)

    const velocity = {
      width: from.width === nextWidth ? 0 : width.getVelocity(),
      height: from.height === nextHeight ? 0 : height.getVelocity(),
    }
    const velocityScale = resolveMorphVelocityScale(transition, velocity)
    animateDimension(width, nextWidth, transition.spring, velocity.width * velocityScale)
    animateDimension(height, nextHeight, transition.spring, velocity.height * velocityScale)

    if (!reducedMotion) {
      const refinement = applyBlur(exitingLayer, enteringLayer, transition)
      onMorphStart?.(transition, refinement)
    }
    return transition
  }

  function onEnterComplete(layerId: number) {
    if (layerId === activeLayerIdRef.current) setMorphing(false)
  }

  function onResize(layerId: number, size: MorphSize) {
    if (layerId !== activeLayerIdRef.current) return
    const layer = activeLayerRef.current
    if (layer) {
      layer.size = { ...size, fontSize: layer.size.fontSize }
      layer.detailPromise = undefined
    }
    if (size.width > 0) width.jump(size.width)
    if (size.height > 0) height.jump(size.height)
  }

  function onRequestExit(startExit: StartExit) {
    pendingExitsRef.current.push(startExit)
  }

  // Exits need the timing computed by the incoming layer's layout effect.
  useLayoutEffect(() => {
    if (pendingExitsRef.current.length === 0) return
    for (const startExit of pendingExitsRef.current.splice(0)) {
      startExit(lastTransitionRef.current)
    }
  }, [layerIdentity.id])

  useEffect(
    () => () => {
      width.stop()
      height.stop()
    },
    [width, height],
  )

  const Root = as === 'div' ? motion.div : motion.span
  const layer = (
    <MorphLayer
      key={layerIdentity.id}
      layerId={layerIdentity.id}
      as={as}
      isInitial={layerIdentity.id === 0}
      positioned={hasMeasured}
      width={width}
      height={height}
      reducedMotion={reducedMotion}
      onMeasure={onMeasure}
      onEnterComplete={onEnterComplete}
      onResize={onResize}
      onRequestExit={onRequestExit}
    >
      {children}
    </MorphLayer>
  )

  return (
    <>
      <style href={sheet.href} precedence="low">
        {sheet.css}
      </style>
      <Root
        data-taffine=""
        className={className}
        style={hasMeasured ? { ...style, width, height } : style}
      >
        {reducedMotion ? layer : <AnimatePresence initial={false}>{layer}</AnimatePresence>}
      </Root>
    </>
  )
}
