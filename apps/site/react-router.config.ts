import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Config } from '@react-router/dev/config'
import { joinURL } from 'ufo'
import { pages, siteOrigin } from './app/site'

const routes = Object.keys(pages)

export default {
  ssr: false,
  prerender: routes,
  buildDirectory: 'dist',
  async buildEnd({ reactRouterConfig, viteConfig }) {
    const origin = siteOrigin(viteConfig.env.VITE_SITE_URL)
    const client = resolve(reactRouterConfig.buildDirectory, 'client')
    await writeFile(
      resolve(client, 'robots.txt'),
      `User-agent: *\nAllow: /\n\nSitemap: ${joinURL(origin, 'sitemap.xml')}\n`,
    )
    const urls = routes
      .map(page => '<url><loc>' + joinURL(origin, page) + '</loc></url>')
      .join('\n')
    await writeFile(
      resolve(client, 'sitemap.xml'),
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '\n</urlset>',
    )
  },
} satisfies Config
