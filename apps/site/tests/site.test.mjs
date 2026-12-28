import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { joinURL, parseURL, withHttps } from 'ufo'

const client = join(import.meta.dirname, '../dist/client')

const routes = [
  [
    '/',
    'Taffine · Elastic UI transitions for React',
    [
      'Install.',
      'Wrap what changes.',
      '<code>npm i taffine motion</code>',
      '&lt;Taffine&gt;{view}&lt;/Taffine&gt;',
      'morphKey={mode}',
      'aria-label="Pause poster"',
      '<code>elasticity</code>',
      '<code>duration</code>',
      '<code>blur</code>',
      'aria-label="Copy JSX"',
      'aria-label="Copy install command"',
      'aria-label="Copy React example"',
      'id="math"',
    ],
  ],
  [
    '/playground',
    'Playground · Taffine',
    ['Parcel tracking', 'Card', 'Text labels', 'Rename', 'Headless', '<code>elasticity</code>'],
  ],
  [
    '/references',
    'References · Taffine',
    [
      'ColorControl',
      'morphKey=',
      'id="elasticity"',
      'id="duration"',
      'id="blur"',
      'id="morphKey"',
      'id="onMorphStart"',
      'id="onMorphingChange"',
      'id="resolveMorphTransition"',
      'id="resolveMorphVelocityScale"',
      'id="sampleDetailSize"',
      'id="refineMorphBlur"',
      'id="blurSource"',
      'resolveMorphTransition',
      'id="origins"',
    ],
  ],
]

for (const [route, title, content] of routes) {
  test(route + ' has distinct, usable HTML before hydration', async () => {
    const html = await readFile(join(client, route, 'index.html'), 'utf8')
    const page = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
    if (route === '/') {
      const demo = page.match(/<button\b[^>]*data-view="swatches"[^>]*>[\s\S]*?<\/button>/)?.[0]
      assert.ok(demo, 'Missing interactive swatches before hydration')
      assert.ok(demo.includes('aria-label="Show next control (current: swatches)"'))
      assert.doesNotMatch(demo, /<video\b/)
      // The first observer update must not shift the poster.
      const svg = demo.match(/data-taffine[\s\S]*?(<svg\b[^>]*>)/)?.[1]
      assert.ok(svg, 'Missing Taffine artwork')
      for (const axis of ['width', 'height']) {
        const size = svg.match(new RegExp(axis + '="([^"]+)"'))?.[1]
        assert.ok(size && demo.includes('--control-' + axis + ':' + size))
      }
    }
    assert.ok(page.includes('<title>' + title + '</title>'))
    assert.match(page, /<meta name="description" content="[^"]+"/)
    const canonical = page.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
    assert.ok(canonical)
    const { protocol, host, pathname } = parseURL(canonical)
    assert.equal(protocol, 'https:')
    assert.ok(host)
    assert.equal(pathname, route)
    const meta = Object.fromEntries(
      Array.from(page.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]+)"/g), m => [
        m[1],
        m[2],
      ]),
    )
    for (const prefix of ['og', 'twitter']) {
      assert.equal(meta[prefix + ':title'], title)
      assert.equal(meta[prefix + ':description'], meta.description)
      assert.equal(meta[prefix + ':image'], joinURL(withHttps(host), 'og.png'))
    }
    assert.equal(meta['og:url'], canonical)
    assert.equal(meta['og:video'], joinURL(withHttps(host), 'og.mp4'))
    assert.equal(meta['twitter:card'], 'summary_large_image')
    assert.equal(meta['twitter:site'], '@cairntale')
    assert.doesNotMatch(page, /name="twitter:player/)
    if (route !== '/playground') assert.ok(page.includes('href="https://x.com/cairntale"'))
    const nav = page.match(/<nav\b[^>]*\baria-label="Main"[^>]*>([\s\S]*?)<\/nav>/)?.[1]
    assert.ok(nav)
    const links = Array.from(nav.matchAll(/<a ([^>]+)>([^<]+)<\/a>/g))
    assert.deepEqual(
      links.map(([, attrs, name]) => [name, attrs.match(/href="([^"]+)"/)?.[1]]),
      [
        ['Taffine', '/'],
        ['Playground', '/playground'],
        ['References', '/references'],
      ],
    )
    assert.deepEqual(
      links
        .filter(([, attrs]) => attrs.includes('aria-current="page"'))
        .map(([, attrs]) => attrs.match(/href="([^"]+)"/)?.[1]),
      [route],
    )
    // Ignore inline syntax highlighting and React's text separators.
    const unstyled = page.replace(/<\/?[bi]>|<!-- -->/g, '')
    for (const fragment of content) assert.ok(unstyled.includes(fragment), fragment)
  })
}
