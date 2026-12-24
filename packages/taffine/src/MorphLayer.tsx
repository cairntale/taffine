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
}

export type StartExit = (transition: MorphTransition | null) => void

interface MorphLayerProps {
  layerId: number
  as: 'span' | 'div'
  isInitial: boolean
  positioned: boolean
  width: MotionValue<number>
  height: MotionValue<number>
  reducedMotion: boolean
  onMeasure: (layerId: number, measurement: LayerMeasurement) => MorphTransition | null
  onEnterComplete: (layerId: number) => void
  onResize: (layerId: number, size: MorphSize) => void
  onRequestExit: (startExit: StartExit) => void
  children: ReactNode
}

// Bounding rects include the animated scale; layout dimensions do not.
function measureLayer(node: HTMLElement): MorphSize {
  const computedStyle = getComputedStyle(node)
  const width = parseFloat(computedStyle.width) || node.offsetWidth
  const height = parseFloat(computedStyle.height) || node.offsetHeight
  const fontSize = node.textContent?.trim()
    ? parseFloat(getComputedStyle(node.firstElementChild ?? node).fontSize)
    : undefined
  return { width, height, fontSize }
}

export default function MorphLayer({
  layerId,
  as,
  isInitial,
  positioned,
  width,
  height,
  reducedMotion,
  onMeasure,
  onEnterComplete,
  onResize,
  onRequestExit,
  children,
}: MorphLayerProps) {
  const [isPresent, safeToRemove] = usePresence()
  const contentRef = useRef<HTMLDivElement & HTMLSpanElement>(null)
  const naturalWidth = useMotionValue(0)
  const naturalHeight = useMotionValue(0)
  const opacity = useMotionValue(isInitial ? 1 : 0)
  const maxBlurRadius = useMotionValue(0)
  const filter = useTransform(() => {
    const radius = maxBlurRadius.get() * (1 - opacity.get())
    return radius <= 0.01 ? 'blur(0px)' : `blur(${radius.toFixed(2)}px)`
  })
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

    let cancelled = false

    const size = measureLayer(node)
    measuredSizeRef.current = size
    naturalWidth.jump(size.width)
    naturalHeight.jump(size.height)

    const transition = onMeasure(layerId, { size, node, maxBlurRadius })
    if (isInitial || reducedMotion || !transition) {
      opacity.jump(1)
      onEnterComplete(layerId)
    } else {
      void animate(opacity, 1, transition.enter.fade).then(() => {
        if (!cancelled) onEnterComplete(layerId)
      })
    }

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

    return () => {
      cancelled = true
      observer.disconnect()
      opacity.stop()
    }
    // Parent renders must not restart the same layer's fade.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layerId])

  useLayoutEffect(() => {
    if (isPresent || exitingRef.current) return
    exitingRef.current = true
    onRequestExit(transition => {
      if (reducedMotion || !transition) {
        opacity.jump(0)
        safeToRemove?.()
        return
      }
      void animate(opacity, 0, transition.exit.fade).then(() => {
        safeToRemove?.()
      })
    })
  }, [isPresent, safeToRemove, reducedMotion, opacity, onRequestExit])

  const Layer = as === 'div' ? motion.div : motion.span
  const Content = as

  return (
    <Layer
      data-taffine-layer=""
      data-positioned={positioned ? '' : undefined}
      aria-hidden={isPresent ? undefined : true}
      inert={isPresent ? undefined : true}
      style={{ opacity, filter, pointerEvents: isPresent ? undefined : 'none' }}
    >
      {/* Apply blur after scaling so an uneven stretch cannot distort the blur kernel. */}
      <Layer
        style={{
          display: 'block',
          scaleX: positioned ? scaleX : 1,
          scaleY: positioned ? scaleY : 1,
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
