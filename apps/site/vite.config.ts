import { reactRouter } from '@react-router/dev/vite'
import { defineConfig } from 'vite'

export default defineConfig(({ isPreview }) => ({
  appType: isPreview ? 'mpa' : undefined,
  plugins: [
    reactRouter(),
    {
      name: 'prerendered-directory-index',
      configurePreviewServer(server) {
        // Match static hosts that serve /route/index.html at /route.
        server.middlewares.use((req, _res, next) => {
          const url = new URL(req.url ?? '/', 'http://localhost')
          if (/^\/(playground|references)\/?$/.test(url.pathname)) {
            req.url = url.pathname.replace(/\/?$/, '/index.html') + url.search
          }
          next()
        })
      },
    },
  ],
}))
