import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const tracksMetadataFile = path.resolve(rootDir, 'public/metadata/tracks.json')
const localAlbumsDir = path.resolve(rootDir, 'public/albums')
const TRACKS_METADATA_PATH = '/unjazz/metadata/tracks.json'
const LOCAL_ALBUM_URL_BASE = '/unjazz/albums'

// In local dev/preview, serve tracks.json with audio URLs pointing at local
// files in public/albums when they exist. The committed manifest points at
// GitHub Releases (via the CORS proxy) for deployment, which makes local
// playback/downloads unnecessarily slow.
// Vite's static file server decodes URLs with decodeURI semantics, which
// leaves reserved characters like %2C (comma) and %2B (plus) encoded and
// breaks lookups. encodeURI keeps those literal while still encoding spaces
// and unicode characters.
const encodeLocalPathSegment = (value) =>
  encodeURI(value).replace(/[/?#]/g, (char) => encodeURIComponent(char))

const resolveLocalAudioUrl = (track) => {
  if (!track?.album || !track?.filename) return null
  const filePath = path.resolve(localAlbumsDir, track.album, track.filename)
  if (!filePath.startsWith(`${localAlbumsDir}${path.sep}`)) return null
  try {
    if (!fs.statSync(filePath).isFile()) return null
  } catch {
    return null
  }
  const album = encodeLocalPathSegment(track.album)
  const filename = encodeLocalPathSegment(track.filename)
  return `${LOCAL_ALBUM_URL_BASE}/${album}/${filename}`
}

const serveLocalTracksMetadata = async (req, res, next) => {
  const pathname = (req.url || '').split('?')[0]
  if (req.method !== 'GET' || pathname !== TRACKS_METADATA_PATH) {
    return next()
  }

  try {
    const data = JSON.parse(await fs.promises.readFile(tracksMetadataFile, 'utf8'))
    for (const track of data.tracks || []) {
      const localUrl = resolveLocalAudioUrl(track)
      if (localUrl) track.url = localUrl
    }
    res.statusCode = 200
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end(JSON.stringify(data))
  } catch (error) {
    next(error)
  }
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'fix-base-url',
      configureServer(server) {
        const origWarn = server.config.logger.warn
        server.config.logger.warn = (msg, options) => {
          if (typeof msg === 'string' && msg.includes('configured with a public base URL')) return
          origWarn(msg, options)
        }
        server.middlewares.use((req, res, next) => {
          if (req.url === '/' || req.url === '/unjazz') {
            res.writeHead(302, { Location: '/unjazz/' })
            res.end()
            return
          }
          next()
        })
        server.middlewares.use(serveLocalTracksMetadata)
      },
      configurePreviewServer(server) {
        server.middlewares.use(serveLocalTracksMetadata)
      },
    }
  ],
  base: '/unjazz/',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false
  },
  server: {
    port: 3000,
    open: '/unjazz/',
    strictPort: false
  }
})
