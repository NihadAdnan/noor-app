import react from '@vitejs/plugin-react'
import { createReadStream, existsSync } from 'node:fs'
import path from 'node:path'
import { defineConfig, type Connect, type Plugin } from 'vite'

/**
 * On this computer the library folder (hadiths and tafsir) stands in for the file server.
 * A build for phones needs VITE_LIBRARY_URL, the address of the file server.
 */
function library(): Plugin {
  const folder = path.resolve(import.meta.dirname, '../library')
  const serve: Connect.NextHandleFunction = (req, res, next) => {
    const file = path.join(folder, decodeURIComponent((req.url ?? '').split('?')[0]))
    if (!file.startsWith(folder + path.sep) || !file.endsWith('.json')) return next()
    if (!existsSync(file)) {
      res.statusCode = 404
      return res.end()
    }
    res.setHeader('Content-Type', 'application/json')
    createReadStream(file).pipe(res)
  }
  return {
    name: 'noor-library',
    configureServer: server => void server.middlewares.use('/library', serve),
    configurePreviewServer: server => void server.middlewares.use('/library', serve),
    configResolved: config => {
      if (config.command === 'build' && !config.env.VITE_LIBRARY_URL) {
        config.logger.warn('VITE_LIBRARY_URL is not set: hadiths and tafsir will only open on this computer, not on a phone.')
      }
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), library()],
})
