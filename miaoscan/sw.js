
const id="miaosao-1d7732b14304db"
const files=["assets/LICENSES.txt","assets/index-DiWC5-FQ.js","assets/index-Svnf70vq.css","camera.webp","examples/coffee.jpg","examples/contract.jpg","examples/mountain.jpg","examples/notes.jpg","icon-192.png","icon-512.png","icon.svg","index.html","manifest.webmanifest"]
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
