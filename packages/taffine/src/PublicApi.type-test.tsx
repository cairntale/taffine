import type { ComponentProps } from 'react'
import { animate, type MotionValue } from 'motion/react'
import Taffine, { type TaffineProps, type MorphOptions, type MorphTransition } from './index'
import type * as Headless from './headless'

type Equal<A, B> = [A, B] extends [B, A] ? true : false
type Assert<T extends true> = T
type Props = ComponentProps<typeof Taffine>

type PublicApiContract = [
  Assert<Equal<keyof typeof import('./index'), 'default'>>,
  Assert<
    Equal<
      keyof typeof Headless,
      | 'defaultMorphOptions'
      | 'resolveMorphTransition'
      | 'resolveMorphVelocityScale'
      | 'sampleDetailSize'
      | 'refineMorphBlur'
    >
  >,
  Assert<
    Equal<
      typeof Headless.resolveMorphVelocityScale,
      (transition: MorphTransition, velocity: { width: number; height: number }) => number
    >
  >,
  Assert<Equal<keyof Props, keyof TaffineProps>>,
  Assert<Equal<Props, TaffineProps>>,
  Assert<Equal<Props['onMorphingChange'], ((morphing: boolean) => void) | undefined>>,
  Assert<Equal<MorphTransition['enter'], MorphTransition['exit']>>,
  Assert<Equal<keyof MorphTransition['enter'], 'fade' | 'maxBlurPx' | 'blurSource'>>,
  Assert<Equal<MorphTransition['enter']['maxBlurPx'], number>>,
  Assert<
    Equal<MorphTransition['enter']['blurSource'], 'off' | 'fallback' | 'detailSize' | 'mixed'>
  >,
  Assert<Equal<MorphOptions, Headless.MorphOptions>>,
  Assert<Equal<MorphTransition, Headless.MorphTransition>>,
  Assert<Equal<MorphTransition['spring'], Headless.MorphSpringConfig>>,
  Assert<Equal<MorphTransition['to'], Readonly<Headless.MorphSize>>>,
]

function SynchronizedLabel({ label, opacity }: { label: string; opacity: MotionValue<number> }) {
  const quick = { duration: 0.25, elasticity: 0.06 } satisfies MorphOptions
  return (
    <>
      <Taffine>{label}</Taffine>
      <Taffine {...quick} onMorphStart={({ enter }) => animate(opacity, 1, enter.fade)}>
        {label}
      </Taffine>
    </>
  )
}
