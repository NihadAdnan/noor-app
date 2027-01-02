import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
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

/** Writes dist/sw.js, with the list of files that the web version needs to open without internet (src/sw.js) */
function offline(): Plugin {
  let out = ''
  return {
    name: 'noor-offline',
    apply: 'build',
    configResolved: config => void (out = path.resolve(config.root, config.build.outDir)),
    closeBundle() {
      if (!existsSync(path.join(out, 'index.html'))) return
      const files = [
        'index.html', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png',
        // The recitation checker is large; it is kept once it was used
        ...readdirSync(path.join(out, 'assets')).filter(f => !f.endsWith('.wasm')).map(f => `assets/${f}`)
      ]
      const hash = (list: string[]) => {
        const all = createHash('sha256')
        for (const f of list) all.update(f).update(readFileSync(path.join(out, f)))
        return all.digest('hex').slice(0, 12)
      }
      const data = ['quran', 'search', 'mosques', 'hadith'].flatMap(dir =>
        readdirSync(path.join(out, dir), { recursive: true, encoding: 'utf8' })
          .filter(f => f.endsWith('.json'))
          .sort()
          .map(f => `${dir}/${f.replaceAll('\\', '/')}`)
      )
      const source = readFileSync(path.resolve(import.meta.dirname, 'src/sw.js'), 'utf8')
      writeFileSync(path.join(out, 'sw.js'), source.replace('__VERSION__', hash(files)).replace('__DATA__', hash(data)).replace('__FILES__', JSON.stringify(files)))
    }
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), library(), offline()],
})
