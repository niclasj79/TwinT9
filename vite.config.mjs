import {defineConfig} from 'vite'

// Vite's SPA fallback normally serves the keyboard for /lab/. Serve
// the standalone HTML unchanged, including any trial or layout query.
function labRoute(server) {
  const root = server.config.base + 'lab/'
  server.middlewares.use((req, res, next) => {
    const path = req.url?.split('?')[0]
    if (path === root) req.url = root + 'index.html' + req.url.slice(root.length)
    next()
  })
}

export default defineConfig({
  plugins: [{
    name: 'twint9-lab',
    configureServer: labRoute,
    configurePreviewServer: labRoute,
    // Preserve bookmarks to the pinch build with the same base and assets.
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const home = bundle['index.html']
        if (home?.type === 'asset') {
          this.emitFile({type:'asset', fileName:'pinch/index.html', source:home.source})
        }
      }
    }
  }]
})
