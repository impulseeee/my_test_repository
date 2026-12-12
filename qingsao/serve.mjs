import { createServer } from 'node:http'
import { createReadStream, statSync, readFileSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('./dist/', import.meta.url))
const prefix = '/downloads/'
const releases = {
  android: prefix + 'MiaoScan.apk',
  offline: prefix + 'MiaoScan.html',
  source: prefix + 'MiaoScan-source.zip',
}
const mime = {
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.html': 'text/html; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain;charset=utf-8',
  '.apk': 'application/vnd.android.package-archive',
  '.zip': 'application/zip',
}
createServer((req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end()
  try {
    const path = new URL(req.url, 'http://localhost').pathname
    const file = path === '/' ? '/index.html' : path
    const target = resolve(root, '.' + file)
    if (!target.startsWith(root) || !statSync(target).isFile()) throw Error()
    const headers = {
      'Content-Type': mime[extname(target)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(self), microphone=()',
    }
    if (file === '/index.html') {
      const html = readFileSync(target, 'utf8').replace(
        '</head>',
        '<script>window.releases=' + JSON.stringify(releases) + '</script></head>',
      )
      res.writeHead(200, { ...headers, 'Content-Length': Buffer.byteLength(html) })
      return res.end(html)
    }
    if (file.startsWith('/downloads/'))
      headers['Content-Disposition'] = 'attachment; filename="' + file.split('/').pop() + '"'
    res.writeHead(200, { ...headers, 'Content-Length': statSync(target).size })
    if (req.method === 'HEAD') return res.end()
    createReadStream(target)
      .on('error', () => res.destroy())
      .pipe(res)
  } catch {
    res.writeHead(404).end('Not Found')
  }
}).listen(Number(process.env.PORT || 3000), '0.0.0.0')
