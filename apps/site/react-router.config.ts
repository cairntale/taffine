import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Config } from '@react-router/dev/config'

const pages = ['/', '/playground', '/references']

export default {
  ssr: false,
  prerender: pages,
  buildDirectory: 'dist',
  async buildEnd({ reactRouterConfig }) {
    const origin = process.env.VITE_SITE_URL
    if (!origin) return
    const urls = pages
      .map(page => '<url><loc>' + new URL(page, origin).href + '</loc></url>')
      .join('\n')
    await writeFile(
      resolve(reactRouterConfig.buildDirectory, 'client/sitemap.xml'),
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '\n</urlset>',
    )
  },
} satisfies Config
