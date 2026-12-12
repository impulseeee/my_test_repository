import { searchPage } from './search.js';
import express from 'express';
import sharp from 'sharp';
import { gzipSync } from 'node:zlib';
import { boot, watch, catalog, current, imageFor, verify, checkFeatured } from './catalog.js';
import { validPhoto } from './sources.js';
const app = express();
const port = Number(process.env.PORT || 3000);
const development = process.argv.includes('--dev');
app.disable('x-powered-by');
app.get('/api/updates', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 10000\n\n');
  const unsubscribe = watch(res);
  const heartbeat = setInterval(() => res.write(': keepalive\n\n'), 20000);
  res.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
});
app.get('/api/search', async (req, res) => {
  const { q, source, page = '1' } = req.query;
  try {
    const result = await searchPage(source, q, Number(page));
    if (!result) return res.status(400).json({ error: '请输入商品名称或型号' });
    res.set('Cache-Control', 'private,max-age=120').json(result);
  } catch {
    res.status(503).json({ error: '该来源暂时无法查询' });
  }
});
app.get('/api/products', (req, res) => {
  const data = catalog();
  if (req.query.refresh === '1') checkFeatured();
  res.set('Cache-Control', 'no-cache').type('application/json');
  res.vary('Accept-Encoding');
  if (req.acceptsEncodings('gzip'))
    res.set('Content-Encoding', 'gzip').send(gzipSync(JSON.stringify(data)));
  else res.json(data);
});
app.get('/api/products/:id', async (req, res) => {
  const { id } = req.params;
  if (!current(id)) return res.sendStatus(404);
  const verified = await verify(id);
  catalog();
  res.set('Cache-Control', 'no-store').json({ product: current(id), verified: !!verified });
});
const photos = new Map();
async function thumbnail(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(12000), redirect: 'error' });
  if (!r.ok || !r.headers.get('content-type')?.startsWith('image/')) {
    await r.body?.cancel();
    throw new Error('Bad image');
  }
  const blocks = [];
  let total = 0;
  for await (const block of r.body) {
    total += block.length;
    if (total > 7000000) throw new Error('Oversized image');
    blocks.push(block);
  }
  return sharp(Buffer.concat(blocks), { limitInputPixels: 30e6 })
    .resize(520, 420, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 88 })
    .toBuffer();
}
app.get('/api/photo/:id', async (req, res) => {
  const url = imageFor(req.params.id);
  if (!validPhoto(url)) return res.sendStatus(404);
  try {
    if (!photos.has(url)) {
      if (photos.size >= 350) photos.delete(photos.keys().next().value);
      photos.set(url, thumbnail(url));
    }
    const bytes = await photos.get(url);
    res.set('Cache-Control', 'public,max-age=10800').type('image/webp').send(bytes);
  } catch {
    photos.delete(url);
    res.sendStatus(502);
  }
});
if (development) {
  const vite = await import('vite');
  const server = await vite.createServer({
    server: { middlewareMode: true, hmr: false },
    appType: 'spa',
  });
  app.use(server.middlewares);
} else {
  app.use(express.static('dist'));
}
catalog();
boot();
checkFeatured();
app.listen(port, '0.0.0.0', () => console.log('比价喵 listening on ' + port));
