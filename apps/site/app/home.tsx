import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import Taffine from 'taffine'
import { defaultMorphOptions, resolveMorphTransition } from 'taffine/headless'
import {
  CopyIcon,
  CopyStatus,
  PlayToggle,
  Slider,
  Snippet,
  knobs,
  useCopy,
  useCycle,
  usePlayback,
  useSite,
  type Knob,
} from './controls'
import ArrowRight from 'kubai-icons-react/line/icons/arrow-right'
import ArrowDown from 'kubai-icons-react/line/icons/arrow-down'
import Check from 'kubai-icons-react/line/icons/check'
import { ParcelView } from './parcel'
import { icon, trailingIcon } from './icons'
import styles from './home.module.css'

const beats = [
  { text: 'Elastic UI', dwell: 1850 },
  { text: 'for React', dwell: 1600 },
  { text: 'Tiny.', dwell: 1100 },
  { text: 'Wiiiiiiiiide.', dwell: 1550 },
  {
    text: (
      <i>
        Taller,
        <br />
        too.
      </i>
    ),
    dwell: 1700,
  },
  { text: 'Pop!', dwell: 1100 },
]

const examples = {
  poster: { label: 'Copy JSX', value: '<Taffine>{view}</Taffine>' },
  install: { label: 'Copy install command', value: 'npm i taffine motion' },
  usage: {
    label: 'Copy React example',
    value: `import Taffine from 'taffine'
<Taffine morphKey={mode}>
  {views[mode]}
</Taffine>`,
  },
}

function CopyExample({ kind }: { kind: keyof typeof examples }) {
  const { label, value } = examples[kind]
  const { status, copy, copied } = useCopy(value)
  // The poster has room for a wider rebound than the two setup columns.
  const elasticity = kind === 'poster' ? 0.04 : 0.022
  const footprint = (
    <span key={copied ? 'sheet' : 'stamp'} className={copied ? styles.full : styles.small} />
  )
  return (
    <>
      <button
        className={kind === 'poster' ? styles.inline : styles.setupCopy}
        aria-label={label}
        onClick={copy}
        data-copied={copied}
      >
        <span className={styles.example}>
          <span aria-hidden="true" className={styles.press}>
            <Taffine className={styles.duplicate} elasticity={elasticity}>
              {footprint}
            </Taffine>
            <Taffine className={styles.paper} elasticity={elasticity}>
              {footprint}
            </Taffine>
          </span>
          <code>
            {value
              .split(/(Taffine|taffine motion)/)
              .map((part, i) => (i % 2 === 0 ? part : <b key={i}>{part}</b>))}
          </code>
          <span className={styles.mark}>
            {copied ? <Check {...icon} size="1em" strokeWidth={3} trigger="none" /> : <CopyIcon />}
          </span>
        </span>
      </button>
      <CopyStatus status={status} />
    </>
  )
}

const paletteViews = ['swatches', 'picker', 'chip'] as const

function Palette({ running }: { running: boolean }) {
  const [index, next] = useCycle(paletteViews.length, 2350, running)
  const view = paletteViews[index]
  return (
    <button
      className={styles.palette}
      data-view={view}
      aria-label="Next color picker layout"
      onClick={next}
    >
      <Taffine morphKey={view} duration={0.42}>
        {view === 'picker' ? (
          <span className={styles.picker}>
            <span className={styles.spectrum} />
            <span className={styles.hue} />
          </span>
        ) : (
          <span className={styles.swatches}>
            <span className={styles.chip}>
              <Check {...icon} size="0.63em" trigger="none" strokeWidth={3} />
            </span>
            {view === 'swatches' && (
              <>
                <span style={{ background: 'var(--pink)' }} />
                <span style={{ background: 'var(--red)' }} />
                <span style={{ background: 'var(--gold)' }} />
                <span style={{ background: 'var(--milk)' }} />
              </>
            )}
          </span>
        )}
      </Taffine>
    </button>
  )
}

function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return [ref, visible] as const
}

function Poster() {
  const playback = usePlayback()
  const [poster, visible] = useInView<HTMLDivElement>()
  const running = visible && playback.running
  const [tag] = useCycle(beats.length, index => beats[index].dwell, running)
  return (
    <div className={styles.poster} ref={poster}>
      <div className={styles.top}>
        <div className={styles.ta}>
          <svg
            className="word"
            aria-hidden="true"
            viewBox="0 0 207 100"
            fillRule="evenodd"
            fill="currentColor"
            preserveAspectRatio="none"
          >
            <path transform="translate(0,0)" d="M0 0H94V27H63V100H31V27H0Z" />
            <path
              transform="translate(99,0)"
              d="M0 100L33 0H75L108 100H74L70 84H38L34 100ZM44 61H64L54 22Z"
            />
          </svg>
        </div>
        <div className={styles.tag}>
          <Taffine morphKey={tag} duration={0.42}>
            <span className={styles.frame}>{beats[tag].text}</span>
          </Taffine>
        </div>
      </div>
      <div className={styles.lower}>
        <div className={styles.side}>
          <div className={styles.candy}>
            <img src="/kinetic-wrap.png" alt="" fetchPriority="high" />
            <PlayToggle playback={playback} target="poster" />
          </div>
          <Palette running={running} />
        </div>
        <div className={styles.stack}>
          <div className={styles.ffi}>
            <svg
              className="word"
              aria-hidden="true"
              viewBox="0 0 198 100"
              fillRule="evenodd"
              fill="currentColor"
              preserveAspectRatio="none"
            >
              <path transform="translate(0,0)" d="M0 100V0H78V25H32V41H73V66H32V100Z" />
              <path transform="translate(83,0)" d="M0 100V0H78V25H32V41H73V66H32V100Z" />
              <path transform="translate(166,0)" d="M0 0H32V100H0Z" />
            </svg>
          </div>
          <div className={styles.bottom}>
            <div className={styles.ne}>
              <svg
                className="word"
                aria-hidden="true"
                viewBox="0 0 181 100"
                fillRule="evenodd"
                fill="currentColor"
                preserveAspectRatio="none"
              >
                <path transform="translate(0,0)" d="M0 100V0H32L65 50V0H95V100H64L30 49V100Z" />
                <path transform="translate(100,0)" d="M0 0H80V24H31V38H76V61H31V76H81V100H0Z" />
              </svg>
            </div>
            <CopyExample kind="poster" />
          </div>
        </div>
      </div>
    </div>
  )
}

const tips = {
  elasticity:
    'A little give or a big bounce? The larger the new view, the farther it can spring past its target.',
  duration:
    'Set the pace in seconds. A card gets a little more time to unfold than a button needs to stretch.',
  blur: 'Choose how soft the transition feels. Taffine goes easy on fine lines and gives bold shapes more blur.',
}

function Sample({
  from,
  to,
  expanded,
  flip,
}: {
  from: ReactNode
  to: ReactNode
  expanded: boolean
  flip: () => void
}) {
  const { settings } = useSite()
  const ref = useRef<HTMLSpanElement>(null)
  const [sizes, setSizes] = useState<DOMRect[]>()
  useEffect(() => {
    const elements = Array.from(ref.current!.children)
    const observer = new ResizeObserver(() =>
      setSizes(elements.map(el => el.getBoundingClientRect())),
    )
    elements.forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [])
  const tr =
    sizes?.[0].width && sizes[1].width
      ? resolveMorphTransition({ from: sizes[0], to: sizes[1], ...settings })
      : null
  const compact = <span className={styles.frame}>{from}</span>
  const full = <span className={styles.frame}>{to}</span>
  return (
    <div className={styles.sample}>
      <span className={styles.measure} ref={ref} aria-hidden="true">
        {compact}
        {full}
      </span>
      <button onClick={flip} aria-label="Reverse both examples">
        <Taffine {...settings} morphKey={+expanded}>
          {expanded ? full : compact}
        </Taffine>
      </button>
      <small>
        {tr && (
          <>
            Rebound <span className="data">{tr.overshootPx.x.toFixed(1)} px</span> · Response{' '}
            <span className="data">{Math.round(tr.responseDuration * 1000)} ms</span>
          </>
        )}
      </small>
    </div>
  )
}
function Compare() {
  const { settings, setSettings } = useSite()
  const playback = usePlayback()
  const [active, setActive] = useState<Knob>('elasticity')
  const [figure, visible] = useInView<HTMLElement>()
  const [index, flip] = useCycle(
    2,
    Math.max(2200, settings.duration * 4700),
    visible && playback.running,
  )
  return (
    <section className={styles.math} id="math">
      <div className={styles.intro}>
        <img src="/kinetic-stripe.png" loading="lazy" alt="" />
        <h2>
          A little sugar,
          <br />
          <i>a lot of math.</i>
        </h2>
        <p>
          A few pixels can be a leap for a button and a nudge for a card. You set the feel. Taffine
          does the measuring.
        </p>
      </div>
      <div className={styles.pair}>
        <div className={styles.controls}>
          <div className={styles.tabs}>
            {knobs.map(k => (
              <button key={k} onClick={() => setActive(k)} aria-pressed={k === active}>
                <code>{k}</code>
              </button>
            ))}
          </div>
          {knobs.map(k => (
            <div key={k} className={k === active ? styles.active : undefined}>
              <Slider
                name={k}
                value={settings[k]}
                change={v => setSettings({ ...settings, [k]: v })}
              />
              <p>{tips[k]}</p>
            </div>
          ))}
        </div>
        <figure ref={figure}>
          <div className="line">
            <strong>Same settings, two sizes</strong>
            <PlayToggle playback={playback} target="comparison" />
          </div>
          <Sample from="Save" to="Saving…" expanded={!!index} flip={flip} />
          <Sample
            from={<ParcelView view="Icon" />}
            to={<ParcelView view="Card" />}
            expanded={!!index}
            flip={flip}
          />
          <figcaption className="line">
            Expanding from rest<button onClick={flip}>Reverse now</button>
          </figcaption>
        </figure>
      </div>
      <Snippet
        value={
          '<Taffine ' +
          knobs.map(k => k + '={' + settings[k] + '}').join(' ') +
          ' morphKey={mode}>{views[mode]}</Taffine>'
        }
      />
      <div className={styles.actions}>
        <button onClick={() => setSettings(defaultMorphOptions)}>Reset defaults</button>
        <Link to="/playground">
          Open in Playground
          <ArrowRight {...trailingIcon} />
        </Link>
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <h1 className="sr">Taffine · Elastic UI transitions for React</h1>
      <Poster />
      <section className={styles.start}>
        <div>
          <h2>Install.</h2>
          <CopyExample kind="install" />
        </div>
        <div>
          <h2>Wrap what changes.</h2>
          <CopyExample kind="usage" />
        </div>
      </section>
      <a className={styles.jump} href="#math">
        Tune the feel <ArrowDown {...icon} />
      </a>
      <Compare />
      <Link className={styles.more} to="/references">
        <strong>
          References
          <ArrowRight {...trailingIcon} />
        </strong>
        <span>React props &amp; headless tools</span>
      </Link>
    </>
  )
}
