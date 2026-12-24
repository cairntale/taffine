import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import Taffine from 'taffine'
import { resolveMorphTransition } from 'taffine/headless'
import styles from './MorphLab.module.scss'

const labels = ['On my way', 'Running five minutes late', 'Almost there', 'Here!']

function TextLabels() {
  const [index, setIndex] = useState(0)
  const [autoplay, setAutoplay] = useState(false)
  const reduced = useReducedMotion()

  function next() {
    setIndex(current => (current + 1) % labels.length)
  }

  useEffect(() => {
    if (!autoplay || reduced) return
    const timer = window.setInterval(next, 2200)
    return () => window.clearInterval(timer)
  }, [autoplay, reduced])

  return (
    <section>
      <div>
        <h2>Text labels</h2>
        <div className={styles.controls}>
          <button type="button" onClick={next}>
            Next label
          </button>
          <label>
            <input
              type="checkbox"
              checked={autoplay && !reduced}
              disabled={!!reduced}
              onChange={event => setAutoplay(event.currentTarget.checked)}
            />
            Autoplay
          </label>
        </div>
      </div>
      <div className={styles.stage}>
        <div className={styles.bubble} aria-live={autoplay ? 'off' : 'polite'}>
          <Taffine>{labels[index]}</Taffine>
        </div>
      </div>
    </section>
  )
}

function Rename() {
  const [name, setName] = useState('Studio Mac')
  const [editing, setEditing] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)

  useLayoutEffect(() => {
    if (editing) {
      restoreFocus.current = true
      input.current?.focus()
      input.current?.select()
    } else if (restoreFocus.current) {
      trigger.current?.focus()
      restoreFocus.current = false
    }
  }, [editing])

  return (
    <section>
      <div>
        <h2>Device name</h2>
        <output>{name}</output>
      </div>
      <div className={styles.stage}>
        <Taffine as="div" className={styles.anchor} morphKey={editing ? 'form' : 'button'}>
          {editing ? (
            <form
              onSubmit={event => {
                event.preventDefault()
                const value = new FormData(event.currentTarget).get('device')
                if (typeof value === 'string') setName(value.trim())
                setEditing(false)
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
            <button type="button" ref={trigger} onClick={() => setEditing(true)}>
              Rename
            </button>
          )}
        </Taffine>
      </div>
    </section>
  )
}

const sizes = ['Small', 'Medium', 'Large'] as const

function RapidReversal() {
  const [size, setSize] = useState<(typeof sizes)[number]>('Medium')

  return (
    <section>
      <div>
        <h2>Rapid reversal</h2>
        <div className={styles.controls}>
          {sizes.map(option => (
            <button
              type="button"
              key={option}
              aria-pressed={option === size}
              onClick={() => setSize(option)}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.stage}>
        <Taffine className={styles.parcel} morphKey={size} duration={0.55}>
          {size === 'Small' && <span className={styles.dot} />}
          {size === 'Medium' && <span className={styles.status}>In transit</span>}
          {size === 'Large' && (
            <span className={styles.details}>
              <strong>Out for delivery</strong>
              Today, 2–4 PM
            </span>
          )}
        </Taffine>
      </div>
    </section>
  )
}

const tall = { width: 42, height: 80 }
const wide = { width: 200, height: 36 }

function Headless() {
  const [expanded, setExpanded] = useState(false)
  const reduced = useReducedMotion()
  const from = expanded ? tall : wide
  const to = expanded ? wide : tall
  const { spring } = resolveMorphTransition({ from, to })

  return (
    <section>
      <div>
        <h2>Headless spring</h2>
        <button type="button" onClick={() => setExpanded(current => !current)}>
          {expanded ? 'Shrink' : 'Stretch'}
        </button>
      </div>
      <div className={styles.stage}>
        <motion.div
          aria-hidden="true"
          className={styles.shape}
          initial={false}
          animate={to}
          transition={reduced ? { duration: 0 } : spring}
        />
      </div>
    </section>
  )
}

export default function MorphLab() {
  return (
    <main className={styles.lab}>
      <h1>Taffine Playground</h1>
      <TextLabels />
      <Rename />
      <RapidReversal />
      <Headless />
    </main>
  )
}
