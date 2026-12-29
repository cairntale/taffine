import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type Dispatch,
  type ReactElement,
  type SetStateAction,
} from 'react'
import NumberFlow, { NumberFlowGroup } from '@number-flow/react'
import toast from 'react-hot-toast'
import Taffine from 'taffine'
import { useOutletContext } from 'react-router'
import Check from 'kubai-icons-react/line/icons/check'
import CopyGlyph from 'kubai-icons-react/line/icons/copy'
import Pause from 'kubai-icons-react/line/icons/pause'
import Play from 'kubai-icons-react/line/icons/play'
import { icon } from './icons'
import { defaultMorphOptions } from 'taffine/headless'

export type Settings = typeof defaultMorphOptions
export type Knob = keyof Settings
export const knobs = ['elasticity', 'duration', 'blur'] as const

const preference = '(prefers-reduced-motion: reduce)'
function subscribe(change: () => void) {
  const media = matchMedia(preference)
  media.addEventListener('change', change)
  return () => media.removeEventListener('change', change)
}
export function useReduced() {
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(preference).matches,
    () => false,
  )
}

export function usePlayback() {
  const [paused, setPaused] = useState(false)
  const reduced = useReduced()
  return { running: !reduced && !paused, reduced, toggle: () => setPaused(value => !value) }
}
type Playback = ReturnType<typeof usePlayback>
export function useSite() {
  return useOutletContext<{
    settings: Settings
    setSettings: Dispatch<SetStateAction<Settings>>
  }>()
}

export function IconSwap({
  active,
  children,
}: {
  active: boolean
  children: [ReactElement, ReactElement]
}) {
  return (
    <span className="button-icon" aria-hidden="true">
      <span data-hidden={active}>{children[0]}</span>
      <span data-hidden={!active}>{children[1]}</span>
    </span>
  )
}

export function PlayToggle({
  playback,
  target,
  morph = false,
}: {
  playback: Playback
  target?: string
  morph?: boolean
}) {
  if (playback.reduced) return null
  const text = playback.running ? 'Pause' : 'Play'
  return (
    <button
      className="playback press-scale"
      onClick={playback.toggle}
      aria-label={target ? text + ' ' + target : text}
    >
      <IconSwap active={playback.running}>
        <Play {...icon} size={16} />
        <Pause {...icon} size={16} />
      </IconSwap>
      <span className="playback-text">{morph ? <Taffine>{text}</Taffine> : text}</span>
    </button>
  )
}

// A manual change starts a fresh dwell time. Never catch up on hidden tabs.
export function useCycle(
  count: number,
  dwell: number | ((index: number) => number),
  running: boolean,
) {
  const [index, set] = useState(0)
  const delay = typeof dwell === 'number' ? dwell : dwell(index)
  const next = () => set(n => (n + 1) % count)
  const advance = useEffectEvent(next)
  useEffect(() => {
    if (!running) return
    let id: number
    function schedule() {
      clearTimeout(id)
      if (!document.hidden) id = window.setTimeout(() => advance(), delay)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    return () => {
      clearTimeout(id)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [running, delay, index])
  return [index, next, set] as const
}

const copyErrorId = 'copy-failed'

export function useCopy(value: string) {
  const [copiedValue, setCopiedValue] = useState<string>()
  const timer = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      clearTimeout(timer.current)
      setCopiedValue(undefined)
      toast.error('Copy failed', { id: copyErrorId })
      return
    }
    toast.dismiss(copyErrorId)
    setCopiedValue(value)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopiedValue(undefined), 1800)
  }
  return { copy, copied: copiedValue === value }
}

export function CopyIcon({ copied }: { copied: boolean }) {
  return (
    <IconSwap active={copied}>
      <CopyGlyph {...icon} size={20} />
      <Check {...icon} size={20} strokeWidth={3} trigger="none" />
    </IconSwap>
  )
}

export function CopyStatus({ copied }: { copied: boolean }) {
  return (
    <span role="status" className="sr">
      {copied ? 'Copied' : ''}
    </span>
  )
}

export function Copy({
  value,
  label = 'Copy code',
  text,
}: {
  value: string
  label?: string
  text?: string
}) {
  const { copy, copied } = useCopy(value)
  const [copying, setCopying] = useState(false)

  // Expand on click and keep the highlight open until the clipboard responds.
  async function copyCommand() {
    setCopying(true)
    await copy()
    setCopying(false)
  }

  return (
    <button
      className="copy"
      aria-label={label}
      data-expanded={text ? copying || copied : undefined}
      onClick={text ? copyCommand : copy}
    >
      {text}
      <CopyIcon copied={copied} />
      <CopyStatus copied={copied} />
    </button>
  )
}

type CodeProps = { value: string; animateNumbers?: boolean }

export function Code({ value, animateNumbers }: CodeProps) {
  const parts = value.split(/(Taffine|resolveMorphTransition|motion\.div|\b\d+(?:\.\d+)?\b)/)
  const tokens = parts.map((part, i) => {
    if (i % 2 === 0) return part
    if (animateNumbers && /^\d/.test(part)) {
      const minimumFractionDigits = part.split('.')[1]?.length ?? 0
      return (
        <b key={i}>
          <NumberFlow value={Number(part)} locales="en-US" format={{ minimumFractionDigits }} />
        </b>
      )
    }
    return /^\d+$/.test(part) ? part : <b key={i}>{part}</b>
  })
  return (
    <pre>
      <code>{animateNumbers ? <NumberFlowGroup>{tokens}</NumberFlowGroup> : tokens}</code>
    </pre>
  )
}

export function Snippet(props: CodeProps) {
  return (
    <div className="snip">
      <Code {...props} />
      <Copy value={props.value} />
    </div>
  )
}

const sliderFormat = { minimumFractionDigits: 2, maximumFractionDigits: 2 }
export const minimum = (key: Knob) => (key === 'duration' ? 0.1 : 0)
export function Slider({
  name,
  value,
  change,
}: {
  name: Knob
  value: number
  change: (value: number) => void
}) {
  const min = minimum(name)
  const suffix = name === 'duration' ? ' s' : ''
  return (
    <label className="slider">
      <code>{name}</code>
      <input
        type="range"
        aria-label={name}
        aria-valuetext={value.toFixed(2) + suffix}
        style={{ '--fraction': (value - min) / (1 - min) } as CSSProperties}
        min={min}
        max={1}
        step={0.01}
        value={value}
        onChange={e => change(e.currentTarget.valueAsNumber)}
      />
      <output>
        <NumberFlow value={value} locales="en-US" format={sliderFormat} suffix={suffix} />
      </output>
    </label>
  )
}
