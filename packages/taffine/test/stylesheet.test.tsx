import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToString } from 'react-dom/server'
import Taffine from 'taffine'
import { expect, it } from 'vitest'

it('keeps the client boundary on the React entry only', () => {
  const directive = /^['"]use client['"]/
  const dist = join(import.meta.dirname, '../dist')
  expect(readFileSync(join(dist, 'index.js'), 'utf8')).toMatch(directive)
  expect(readFileSync(join(dist, 'headless.js'), 'utf8')).not.toMatch(directive)
})

it('renders a single layout stylesheet for multiple instances before hydration', () => {
  const html = renderToString(
    <>
      <Taffine className="anchor">First</Taffine>
      <Taffine as="div">Second</Taffine>
    </>,
  )
  expect(html.match(/<style\b/g)).toHaveLength(1)
  expect(html).toContain('data-precedence="low"')
  expect(html).toMatch(/data-href="taffine-[a-f0-9]+"/)
  expect(html).toContain(':where([data-taffine])')
  expect(html).toContain('class="anchor"')
  expect(html.match(/data-taffine=""/g)).toHaveLength(2)
})
