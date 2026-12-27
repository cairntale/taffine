import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { withFragment } from 'ufo'
import { Copy, Snippet } from './controls'
import { kineticWrap } from './artwork'
import ArrowRight from 'kubai-icons-react/line/icons/arrow-right'
import ArrowUp from 'kubai-icons-react/line/icons/arrow-up'
import Search from 'kubai-icons-react/line/icons/search'
import X from 'kubai-icons-react/line/icons/x'
import { icon, trailingIcon } from './icons'
import s from './references.module.css'

const topics = [
  {
    id: 'react',
    group: 'React',
    title: 'Getting started',
    content: (
      <>
        <p>
          Use React <span className="data">19</span> and React DOM <span className="data">19</span>{' '}
          with Motion <span className="data">13</span>, <span className="data">14</span> or{' '}
          <span className="data">15</span>. No CSS import required.
        </p>
        <div className="snip">
          <Copy
            label="Copy install command"
            text="npm i taffine motion"
            value="npm i taffine motion"
          />
        </div>
        <p>
          Wrap the part of the interface that changes. Taffine animates its width, height and
          content together.
        </p>
        <Snippet
          value={`import Taffine from 'taffine'
import type { ReactNode } from 'react'

type Props = {
  open: boolean
  swatch: ReactNode
  picker: ReactNode
}

export function ColorControl({
  open, swatch, picker
}: Props) {
  return (
    <Taffine
      as="div"
      morphKey={open ? 'picker' : 'swatch'}
    >
      {open ? picker : swatch}
    </Taffine>
  )
}`}
        />
        <p>
          Use <code>morphKey</code> to distinguish layouts. A single child with its own React key
          works too. Strings and numbers are keyed automatically.
        </p>
      </>
    ),
  },
  {
    id: 'motion',
    group: 'React',
    title: 'Motion props',
    content: (
      <>
        <p>All three are optional. Start with the defaults.</p>
        <div className={s.params}>
          <div className={s.param} id="elasticity">
            <div>
              <code>elasticity</code>
              <span className={s.value}>0.15</span>
            </div>
            <p>
              Controls rebound relative to the target size. Accepts <code>0</code> to <code>1</code>
              . Use <code>0</code> for no bounce.
            </p>
          </div>
          <div className={s.param} id="duration">
            <div>
              <code>duration</code>
              <span className={s.value}>0.35 s</span>
            </div>
            <p>
              Base response time in seconds. Larger changes take a little longer. Zero or negative
              values restore the default.
            </p>
          </div>
          <div className={s.param} id="blur">
            <div>
              <code>blur</code>
              <span className={s.value}>0.35</span>
            </div>
            <p>
              Scales blur relative to visual detail. Set to <code>0</code> to skip both blur and
              pixel sampling.
            </p>
          </div>
        </div>
        <div className={s.tip}>
          <b>What if the view changes again?</b>
          <p>
            Taffine starts from the current size and keeps as much velocity as the new transition
            allows.
          </p>
        </div>
      </>
    ),
  },
  {
    id: 'identity',
    group: 'React',
    title: 'Keys & layout',
    content: (
      <>
        <h3>What triggers a morph?</h3>
        <p>
          Strings, numbers and booleans use their string value. A single keyed element uses its
          React key. Other children share one identity.
        </p>
        <h3>
          <code>morphKey</code>
        </h3>
        <p>
          Set a key to change modes without animating every keystroke. A React key on Taffine itself
          remounts the component and loses the previous measurement.
        </p>
        <Snippet
          value={`<Taffine
  as="div"
  morphKey={editing ? 'form' : 'button'}
>
  {editing
    ? <RenameForm />
    : <RenameButton />}
</Taffine>`}
        />
        <h3>
          <code>as</code> · <code>className</code> · <code>style</code>
        </h3>
        <p>
          Both container and layers default to <code>span</code>. Use <code>div</code> for block
          content. Style the container with <code>className</code> or <code>style</code>. Taffine
          takes over width and height after measuring.
        </p>
        <h3>Stylesheet policy</h3>
        <p>
          React instances share an inline stylesheet. A policy of <code>style-src 'self'</code>{' '}
          blocks it. Taffine does not accept a nonce.
        </p>
      </>
    ),
  },
  {
    id: 'events',
    group: 'React',
    title: 'Events',
    content: (
      <>
        <h3>
          <code>onMorphStart(transition)</code>
        </h3>
        <p>
          Fires when the spring and fades start, with final blur values. If the key changes while
          sampling, only the latest switch starts.
        </p>
        <h3>
          <code>onMorphingChange(morphing)</code>
        </h3>
        <p>
          Reports <code>true</code> once as the fade begins, even if interrupted. Reports{' '}
          <code>false</code> once the active layer has faded in. The spring may still be moving.
        </p>
        <h3>Initial render</h3>
        <p>Neither callback fires on mount or with reduced motion. Outgoing layers are inert.</p>
      </>
    ),
  },
  {
    id: 'reduced',
    group: 'React',
    title: 'Reduced motion',
    content: (
      <>
        <p>
          When reduced motion is enabled, Taffine swaps content instantly and skips both animation
          callbacks.
        </p>
        <p>
          Keep application logic independent of animation completion. A form should still save with
          motion turned off.
        </p>
      </>
    ),
  },
  {
    id: 'transition',
    group: 'Headless',
    title: 'Resolve a transition',
    content: (
      <>
        <h3>
          <code>resolveMorphTransition</code>
        </h3>
        <p>
          Supply both sizes to get a spring and two fades. No DOM, React or stylesheet required.
          Motion is still required.
        </p>
        <Snippet
          value={`import {
  resolveMorphTransition
} from 'taffine/headless'

const transition = resolveMorphTransition({
  from: { width: 80, height: 36 },
  to: { width: 210, height: 48 },
  elasticity: 0.2,
})`}
        />
        <h3>Rendering the result</h3>
        <p>
          Drive both dimensions with <code>transition.spring</code>. Fade the outgoing layer from{' '}
          <code>1</code> to <code>0</code> with <code>exit.fade</code>, and the incoming one from{' '}
          <code>0</code> to <code>1</code> with <code>enter.fade</code>.
        </p>
        <p>
          Both entry points support Motion <span className="data">13</span>,{' '}
          <span className="data">14</span> and <span className="data">15</span>.
        </p>
      </>
    ),
  },
  {
    id: 'velocity',
    group: 'Headless',
    title: 'Carry velocity',
    content: (
      <>
        <h3>
          <code>resolveMorphVelocityScale</code>
        </h3>
        <p>
          On interruption, use the current size as <code>from</code>. Pass the new transition and
          signed width and height velocities in CSS pixels per second. Multiply both velocities by
          the returned factor.
        </p>
        <Snippet
          value={`const scale = resolveMorphVelocityScale(
  transition,
  velocity,
)

const nextVelocity = {
  width: velocity.width * scale,
  height: velocity.height * scale,
}`}
        />
      </>
    ),
  },
  {
    id: 'detail',
    group: 'Headless',
    title: 'Sample detail',
    content: (
      <>
        <h3>
          <code>sampleDetailSize</code> · <code>refineMorphBlur</code>
        </h3>
        <p>
          Supply <code>detailSize</code> directly or call{' '}
          <code>sampleDetailSize(element, size)</code> on each rendered layer. Pass both promises to{' '}
          <code>refineMorphBlur(transition, exitDetail, enterDetail)</code>. The timing stays
          intact.
        </p>
        <Snippet
          value={`const radius =
  layer.maxBlurPx * (1 - opacity)`}
        />
        <h3>
          <code>blurSource</code>
        </h3>
        <p>
          One of <code>off</code>, <code>fallback</code>, <code>detailSize</code> or{' '}
          <code>mixed</code>.
        </p>
        <p>Sampling is optional. If it fails, the transition continues using its estimate.</p>
      </>
    ),
  },
  {
    id: 'origins',
    group: 'Project',
    title: 'Origins & credits',
    content: (
      <>
        <h3>It started in Chimeling.</h3>
        <p>Taffine grew out of LiquidMorph, a motion experiment built for Chimeling.</p>
        <p>
          Apple's Liquid Glass inspired how Taffine moves.{' '}
          <a href="https://torph.lochie.me/" target="_blank" rel="noopener">
            Torph by Lochie
          </a>{' '}
          showed us how simple the API could be.
        </p>
        <h3>Why Taffine?</h3>
        <p>
          <i>Taffy</i> + <i>affine</i>. You can stretch a piece of taffy by hand. You can stretch a
          shape with an affine transformation.
        </p>
        <h3>Beyond the label</h3>
        <p>
          A short word can turn into a whole form. Now the question is how to let the container
          stretch in two directions while keeping the new content legible.
        </p>
        <p>
          <Link to="/#math">Explore the three controls</Link>
        </p>
        <h3>Under the hood</h3>
        <p>
          Motion powers the spring. Taffine uses SnapDOM to sample content on demand and pre-samples
          during idle time if the browser supports <code>requestIdleCallback</code>. On a switch it
          waits up to 500 ms for both samples. If sampling fails or times out, it uses estimated
          blur for the entire animation.
        </p>
      </>
    ),
  },
]

function Contents({ active, close }: { active: string; close?: () => void }) {
  const [filter, setFilter] = useState('')
  const q = filter.toLowerCase().trim()
  const matches = topics.filter(
    t =>
      !q ||
      [t.title, t.group, document.getElementById(t.id)?.textContent]
        .join(' ')
        .toLowerCase()
        .includes(q),
  )
  const best = matches.find(t => t.title.toLowerCase().includes(q) || t.id === q) ?? matches[0]
  const first = useRef<HTMLAnchorElement>(null)
  return (
    <nav className={s.contents} aria-label="Contents">
      <label>
        <Search {...icon} size={19} variant="outline" trigger="none" />
        <input
          type="search"
          placeholder="Find a topic"
          aria-label="Filter topics"
          value={filter}
          onChange={e => setFilter(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) first.current?.click()
          }}
        />
      </label>
      {matches.length === 0 && <p>No matching topic.</p>}
      {matches.map((t, i) => (
        <div key={t.id}>
          {matches[i - 1]?.group !== t.group && <strong data-group={t.group}>{t.group}</strong>}
          <a
            ref={t === best ? first : null}
            href={withFragment('', t.id)}
            onClick={close}
            aria-current={active === t.id ? 'location' : undefined}
          >
            {t.title}
          </a>
        </div>
      ))}
    </nav>
  )
}
export default function References() {
  const [active, setActive] = useState('react')
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const sections = topics.map(t => document.getElementById(t.id)!)
    function update() {
      const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
      setActive(
        end
          ? 'origins'
          : (sections.findLast(el => el.getBoundingClientRect().top <= 90)?.id ?? 'react'),
      )
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  return (
    <div className={s.book}>
      <div className={s.title}>
        <h1>References</h1>
        <div>
          <img
            {...kineticWrap}
            sizes="(max-width: 760px) 21vw, (max-width: 940px) 125px, 169px"
            alt=""
          />
        </div>
      </div>
      <div className={s.layout}>
        <aside>
          <Contents active={active} />
        </aside>
        <article>
          {topics.map(t => (
            <section key={t.id} id={t.id} tabIndex={-1}>
              <div className={s.sectionHeading}>
                <h2>{t.title}</h2>
                {t.id === 'motion' && (
                  <Link to="/playground">
                    Try them together
                    <ArrowRight {...trailingIcon} />
                  </Link>
                )}
              </div>
              {t.content}
            </section>
          ))}
        </article>
      </div>
      <button className={s.open} onClick={() => dialog.current?.showModal()}>
        Contents
        <ArrowUp {...trailingIcon} />
      </button>
      <dialog ref={dialog} aria-label="References contents">
        <div className="line">
          <b>Contents</b>
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X {...icon} size={22} />
          </button>
        </div>
        <Contents active={active} close={() => dialog.current?.close()} />
      </dialog>
    </div>
  )
}
