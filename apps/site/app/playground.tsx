import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { joinURL, parseQuery, withQuery } from 'ufo'
import { motion } from 'motion/react'
import Taffine from 'taffine'
import { defaultMorphOptions, resolveMorphTransition } from 'taffine/headless'
import {
  Code,
  CopyStatus,
  IconSwap,
  useCopy,
  PlayToggle,
  Slider,
  knobs,
  minimum,
  useCycle,
  usePlayback,
  useReduced,
  useSite,
  type Settings,
} from './controls'
import LinkIcon from 'kubai-icons-react/line/icons/link'
import Copy from 'kubai-icons-react/line/icons/copy'
import Check from 'kubai-icons-react/line/icons/check'
import Type from 'kubai-icons-react/line/icons/type'
import PencilLine from 'kubai-icons-react/line/icons/pencil-line'
import Package from 'kubai-icons-react/line/icons/package'
import Braces from 'kubai-icons-react/line/icons/braces'
import ArrowRight from 'kubai-icons-react/line/icons/arrow-right'
import ArrowDownLeft from 'kubai-icons-react/line/icons/arrow-down-left'
import ArrowUpRight from 'kubai-icons-react/line/icons/arrow-up-right'
import RotateCcw from 'kubai-icons-react/line/icons/rotate-ccw'
import { icon } from './icons'
import { ParcelView, parcelViews } from './parcel'
import s from './playground.module.css'

const examples = {
  parcel: { title: 'Parcel', glyph: Package },
  rename: { title: 'Rename', glyph: PencilLine },
  labels: { title: 'Text labels', glyph: Type },
  headless: { title: 'Headless', glyph: Braces },
}
type Scene = keyof typeof examples
const scenes = Object.keys(examples) as Scene[]
const labels = ['Pull.', 'A little more…', 'Just a little bit more…', 'Snap!']

function useLabels(active: boolean, duration: number) {
  const playback = usePlayback()
  const [idx, next] = useCycle(
    labels.length,
    Math.max(2500, 4700 * duration),
    active && playback.running,
  )
  return {
    title: 'Text labels',
    detail: <span className="data">0{idx + 1} / 04</span>,
    detailKey: idx,
    key: idx,
    content: <span className={s.frame}>{labels[idx]}</span>,
    actions: (
      <>
        <span className="sr" role="status">
          {playback.running ? '' : labels[idx]}
        </span>
        <PlayToggle playback={playback} morph />
        <button className="press-scale" onClick={next}>
          Next label
          <ArrowRight {...icon} className="button-icon" />
        </button>
      </>
    ),
  }
}

function useRename(active: boolean) {
  const [name, setName] = useState('Studio Mac')
  const [editing, setEditing] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)
  const reduced = useReduced()

  function focusControl() {
    if (editing) {
      restoreFocus.current = true
      input.current?.focus()
      input.current?.select()
    } else if (restoreFocus.current) {
      restoreFocus.current = false
      trigger.current?.focus()
    }
  }

  useLayoutEffect(() => {
    if (!active) {
      restoreFocus.current = false
      if (editing) setEditing(false)
    } else if (reduced) {
      // Instant switches skip onMorphStart.
      focusControl()
    }
  }, [active, editing, reduced])
  return {
    title: 'Device name',
    onMorphStart: focusControl,
    detail: <span className={s.deviceName}>{name}</span>,
    detailKey: name,
    key: editing ? 'form' : 'button',
    actions: 'Edit the name, then save or cancel.',
    content: editing ? (
      <form
        onSubmit={event => {
          event.preventDefault()
          const value = new FormData(event.currentTarget).get('device')
          if (typeof value === 'string' && value.trim()) {
            setName(value.trim())
            setEditing(false)
          }
        }}
        onKeyDown={event => {
          if (event.key === 'Escape' && !event.nativeEvent.isComposing) setEditing(false)
        }}
      >
        <input
          ref={input}
          name="device"
          aria-label="Device name"
          defaultValue={name}
          maxLength={32}
          required
          pattern=".*\S.*"
        />
        <button type="submit">Save</button>
        <button type="button" onClick={() => setEditing(false)}>
          Cancel
        </button>
      </form>
    ) : (
      <button className={s.frame} ref={trigger} onClick={() => setEditing(true)}>
        Rename
      </button>
    ),
  }
}

function useParcel(active: boolean, duration: number) {
  const playback = usePlayback()
  const [index, , setIndex] = useCycle(
    parcelViews.length,
    Math.max(2400, 4700 * duration),
    active && playback.running,
  )
  const view = parcelViews[index]
  return {
    title: 'Parcel tracking',
    detail: view,
    detailKey: view,
    key: view,
    content: (
      <span className={s.parcel}>
        <ParcelView view={view} />
      </span>
    ),
    actions: (
      <>
        <PlayToggle playback={playback} morph />
        {parcelViews.map((name, i) => (
          <button
            className="press-scale"
            key={name}
            aria-pressed={view === name}
            onClick={() => {
              if (playback.running) playback.toggle()
              setIndex(i)
            }}
          >
            {name}
          </button>
        ))}
      </>
    ),
  }
}

const tall = { width: 42, height: 80 }
const wide = { width: 200, height: 36 }
function HeadlessShape({ expanded, settings }: { expanded: boolean; settings: Settings }) {
  const reduced = useReduced()
  const from = expanded ? tall : wide
  const to = expanded ? wide : tall
  const { spring } = resolveMorphTransition({ from, to, ...settings })
  return (
    <motion.div
      aria-hidden="true"
      initial={false}
      animate={to}
      transition={reduced ? { duration: 0 } : spring}
    />
  )
}

function useHeadless(settings: Settings) {
  const [expanded, set] = useState(false)
  const to = expanded ? wide : tall
  return {
    title: 'Headless spring',
    detail: (
      <span className="data">
        {to.width} × {to.height}
      </span>
    ),
    // Within this scene the headless spring drives the dimensions directly.
    key: 'shape',
    detailKey: to.width,
    content: <HeadlessShape expanded={expanded} settings={settings} />,
    actions: (
      <button
        className="press-scale"
        aria-label={expanded ? 'Shrink' : 'Stretch'}
        onClick={() => set(!expanded)}
      >
        <Taffine>{expanded ? 'Shrink' : 'Stretch'}</Taffine>
        <IconSwap active={expanded}>
          <ArrowUpRight {...icon} />
          <ArrowDownLeft {...icon} />
        </IconSwap>
      </button>
    ),
  }
}

function Stage({ scene, settings }: { scene: Scene; settings: Settings }) {
  const parcel = useParcel(scene === 'parcel', settings.duration)
  const rename = useRename(scene === 'rename')
  const text = useLabels(scene === 'labels', settings.duration)
  const headless = useHeadless(settings)
  const view = { parcel, rename, labels: text, headless }[scene]
  const bracket = (
    <svg viewBox="0 0 66 180" aria-hidden="true">
      <path d="M64 2H36Q-31 90 36 178H64Q12 90 64 2" fill="currentColor" />
    </svg>
  )
  return (
    <section className={s.stage} aria-label={view.title}>
      <div className={s.caption}>
        <span>
          <Taffine morphKey={scene}>{view.title}</Taffine>
        </span>
        <small>
          <Taffine morphKey={`${scene}:${view.detailKey}`}>{view.detail}</Taffine>
        </small>
      </div>
      <div className={s.example}>
        {bracket}
        <Taffine
          as="div"
          {...settings}
          className={scene === 'headless' ? s.shape : s.surface}
          morphKey={`${scene}:${view.key}`}
          onMorphStart={scene === 'rename' ? rename.onMorphStart : undefined}
        >
          {view.content}
        </Taffine>
        {bracket}
      </div>
      <div className={s.toolbar}>
        <Taffine as="div" morphKey={scene}>
          <div className={s.actions}>{view.actions}</div>
        </Taffine>
      </div>
    </section>
  )
}

function snippet(scene: Scene, settings: Settings) {
  const { duration, elasticity } = settings
  if (scene === 'headless')
    return `const { spring } = resolveMorphTransition({
  from, to,
  elasticity: ${elasticity},
  duration: ${duration}
})

return <motion.div animate={to} transition={spring} />`
  const props = knobs.map(k => '  ' + k + '={' + settings[k].toFixed(2) + '}').join('\n')
  const key =
    scene === 'rename'
      ? '  morphKey={editing ? "form" : "button"}\n'
      : scene === 'parcel'
        ? '  morphKey={mode}\n'
        : ''
  const body =
    scene === 'rename' ? 'editing ? form : button' : scene === 'parcel' ? 'views[mode]' : 'label'
  const start = scene === 'rename' ? '<Taffine as="div"' : '<Taffine'
  return `${start}\n${props}\n${key}>\n  {${body}}\n</Taffine>`
}

function CopyButton({ value, link = false }: { value: string; link?: boolean }) {
  const { copy, copied, status } = useCopy(value)
  const Glyph = link ? LinkIcon : Copy
  return (
    <>
      <button className="press-scale" onClick={copy} aria-label={link ? 'Copy link' : 'Copy code'}>
        {link ? 'Copy link' : 'Copy code'}
        <IconSwap active={copied}>
          <Glyph {...icon} />
          <Check {...icon} variant="outline" hover={copied} />
        </IconSwap>
      </button>
      <CopyStatus status={status} />
    </>
  )
}

export default function Playground() {
  const { settings, setSettings } = useSite()
  const { search } = useLocation()
  const [scene, select] = useState<Scene>('parcel')
  const [tab, setTab] = useState('Motion')
  const code = snippet(scene, settings)
  const visibleKnobs = scene === 'headless' ? knobs.filter(k => k !== 'blur') : knobs
  const atDefaults = knobs.every(k => settings[k] === defaultMorphOptions[k])
  // Static HTML always starts in the parcel scene. Shared links take effect after hydration.
  useEffect(() => {
    const query = parseQuery(search)
    // Shared links use the first value when a key occurs more than once.
    const first = (key: string) => {
      const value = query[key]
      return Array.isArray(value) ? value[0] : value
    }
    const target = scenes.find(k => k === first('example'))
    if (target) select(target)
    setSettings(prev => {
      const next = { ...prev }
      for (const k of knobs) {
        const raw = first(k)
        if (!raw?.trim()) continue
        const value = Number(raw)
        if (value >= minimum(k) && value <= 1) {
          next[k] = Math.round((value + Number.EPSILON) * 100) / 100
        }
      }
      return next
    })
  }, [search, setSettings])
  const share =
    typeof window === 'undefined'
      ? ''
      : withQuery(joinURL(window.location.origin, 'playground'), {
          example: scene,
          elasticity: settings.elasticity,
          duration: settings.duration,
          blur: settings.blur,
        })
  return (
    <div className={s.studio}>
      <h1 className="sr">Taffine Playground</h1>
      <Stage scene={scene} settings={settings} />
      <nav className={s.examples} aria-label="Examples">
        {scenes.map(k => {
          const { glyph: Glyph, title } = examples[k]
          return (
            <button
              className="press-scale"
              key={k}
              aria-pressed={scene === k}
              onClick={() => select(k)}
            >
              <Glyph
                {...icon}
                size={52}
                strokeWidth={3}
                variant={k === 'rename' || k === 'labels' ? 'outline' : icon.variant}
              />
              {title}
            </button>
          )
        })}
      </nav>
      <div className={`${s.tabs} segments`}>
        {['Motion', 'Code'].map(t => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className={s.panels}>
        <section data-active={tab === 'Motion'}>
          <div className="line">
            <h2>Motion</h2>
            <button
              className="press-scale"
              disabled={atDefaults}
              onClick={() => setSettings(defaultMorphOptions)}
            >
              Reset
              <RotateCcw {...icon} className="button-icon" />
            </button>
            <CopyButton value={share} link />
          </div>
          <div className={s.knobs}>
            <Taffine as="div" morphKey={visibleKnobs.length}>
              <div className={s.rows}>
                {visibleKnobs.map(k => (
                  <Slider
                    key={k}
                    name={k}
                    value={settings[k]}
                    change={v => setSettings({ ...settings, [k]: v })}
                  />
                ))}
              </div>
            </Taffine>
          </div>
        </section>
        <section data-active={tab === 'Code'}>
          <div className="line">
            <h2>JSX</h2>
            <CopyButton value={code} />
          </div>
          <div className={s.source}>
            <div className={s.sourceScroll}>
              <Taffine as="div" morphKey={scene}>
                <Code value={code} animateNumbers />
              </Taffine>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
