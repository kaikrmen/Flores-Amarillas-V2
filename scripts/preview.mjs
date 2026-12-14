// A tiny server to look at the finished site: npm run build && npm run preview
import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('../out', import.meta.url)))
const port = Number(process.env.PORT ?? 3000)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
  '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json',
}
const isFile = (path) => existsSync(path) && statSync(path).isFile()

createServer((request, response) => {
  const path = join(root, decodeURIComponent(new URL(request.url, 'http://x').pathname))
  const file = [path, `${path}.html`, join(path, 'index.html')].find((f) => f.startsWith(root + sep) && isFile(f))
  response.writeHead(file ? 200 : 404, { 'content-type': types[extname(file ?? '404.html')] ?? 'application/octet-stream' })
  createReadStream(file ?? join(root, '404.html')).pipe(response)
}).listen(port, () => console.log(`http://localhost:${port} (process ${process.pid})`))
