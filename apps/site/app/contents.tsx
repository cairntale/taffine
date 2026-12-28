import { useLayoutEffect, useRef, useState } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { withFragment } from 'ufo'
import ArrowUp from 'kubai-icons-react/line/icons/arrow-up'
import Search from 'kubai-icons-react/line/icons/search'
import X from 'kubai-icons-react/line/icons/x'
import { icon, trailingIcon } from './icons'
import { searchTopics, type Result, type Topic } from './reference-search'
import s from './references.module.css'

type Props = { topics: Topic[]; active: string; entry?: string }

export function topicEntries(section: HTMLElement) {
  return Array.from(section.querySelectorAll<HTMLElement>('h3[id], h3 code[id], div[id]'))
}

function indexTopic(topic: Topic) {
  const section = document.getElementById(topic.id)!
  const entries = topicEntries(section).map(el => ({
    id: el.id,
    label: el.matches('div') ? el.id : el.textContent!,
  }))
  return { ...topic, entries, text: section.innerText.replace(/\s+/g, ' ') }
}

function highlight(text: string, query: string) {
  if (!query) return text
  const parts = []
  const lower = text.toLowerCase()
  let from = 0
  for (let i = lower.indexOf(query); i >= 0; i = lower.indexOf(query, from)) {
    parts.push(text.slice(from, i), <mark key={i}>{text.slice(i, i + query.length)}</mark>)
    from = i + query.length
  }
  return (
    <>
      {parts}
      {text.slice(from)}
    </>
  )
}

export function Contents({
  topics,
  active,
  entry,
  select,
}: Props & { select?: (href: string) => void }) {
  const [filter, setFilter] = useState('')
  const [matches, setMatches] = useState<Result[]>([])
  const index = useRef<ReturnType<typeof indexTopic>[] | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const query = filter.trim().toLowerCase()
  const results: Result[] = query ? matches : topics.map(topic => ({ topic, id: topic.id }))
  const current = query && matches.some(result => result.id === entry) ? entry : active

  return (
    <nav className={s.contents} aria-label="Contents">
      <label>
        <Search {...icon} size={19} variant="outline" trigger="none" />
        <input
          type="search"
          placeholder="Find a topic"
          aria-label="Filter topics"
          value={filter}
          onChange={e => {
            const value = e.target.value
            setFilter(value)
            if (value.trim()) {
              index.current ??= topics.map(indexTopic)
              setMatches(searchTopics(index.current, value))
            }
            list.current!.scrollTop = 0
          }}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              list.current?.querySelector('a')?.click()
            }
          }}
        />
      </label>
      <div ref={list} className={s.results}>
        {results.length === 0 && <p role="status">No matching topic.</p>}
        {results.map(({ topic, id, detail }, i) => (
          <div key={id}>
            {results[i - 1]?.topic.group !== topic.group && (
              <strong data-group={topic.group}>
                <span>{highlight(topic.group, query)}</span>
              </strong>
            )}
            <a
              href={withFragment('', id)}
              onClick={e => {
                if (!select || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                e.preventDefault()
                select(e.currentTarget.href)
              }}
              aria-current={current === id ? 'location' : undefined}
            >
              {highlight(topic.title, query)}
              {detail && <span className={s.detail}> → {highlight(detail, query)}</span>}
            </a>
          </div>
        ))}
      </div>
    </nav>
  )
}

export function MobileContents(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        className={`${s.open} press-scale`}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        Contents
        <ArrowUp {...trailingIcon} />
      </button>
      {open && <Sheet {...props} dismiss={() => setOpen(false)} />}
    </>
  )
}

function Sheet({ dismiss, ...props }: Props & { dismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const closing = useRef(false)
  const reduced = useReducedMotion()
  // A fraction keeps the backdrop and panel in sync even when the keyboard resizes the sheet.
  const progress = useMotionValue(1)
  const y = useTransform(progress, [0, 1], ['0%', '100%'])
  const opacity = useTransform(progress, [0, 1], [1, 0])
  const drag = useRef({ start: 0, height: 1 })

  useLayoutEffect(() => {
    const modal = dialog.current!
    const viewport = window.visualViewport
    function fit() {
      if (!viewport) return
      modal.style.top = viewport.offsetTop + 'px'
      modal.style.height = viewport.height + 'px'
    }
    modal.showModal()
    fit()
    viewport?.addEventListener('resize', fit)
    viewport?.addEventListener('scroll', fit)
    const list = modal.querySelector<HTMLElement>('.' + s.results)!
    const current = list.querySelector<HTMLElement>('[aria-current]')
    if (current)
      list.scrollTop =
        current.getBoundingClientRect().top -
        list.getBoundingClientRect().top +
        (current.offsetHeight - list.clientHeight) / 2
    if (reduced) progress.set(0)
    else animate(progress, 0, { type: 'spring', stiffness: 480, damping: 42 })
    return () => {
      viewport?.removeEventListener('resize', fit)
      viewport?.removeEventListener('scroll', fit)
      progress.stop()
      modal.close()
    }
  }, [progress, reduced])

  function close(href?: string, velocity = 0) {
    if (closing.current) return
    closing.current = true
    function finish() {
      // Restore focus and release the scroll lock before following the fragment.
      dialog.current?.close()
      dismiss()
      if (href) window.location.assign(href)
    }
    if (reduced) finish()
    else
      animate(progress, 1, {
        type: 'spring',
        stiffness: 850,
        damping: 56,
        velocity,
        onComplete: finish,
      })
  }

  return (
    <dialog
      ref={dialog}
      aria-label="References contents"
      onCancel={e => {
        e.preventDefault()
        close()
      }}
    >
      <motion.div className={s.scrim} style={{ opacity }} onClick={() => close()} />
      <motion.div ref={sheet} className={s.sheet} style={{ y }}>
        <div className={s.sheetHeader}>
          <motion.div
            className={s.grip}
            onPanStart={() => {
              if (closing.current) return
              progress.stop()
              drag.current = { start: progress.get(), height: sheet.current!.clientHeight }
            }}
            onPan={(_, info) => {
              if (closing.current) return
              const { start, height } = drag.current
              progress.set(Math.max(0, Math.min(1, start + info.offset.y / height)))
            }}
            onPanEnd={(e, info) => {
              if (closing.current) return
              const velocity = info.velocity.y / drag.current.height
              if (e.type !== 'pointercancel' && progress.get() + velocity * 0.18 > 0.35) {
                close(undefined, velocity)
              } else if (reduced) progress.set(0)
              else animate(progress, 0, { type: 'spring', stiffness: 480, damping: 42, velocity })
            }}
          >
            <b>Contents</b>
          </motion.div>
          <button className="press-scale" aria-label="Close" onClick={() => close()}>
            <X {...icon} size={22} />
          </button>
        </div>
        <Contents {...props} select={close} />
      </motion.div>
    </dialog>
  )
}
