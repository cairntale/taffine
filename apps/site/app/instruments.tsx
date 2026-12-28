import type { CSSProperties, ReactNode } from 'react'
import Taffine from 'taffine'
import { resolveMorphTransition } from 'taffine/headless'
import { useCycle } from './controls'
import styles from './home.module.css'

// The artwork uses 100 units per em. Use the same bounds for rendering and timing.
function em(units: number) {
  return units / 100 + 'em'
}

function svgView(name: string, width: number, height: number, artwork: ReactNode) {
  const face = (
    <svg
      aria-hidden="true"
      width={em(width)}
      height={em(height)}
      viewBox={`0 0 ${width} ${height}`}
      fill="var(--milk)"
      strokeLinecap="round"
    >
      {artwork}
    </svg>
  )
  return { name, width, height, face }
}

function pickerView(width: number, height: number, scale: number) {
  const face = (
    <span
      className={styles.picker}
      style={{ width: em(width), height: em(height), fontSize: scale + 'em' }}
    >
      <span className={styles.spectrum} />
      <span className={styles.hue} />
    </span>
  )
  return { name: 'picker', width: width * scale, height: height * scale, face }
}

const views = [
  svgView('swatches', 628, 160, <Swatches />),
  pickerView(490, 390, 1.25),
  svgView('check', 160, 160, <Swatches single />),
  svgView('fader', 160, 539, <Fader />),
  svgView('wave', 612, 224, <Wave />),
  svgView('dial', 376, 376, <Dial />),
  svgView('shapes', 496, 168, <Shapes />),
  svgView('matrix', 340, 526, <Matrix />),
  svgView('switch', 289, 160, <SunSwitch />),
].map((to, index, loop) => {
  // Keep the loop's 26-frame response, independent of the poster's longer dwell.
  const from = loop[(index + loop.length - 1) % loop.length]
  const { responseDuration } = resolveMorphTransition({ from, to, duration: 1 })
  return { ...to, duration: 26 / 60 / responseDuration }
})

// Reserve the first frame's padding before the observer runs.
const initialSize = {
  '--control-width': em(views[0].width),
  '--control-height': em(views[0].height),
} as CSSProperties

// Follow the live spring, including overshoot and interrupted transitions.
function trackControlSize(button: HTMLButtonElement | null) {
  const housing = button?.querySelector(`.${styles.housing}`)
  if (!button || !housing) return
  const observer = new ResizeObserver(([{ contentRect }]) => {
    button.style.setProperty('--control-width', contentRect.width + 'px')
    button.style.setProperty('--control-height', contentRect.height + 'px')
  })
  observer.observe(housing)
  return () => observer.disconnect()
}

export function Instruments({ running }: { running: boolean }) {
  const [index, next] = useCycle(views.length, 1200, running)
  const { name, duration, face } = views[index]
  return (
    <button
      ref={trackControlSize}
      type="button"
      className={`${styles.instruments} press-scale`}
      style={initialSize}
      data-view={name}
      aria-label={`Show next control (current: ${name})`}
      onClick={next}
    >
      <Taffine className={styles.housing} morphKey={name} duration={duration} elasticity={0.18}>
        {face}
      </Taffine>
    </button>
  )
}

function Swatches({ single = false }: { single?: boolean }) {
  return (
    <>
      <circle cx="80" cy="80" r="50" fill="var(--blue)" />
      <path
        d="M57 79.4 73.2 95.6 103 62.9"
        fill="none"
        stroke="white"
        strokeWidth="7.875"
        strokeLinejoin="round"
      />
      {!single && (
        <>
          <circle cx="197" cy="80" r="50" fill="var(--pink)" />
          <circle cx="314" cy="80" r="50" fill="var(--red)" />
          <circle cx="431" cy="80" r="50" fill="var(--gold)" />
          <circle cx="548" cy="80" r="50" />
        </>
      )}
    </>
  )
}

function Fader() {
  return (
    <>
      <path
        d="M51 53h58 M65 76h30 M65 99h30 M51 122h58 M65 145h30 M65 168h30"
        stroke="var(--milk)"
        strokeWidth="6.4"
      />
      <rect x="34" y="233" width="92" height="272" rx="46" fill="var(--blue)" />
      <circle cx="80" cy="234" r="55" />
      <path d="M58 234h44" stroke="var(--fg)" strokeWidth="10.5" />
    </>
  )
}

const envelope = [
  18, 36, 61, 32, 76, 112, 139, 96, 54, 32, 68, 104, 79, 48, 21, 36, 77, 0, 25, 53, 94, 134, 105,
  65, 42, 87, 64, 34, 22,
]

function Wave() {
  return (
    <>
      {envelope.map(
        (height, i) =>
          height > 0 && (
            <rect
              key={i}
              x={300.3 + (i - 14) * 18.2}
              y={112 - height / 2}
              width="11.4"
              height={height}
              rx="5.7"
              fill={i < 8 ? 'var(--red)' : i < 17 ? 'var(--gold)' : 'var(--pink)'}
            />
          ),
      )}
      <path d="M360.6 36v152" stroke="var(--milk)" strokeWidth="6.4" />
      <circle cx="360.6" cy="36" r="9.5" />
    </>
  )
}

function Dial() {
  return (
    <g transform="translate(188 188)">
      {Array.from({ length: 25 }, (_, i) => (
        <line
          key={i}
          transform={`rotate(${135 + i * 11.25})`}
          x1="136"
          x2={i % 4 === 0 ? 159 : 149}
          strokeWidth="6.8"
          stroke={i <= 16 ? 'var(--gold)' : 'var(--milk)'}
        />
      ))}
      <circle r="116" fill="var(--red)" />
      <path d="M46 0h45" transform="rotate(-45)" stroke="var(--fg)" strokeWidth="13" />
      <circle cy="146" r="9" fill="var(--gold)" />
    </g>
  )
}

function Shapes() {
  return (
    <>
      <circle cx="94" cy="84" r="28" />
      <rect x="163.5" y="25" width="169" height="118" rx="59" fill="var(--pink)" />
      <path d="M248 48 283.5 109.5h-71Z" fill="var(--fg)" />
      <rect x="375" y="57" width="54" height="54" rx="8.4" />
    </>
  )
}

function Matrix() {
  return (
    <>
      <path d="M170 449h93" stroke="var(--gold)" strokeWidth="66" />
      <path d="M77 77h93" stroke="var(--pink)" strokeWidth="66" />
      <path d="M263 77v186" stroke="var(--blue)" strokeWidth="66" />
      <path d="M77 263v93" stroke="var(--red)" strokeWidth="66" />
      <circle cx="170" cy="170" r="33" fill="var(--gold)" />
      <circle cx="170" cy="356" r="33" fill="var(--pink)" />
      <circle cx="77" cy="170" r="10.75" />
      <circle cx="170" cy="263" r="10.75" />
      <circle cx="263" cy="263" r="12.25" />
      <circle cx="263" cy="356" r="10.75" />
      <circle cx="77" cy="449" r="10.75" />
    </>
  )
}

function SunSwitch() {
  return (
    <>
      <g transform="translate(81 80)" fill="var(--gold)">
        <circle r="16.5" />
        {Array.from({ length: 8 }, (_, i) => (
          <path
            key={i}
            d="M26.5 0h10"
            transform={`rotate(${i * 45})`}
            stroke="var(--gold)"
            strokeWidth="6.8"
          />
        ))}
      </g>
      <circle cx="209" cy="80" r="54" />
    </>
  )
}
