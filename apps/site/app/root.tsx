import { useState, type ReactNode } from 'react'
import { resolveValue, Toaster } from 'react-hot-toast'
import { Links, NavLink, Outlet, Scripts, ScrollRestoration, useLocation } from 'react-router'
import { defaultMorphOptions } from 'taffine/headless'
import ArrowUpRight from 'kubai-icons-react/line/icons/arrow-up-right'
import ArrowRight from 'kubai-icons-react/line/icons/arrow-right'
import { joinURL, withoutTrailingSlash } from 'ufo'
import { trailingIcon } from './icons'
import { pages, siteOrigin } from './site'
import geistLatin from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url'
import '@fontsource-variable/geist/wght.css'
import '@fontsource-variable/geist-mono/wght.css'
import './site.css'

const year = new Date().getUTCFullYear()
const copyrightYears = year > 2026 ? `2026–${year}` : '2026'

const origin = siteOrigin(import.meta.env.VITE_SITE_URL)
const image = joinURL(origin, 'og.png')
const video = joinURL(origin, 'og.mp4')
const imageAlt = 'Taffine: Elastic UI for React. A checkmark expands into a color picker.'
const repositoryUrl = 'https://github.com/cairntale/taffine'
const licenseUrl = joinURL(repositoryUrl, 'blob/main/LICENSE')
const structuredData = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'SoftwareSourceCode',
  name: 'Taffine',
  description: pages['/'][1],
  url: origin,
  image,
  author: { '@type': 'Organization', name: 'Cairntale LLC', url: 'https://cairntale.com/' },
  license: licenseUrl,
  programmingLanguage: 'TypeScript',
  codeRepository: repositoryUrl,
  sameAs: 'https://www.npmjs.com/package/taffine',
}).replaceAll('<', '\\u003c')

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#191711" />
        <link rel="preload" href={geistLatin} as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="icon" type="image/png" sizes="96x96" href="/favicon.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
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
  const path = withoutTrailingSlash(useLocation().pathname)
  const canonical = joinURL(origin, path)
  const [name, description] = pages[path as keyof typeof pages] ?? ['Not found', 'Page not found.']
  const title = path === '/' ? 'Taffine · ' + name : name + ' · Taffine'
  const [settings, setSettings] = useState(defaultMorphOptions)
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="Taffine" />
      <meta property="og:locale" content="en_US" />
      <meta property="og:url" content={canonical} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:video" content={video} />
      <meta property="og:video:secure_url" content={video} />
      <meta property="og:video:type" content="video/mp4" />
      <meta property="og:video:width" content="1200" />
      <meta property="og:video:height" content="630" />
      <meta property="og:image" content={image} />
      <meta property="og:image:secure_url" content={image} />
      <meta property="og:image:type" content="image/png" />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={imageAlt} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content="@cairntale" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />
      <meta name="twitter:image:alt" content={imageAlt} />
      {path === '/' && <script type="application/ld+json">{structuredData}</script>}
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
      <Toaster
        position="bottom-center"
        containerStyle={{ bottom: 'var(--toast-offset)' }}
        toastOptions={{ duration: 1800, removeDelay: 220 }}
      >
        {toast => (
          <div className="toast" data-visible={toast.visible} {...toast.ariaProps}>
            {resolveValue(toast.message, toast)}
          </div>
        )}
      </Toaster>
      {path !== '/playground' && (
        <footer>
          <div>
            <small>© {copyrightYears} Cairntale LLC</small>
            <a href={licenseUrl}>
              MIT License
              <ArrowUpRight {...trailingIcon} />
            </a>
          </div>
          <nav aria-label="Footer">
            <a href={repositoryUrl}>
              GitHub
              <ArrowUpRight {...trailingIcon} />
            </a>
            <a href="https://x.com/cairntale" aria-label="Cairntale on X">
              X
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
