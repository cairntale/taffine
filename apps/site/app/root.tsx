import { useState, type ReactNode } from 'react'
import { Link, Links, NavLink, Outlet, Scripts, ScrollRestoration, useLocation } from 'react-router'
import { defaultMorphOptions } from 'taffine/headless'
import ArrowUpRight from 'kubai-icons-react/line/icons/arrow-up-right'
import ArrowRight from 'kubai-icons-react/line/icons/arrow-right'
import { trailingIcon } from './icons'
import './site.css'

const year = new Date().getUTCFullYear()
const copyrightYears = year > 2026 ? `2026–${year}` : '2026'

const pages = {
  '/': [
    'Elastic UI transitions for React',
    'A little sugar, a lot of math. Turn a swatch into a color picker or a button into a form. Taffine animates size and content together in React.',
  ],
  '/playground': [
    'Playground',
    'How much bounce is just right? Try it on a button, a form or a tracking card. Tune the motion, then copy the code.',
  ],
  '/references': [
    'References',
    'Start with the React component or build your own with the headless API. Explore props, callbacks and the math behind the motion.',
  ],
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#191711" />
        <link rel="icon" type="image/png" sizes="96x96" href="/favicon.png" />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function Site() {
  const path = useLocation().pathname.replace(/\/$/, '') || '/'
  const [name, description] = pages[path as keyof typeof pages] ?? ['Not found', 'Page not found.']
  const title = path === '/' ? 'Taffine · ' + name : name + ' · Taffine'
  const [settings, setSettings] = useState(defaultMorphOptions)
  const origin = import.meta.env.VITE_SITE_URL?.replace(/\/$/, '') ?? ''
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={origin + path} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={origin + '/kinetic-wrap.png'} />
      <a href="#main" className="skip">
        Skip to content
      </a>
      <header>
        <nav className="mast" aria-label="Main">
          <NavLink className="brand" to="/" end>
            Taffine
          </NavLink>
          <span className="tagline">Elastic UI transitions for React</span>
          <NavLink to="/playground">Playground</NavLink>
          <NavLink to="/references">References</NavLink>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <Outlet context={{ settings, setSettings }} />
      </main>
      {path !== '/playground' && (
        <footer>
          <div>
            <small>© {copyrightYears} Cairntale LLC</small>
            <a href="https://github.com/cairntale/taffine/blob/main/LICENSE">
              MIT License
              <ArrowUpRight {...trailingIcon} />
            </a>
          </div>
          <nav aria-label="Footer">
            <Link to="/references#origins">Origins</Link>
            <a href="https://github.com/cairntale/taffine">
              GitHub
              <ArrowUpRight {...trailingIcon} />
            </a>
            <a href="https://cairntale.com/">
              Company
              <ArrowUpRight {...trailingIcon} />
            </a>
          </nav>
        </footer>
      )}
    </>
  )
}

export function ErrorBoundary() {
  return (
    <main className="error">
      <h1>Page unavailable.</h1>
      <a href="/">
        Back to Taffine
        <ArrowRight {...trailingIcon} />
      </a>
    </main>
  )
}
