import fs from 'node:fs'
import { createHash } from 'node:crypto'
const dist = 'dist/'
const packages = [
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  'idb',
  'pdf-lib',
  '@pdf-lib/standard-fonts',
  '@pdf-lib/upng',
  'pako',
  'tslib',
]
const licenses = packages
  .map((name) => {
    const dir = 'node_modules/' + name
    const file = fs.readdirSync(dir).find((n) => n.startsWith('LICENSE'))
    return name + '\n' + fs.readFileSync(dir + '/' + file, 'utf8')
  })
  .join('\n\n')
fs.writeFileSync(dist + 'assets/LICENSES.txt', licenses)
const core = fs
  .readdirSync(dist, { recursive: true })
  .filter(
    (file) =>
      fs.statSync(dist + file).isFile() &&
      !file.startsWith('ocr/') &&
      !file.startsWith('downloads/') &&
      file !== 'sw.js',
  )
const hash = createHash('sha256')
for (const file of core.sort()) hash.update(fs.readFileSync(dist + file))
const cache = 'miaosao-' + hash.digest('hex').slice(0, 14)
fs.writeFileSync(
  dist + 'sw.js',
  `
const id=${JSON.stringify(cache)}
const files=${JSON.stringify(core)}
self.addEventListener('install',e=>e.waitUntil(caches.open(id).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('miaosao-')&&k!==id).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return
 const path=url.pathname.slice(new URL(self.registration.scope).pathname.length)||'index.html'
 if(!files.includes(path)&&!path.startsWith('ocr/'))return
 e.respondWith((async()=>{
  const cache=await caches.open(id)
  const cached=await cache.match(path)
  if(cached)return cached
  const fresh=await fetch(e.request)
  if(fresh.ok&&!fresh.redirected)await cache.put(path,fresh.clone())
  return fresh
 })())
})
`,
)
const jpgs = core.filter((f) => f.endsWith('.jpg'))
const embedded = Object.fromEntries(
  ['icon.svg', 'camera.webp', ...jpgs].map((f) => [
    f,
    'data:image/' +
      (f.endsWith('jpg') ? 'jpeg' : f.endsWith('svg') ? 'svg+xml' : 'webp') +
      ';base64,' +
      fs.readFileSync(dist + f).toString('base64'),
  ]),
)
let html = fs.readFileSync(dist + 'index.html', 'utf8')
const css = fs.readFileSync(dist + core.find((f) => f.endsWith('.css')), 'utf8')
const js = fs.readFileSync(dist + core.find((f) => f.endsWith('.js')), 'utf8')
html = html
  .replace(
    '</body>',
    () => '<template>' + licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</template></body>',
  )
  .replace(/<link[^>]+>/g, '')
  .replace(/<script[^>]+><\/script>/g, '')
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    '</body>',
    () =>
      '<script>window.bundledImages=' +
      JSON.stringify(embedded) +
      '</script><script type="module">' +
      js.replaceAll('</script', '<\\/script') +
      '</script></body>',
  )
fs.mkdirSync(dist + 'downloads', { recursive: true })
fs.writeFileSync(dist + 'downloads/MiaoScan.html', html)
