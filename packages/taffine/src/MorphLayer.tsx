import { useLayoutEffect, useRef, type ReactNode } from 'react'
import {
  animate,
  motion,
  useMotionValue,
  usePresence,
  useTransform,
  type MotionValue,
} from 'motion/react'
import type { MorphSize, MorphTransition } from './transition'

export interface LayerMeasurement {
  node: HTMLElement
  size: MorphSize
  maxBlurRadius: MotionValue<number>
  opacity: MotionValue<number>
}

export type StartExit = (transition: MorphTransition | null) => void

interface MorphLayerProps {
  layerId: number
  as: 'span' | 'div'
  ready: boolean
  positioned: boolean
  width: MotionValue<number>
  height: MotionValue<number>
  reducedMotion: boolean
  onMeasure: (layerId: number, measurement: LayerMeasurement) => void
  onResize: (layerId: number, size: MorphSize) => void
  onRequestExit: (layerId: number, startExit: StartExit) => void
  children: ReactNode
}

// Bounding rects include the animated scale; layout dimensions do not.
function measureLayer(node: HTMLElement): MorphSize {
  const computedStyle = getComputedStyle(node)
  const width = parseFloat(computedStyle.width) || node.offsetWidth
  const height = parseFloat(computedStyle.height) || node.offsetHeight
  return { width, height }
}

export default function MorphLayer({
  layerId,
  as,
  ready,
  positioned,
  width,
  height,
  reducedMotion,
  onMeasure,
  onResize,
  onRequestExit,
  children,
}: MorphLayerProps) {
  const [isPresent, safeToRemove] = usePresence()
  const interactive = isPresent && ready
  const contentRef = useRef<HTMLDivElement & HTMLSpanElement>(null)
  const naturalWidth = useMotionValue(0)
  const naturalHeight = useMotionValue(0)
  const opacity = useMotionValue(ready ? 1 : 0)
  const maxBlurRadius = useMotionValue(0)
  const filter = useTransform(() => {
    const radius = maxBlurRadius.get() * (1 - opacity.get())
    return radius <= 0.01 ? 'blur(0px)' : `blur(${radius.toFixed(2)}px)`
  })
  // Let WebKit composite a stable source while the parent blurs it. Resizing
  // the source with the spring can flash magenta edges on iOS.
  const willChange = useTransform(filter, value => (value === 'blur(0px)' ? 'auto' : 'transform'))
  const scaleX = useTransform([width, naturalWidth], ([current, natural]: number[]) =>
    natural > 0 && current > 0 ? current / natural : 1,
  )
  const scaleY = useTransform([height, naturalHeight], ([current, natural]: number[]) =>
    natural > 0 && current > 0 ? current / natural : 1,
  )

  const exitingRef = useRef(false)
  const measuredSizeRef = useRef<MorphSize>({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const node = contentRef.current
    if (!node) return

    const size = measureLayer(node)
    measuredSizeRef.current = size
    naturalWidth.jump(size.width)
    naturalHeight.jump(size.height)

    onMeasure(layerId, { size, node, maxBlurRadius, opacity })

    const observer = new ResizeObserver(([entry]) => {
      const { width: nextWidth, height: nextHeight } = entry.contentRect
      if (nextWidth <= 0 && nextHeight <= 0) return
      const previousSize = measuredSizeRef.current
      if (
        Math.abs(nextWidth - previousSize.width) < 0.01 &&
        Math.abs(nextHeight - previousSize.height) < 0.01
      )
        return
      measuredSizeRef.current = { width: nextWidth, height: nextHeight }
      naturalWidth.jump(nextWidth)
      naturalHeight.jump(nextHeight)
      onResize(layerId, { width: nextWidth, height: nextHeight })
    })
    observer.observe(node)

    // The parent owns the fade. Strict Mode can replay this measurement
    // effect after a synchronous switch has already started.
    return () => observer.disconnect()
    // Parent renders must not restart the same layer's fade.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layerId])

  useLayoutEffect(() => {
    if (isPresent || exitingRef.current) return
    exitingRef.current = true
    onRequestExit(layerId, transition => {
      if (reducedMotion || !transition) {
        opacity.jump(0)
        safeToRemove?.()
        return
      }
      void animate(opacity, 0, transition.exit.fade).then(() => {
        safeToRemove?.()
      })
    })
  }, [layerId, isPresent, safeToRemove, reducedMotion, opacity, onRequestExit])

  const Layer = as === 'div' ? motion.div : motion.span
  const Content = as
  // Keep the hidden target untransformed for SnapDOM. At handoff, bind it
  // to the live spring rather than the dimensions at the start of sampling.
  const scaled = positioned && ready

  return (
    <Layer
      data-taffine-layer=""
      data-positioned={positioned ? '' : undefined}
      aria-hidden={interactive ? undefined : true}
      inert={interactive ? undefined : true}
      style={{
        opacity,
        filter,
        // Keep the unscaled target out of ancestor scroll ranges until handoff.
        overflow: positioned && !ready ? 'clip' : undefined,
        pointerEvents: interactive ? undefined : 'none',
      }}
    >
      {/* Apply blur after scaling so an uneven stretch cannot distort the blur kernel. */}
      <Layer
        style={{
          display: 'block',
          width: 'max-content',
          willChange,
          scaleX: scaled ? scaleX : 1,
          scaleY: scaled ? scaleY : 1,
          originX: 0,
          originY: 0,
        }}
      >
        <Content ref={contentRef} data-taffine-content="">
          {children}
        </Content>
      </Layer>
    </Layer>
  )
}
