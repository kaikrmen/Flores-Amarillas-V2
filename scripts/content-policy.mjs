// Next.js writes a few small scripts inside the HTML. This step runs after the
// build and adds a strict content policy to every page: only those exact
// scripts (known by their hash) and the files of this site may run.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'

const folder = new URL('../out/', import.meta.url)
for (const name of readdirSync(folder, { recursive: true }).filter((f) => f.endsWith('.html'))) {
  const file = new URL(name.replaceAll('\\', '/'), folder)
  const html = readFileSync(file, 'utf8')
  const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1])
  const hashes = [...new Set(inline)].map((code) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`)
  const policy = [
    "default-src 'none'",
    `script-src 'self' ${hashes.join(' ')}`,
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
  writeFileSync(file, html.replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="${policy}"/>`))
  console.log(`content policy: ${name} (${hashes.length} inline scripts)`)
}
