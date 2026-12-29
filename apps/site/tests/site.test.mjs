import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { joinURL, parseURL, withHttps } from 'ufo'
import { build } from 'vite'

const client = join(import.meta.dirname, '../dist/client')

test('Fontsource outputs match the immutable cache rule and carry their content hash', async () => {
  const manifest = JSON.parse(await readFile(join(client, '../client-manifest.json'), 'utf8'))
  const fonts = new Set()
  for (const { src, file } of Object.values(manifest)) {
    if (/(?:^|\/)node_modules\/@fontsource(?:-variable)?\/.*\.(woff2?|ttf|otf|eot)$/i.test(src)) {
      fonts.add(file)
    }
  }
  assert.ok(fonts.size, 'No Fontsource fonts found in the client manifest')

  const headers = await readFile(join(client, '_headers'), 'utf8')
  const rule = headers.match(
    /^(\/assets\/\*\.woff2)\r?\n[ \t]+Cache-Control: public, max-age=31536000, immutable$/m,
  )?.[1]
  assert.ok(rule, 'Missing immutable Fontsource cache rule')
  const [prefix, suffix] = rule.split('*')
  for (const file of fonts) {
    const path = joinURL('/', file)
    assert.ok(
      path.startsWith(prefix) && path.endsWith(suffix),
      'Not covered by ' + rule + ': ' + path,
    )
  }

  // Let Vite recompute the hashes from the shipped bytes, not just check the suffix shape.
  const { output } = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    build: {
      write: false,
      assetsInlineLimit: 0,
      rolldownOptions: {
        input: Array.from(fonts, file => join(client, file)),
        output: { assetFileNames: '[hash][extname]' },
      },
    },
  })
  const assets = output.filter(item => item.type === 'asset')
  assert.equal(assets.flatMap(asset => asset.names).length, fonts.size)
  for (const asset of assets) {
    for (const name of asset.names) {
      assert.ok(name.endsWith('-' + asset.fileName), 'Invalid content hash: ' + name)
    }
  }
})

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
