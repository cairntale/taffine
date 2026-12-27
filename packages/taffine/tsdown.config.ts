import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'tsdown'

const stylesheetPath = join(import.meta.dirname, 'src/Taffine.css')

export default defineConfig(options => ({
  entry: { index: './src/index.ts', headless: './src/headless.ts' },
  platform: 'neutral',
  unbundle: true,
  fixedExtension: false,
  dts: true,
  sourcemap: true,
  publint: true,
  attw: { profile: 'esm-only' },
  clean: !options.watch,
  plugins: [
    {
      name: 'taffine-stylesheet',
      resolveId(source) {
        if (source === './Taffine.css') return stylesheetPath + '.js'
      },
      load(id) {
        if (id !== stylesheetPath + '.js') return
        this.addWatchFile(stylesheetPath)
        const css = readFileSync(stylesheetPath, 'utf8')
        // React deduplicates styles by href, including across installed versions.
        const href = 'taffine-' + hash('sha256', css, 'hex').slice(0, 12)
        return 'export default ' + JSON.stringify({ css, href })
      },
    },
  ],
}))
