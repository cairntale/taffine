import { reactRouter } from '@react-router/dev/vite'
import { defineConfig } from 'vite'
import { joinURL, parsePath, stringifyParsedURL, withoutTrailingSlash } from 'ufo'

export default defineConfig(({ isPreview }) => ({
  appType: isPreview ? 'mpa' : undefined,
  plugins: [
    reactRouter(),
    {
      name: 'prerendered-directory-index',
      configurePreviewServer(server) {
        // Match static hosts that serve /route/index.html at /route.
        server.middlewares.use((req, _res, next) => {
          const { pathname, search } = parsePath(req.url ?? '/')
          const route = withoutTrailingSlash(pathname)
          if (route === '/playground' || route === '/references') {
            req.url = stringifyParsedURL({ pathname: joinURL(route, 'index.html'), search })
          }
          next()
        })
      },
    },
  ],
}))
