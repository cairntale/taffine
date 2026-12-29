import { animate, type MotionValue, type PanInfo } from 'motion/react'

export function resolveSheetRelease(
  type: string,
  { offset, velocity }: Pick<PanInfo, 'offset' | 'velocity'>,
  y: number,
  height: number,
) {
  // A tap can catch the opening spring past the dismissal threshold.
  if (type !== 'pointerup' || offset.y < 3 || offset.y <= Math.abs(offset.x)) {
    return { dismiss: false, velocity: 0 }
  }

  // Project from the panel's actual position, not the distance since the last grab.
  return { dismiss: y + velocity.y * 0.18 > height * 0.35, velocity: velocity.y }
}

export function animateSheetExit(
  y: MotionValue<number>,
  panel: HTMLElement,
  finish: () => void,
  velocity = y.getVelocity(),
) {
  const height = panel.clientHeight

  // Release the modal at the first crossing, not when the spring settles offscreen.
  function complete() {
    y.stop()
    finish()
  }

  if (y.get() >= height) return complete()
  animate(y, height, {
    type: 'spring',
    stiffness: 850,
    damping: 56,
    velocity,
    onUpdate: position => {
      // The panel can grow before ResizeObserver retargets the spring.
      if (position >= height && position >= panel.clientHeight) complete()
    },
  })
}
