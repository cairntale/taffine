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
import { animate, AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { createDimension } from './dimension'
import MorphLayer, { type LayerMeasurement, type StartExit } from './MorphLayer'
import { prepareDetails, watchDetail, type Details, type SampleLayer } from './sampling'
import {
  defaultMorphOptions,
  resolveMorphTransition,
  resolveMorphVelocityScale,
  type MorphOptions,
  type MorphSize,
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
   * Runs when the spring and fades start with their final blur values.
   * Skipped on mount, with reduced motion, or if superseded while sampling.
   * The legacy second argument is no longer passed.
   */
  onMorphStart?: (transition: MorphTransition, refinement?: Promise<MorphTransition>) => void
  className?: string
  style?: CSSProperties
}

/** Precomputed detail by morph key. Reused only when the measured dimensions match. */
export const MorphDetailContext = createContext<ReadonlyMap<Key, MorphSize> | null>(null)

interface LayerState extends LayerMeasurement, SampleLayer {
  id: number
  key: Key
  startExit?: StartExit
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

  const [ready, setReady] = useState<{ id: number; as: typeof as; details?: Details } | null>(null)
  const hasMeasured = ready !== null
  const [horizontal] = useState(createDimension)
  const [vertical] = useState(createDimension)
  const width = horizontal.value
  const height = vertical.value

  const morphingRef = useRef(false)
  const morphingCallback = useRef(onMorphingChange)
  useLayoutEffect(() => {
    morphingCallback.current = onMorphingChange
  })
  // The requested layer stays transparent until it can replace the visible one.
  const targetRef = useRef<LayerState | null>(null)
  const activeLayerRef = useRef<LayerState | null>(null)

  function setMorphing(next: boolean) {
    if (morphingRef.current === next) return
    morphingRef.current = next
    morphingCallback.current?.(next)
  }

  function precomputedDetail({ key, size }: LayerState) {
    const precomputed = precomputedDetails?.get(key)
    if (
      !precomputed ||
      Math.abs(precomputed.width - size.width) > 0.01 ||
      Math.abs(precomputed.height - size.height) > 0.01
    ) {
      return
    }
    return precomputed.detailSize
  }

  const sampling = !reducedMotion && blur > 0

  function onMeasure(id: number, measurement: LayerMeasurement) {
    if (targetRef.current?.node === measurement.node) return
    targetRef.current = { ...measurement, id, key: resolvedKey }
  }

  function onRequestExit(id: number, startExit: StartExit) {
    const active = activeLayerRef.current
    if (active?.id === id) {
      active.startExit = startExit
    } else {
      // An unseen target needs no fade. Let AnimatePresence register its
      // departure in the parent layout effect before releasing it.
      queueMicrotask(() => startExit(null))
    }
  }

  function onResize(id: number, size: MorphSize) {
    const active = activeLayerRef.current
    const layer = active?.id === id ? active : targetRef.current
    if (!layer || layer.id !== id) return
    layer.size = { ...size, fontSize: layer.size.fontSize }
    if (layer.invalidate) layer.invalidate()
    else layer.sample = undefined
    if (layer === active) {
      horizontal.resize(size.width)
      vertical.resize(size.height)
    }
  }

  function startMorph(exiting: LayerState, entering: LayerState, details?: Details) {
    // Read the spring at handoff, not before sampling: a previous morph
    // may have continued moving during the wait.
    const to = { ...entering.size, detailSize: details?.to }
    const from = {
      ...exiting.size,
      width: width.get() || to.width,
      height: height.get() || to.height,
      detailSize: details?.from,
    }
    const transition = resolveMorphTransition({ from, to, elasticity, duration, blur })
    const velocity = {
      width: from.width === to.width ? 0 : width.getVelocity(),
      height: from.height === to.height ? 0 : height.getVelocity(),
    }
    const velocityScale = resolveMorphVelocityScale(transition, velocity)

    activeLayerRef.current = entering
    exiting.maxBlurRadius.set(transition.exit.maxBlurPx)
    entering.maxBlurRadius.set(transition.enter.maxBlurPx)
    setMorphing(true)
    horizontal.moveTo(to.width, transition.spring, velocity.width * velocityScale)
    vertical.moveTo(to.height, transition.spring, velocity.height * velocityScale)
    exiting.startExit?.(transition)
    void animate(entering.opacity, 1, transition.enter.fade).then(() => {
      if (activeLayerRef.current === entering && entering.node.isConnected) setMorphing(false)
    })
    onMorphStart?.(transition)
  }

  // Child layout effects register both the target and the outgoing layer first.
  useLayoutEffect(() => {
    const target = targetRef.current
    if (!target || target.id !== layerIdentity.id) return
    const active = activeLayerRef.current
    // Changing the root tag remounts the subtree. There is no old layer to fade.
    const instant = !active?.node.isConnected || reducedMotion
    if (instant) {
      activeLayerRef.current = target
      horizontal.moveTo(target.size.width)
      vertical.moveTo(target.size.height)
      target.opacity.jump(1)
      setReady({ id: target.id, as })
      setMorphing(false)
    }

    if (!sampling) {
      target.sample = undefined
      if (!instant && active !== target) setReady({ id: target.id, as })
      return
    }

    const to = precomputedDetail(target)
    const prewarm = target === activeLayerRef.current && to === undefined
    const stopWatching = watchDetail(target, prewarm ? 'idle' : 'entering')
    if (instant || active === target) return stopWatching

    const cancel = prepareDetails(active, target, precomputedDetail(active), to, details => {
      setReady({ id: target.id, as, details })
    })
    return () => {
      cancel?.()
      stopWatching()
    }
    // Parent renders must not restart the deadline for the same switch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layerIdentity.id, as, sampling, reducedMotion])

  // The old artwork can still change without resizing while its replacement loads.
  useLayoutEffect(() => {
    const active = activeLayerRef.current
    if (sampling && active && active !== targetRef.current && ready?.id !== layerIdentity.id) {
      return watchDetail(active, 'exiting')
    }
  }, [layerIdentity.id, as, sampling, ready])

  // Commit interactivity first so callbacks can focus the incoming content.
  // This render also supplies the latest motion options and callbacks.
  useLayoutEffect(() => {
    const target = targetRef.current
    const active = activeLayerRef.current
    if (active && target && active !== target && ready?.id === target.id) {
      startMorph(active, target, ready.details)
    }
  })

  useEffect(
    () => () => {
      horizontal.position.stop()
      vertical.position.stop()
    },
    [horizontal, vertical],
  )

  const Root = as === 'div' ? motion.div : motion.span
  const layer = (
    <MorphLayer
      key={layerIdentity.id}
      layerId={layerIdentity.id}
      as={as}
      ready={!ready || ready.as !== as || ready.id === layerIdentity.id || reducedMotion}
      positioned={hasMeasured}
      width={width}
      height={height}
      reducedMotion={reducedMotion}
      onMeasure={onMeasure}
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
