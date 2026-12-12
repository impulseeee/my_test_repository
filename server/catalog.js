import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import {
  parseZol,
  parseDeals,
  parseDetail,
  appleOffer,
  appleSources,
  dealSources,
  zolSources,
} from './sources.js';

const subscribers = new Set();
export function watch(client) {
  subscribers.add(client);
  return () => subscribers.delete(client);
}
function notify() {
  for (const client of subscribers) client.write('data: new-price\n\n');
}
const digest = (items) =>
  JSON.stringify(items?.map((r) => [r.id, r.offers.map((o) => [o.store, o.price, o.terms])]) || []);
const feeds = [...zolSources, ...dealSources, ...appleSources];
const minute = 60000;
const file = 'data/catalog.json';
mkdirSync('data', { recursive: true });
const cache = (() => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
})();
let lastUse = Date.now(),
  photoMap = new Map(),
  index = new Map(),
  nextWrite;
const active = new Map(),
  attempts = new Map(),
  checks = new Map();
const origin = 'https://detail.zol.com.cn';
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const times = new Map();
let chain = Promise.resolve();

function save() {
  clearTimeout(nextWrite);
  nextWrite = setTimeout(() => {
    try {
      writeFileSync(file + '.tmp', JSON.stringify(cache));
      renameSync(file + '.tmp', file);
    } catch (error) {
      console.error('Cache write failed', error.message);
    }
  }, 350);
}

export async function request(url, timeout = 14000) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    headers: { 'user-agent': 'BijiaMiao/1.0 (+comparison search; price reference)' },
  });
  if (!r.ok) {
    await r.body?.cancel();
    throw new Error('HTTP ' + r.status);
  }
  const bytes = Buffer.from(await r.arrayBuffer());
  if (bytes.length > 6_000_000) throw new Error('Response too large');
  return bytes;
}

// Bound concurrent detail requests and avoid repeated lookups of the same SKU.
async function detail(row) {
  const old = checks.get(row.id);
  if (old && Date.now() - old.at < 180000) return old.pending;
  const pending = chain.then(async () => {
    const path = new URL(row.sourceUrl).pathname;
    if (!/^\/[\w-]+\/index\d+\.shtml$/.test(path)) return;
    try {
      const offers = parseDetail(await request(origin + path, 9000), path);
      if (offers.length) {
        const changed = digest([row]) !== digest([{ ...row, offers }]);
        for (const entry of Object.values(cache)) {
          const match = entry.rows?.find((item) => item.id === row.id);
          if (match) {
            match.offers = offers;
            match.checked = Date.now();
            match.exact = true;
          }
        }
        save();
        if (changed) notify();
        return true;
      }
    } catch {
      /* Preserve dated listing when detail service is unavailable. */
    }
  });
  chain = pending.then(
    () => wait(500),
    () => wait(500),
  );
  checks.set(row.id, { pending, at: Date.now() });
  return pending;
}

async function loadFeed(feed) {
  if (active.has(feed.id)) return active.get(feed.id);
  attempts.set(feed.id, Date.now());
  const job = (async () => {
    try {
      const data = await request(feed.url);
      const checked = Date.now();
      if (!feed.cat) {
        const offer = appleOffer(data.toString('utf8'), feed);
        if (!offer) throw new Error('No verified official price');
        const changed = cache[feed.id]?.offer?.price !== offer.price;
        cache[feed.id] = { offer, checked };
        if (changed) notify();
      } else {
        const parser = feed.source === '购物党' ? parseDeals : parseZol;
        const rows = parser(data, feed, checked);
        if (!rows.length) throw new Error('No quotes');
        const old = cache[feed.id]?.rows || [];
        for (const row of rows) {
          const exact = old.find(
            (prev) => prev.id === row.id && prev.exact && checked - prev.checked < 10 * minute,
          );
          if (exact && !row.exact) Object.assign(row, exact);
        }
        cache[feed.id] = { rows, checked };
        if (digest(old) !== digest(rows)) notify();
      }
      console.log('Updated', feed.id, cache[feed.id].rows?.length || 1);
      save();
    } catch (e) {
      console.warn('Source unavailable', feed.id, e.message);
    } finally {
      active.delete(feed.id);
    }
  })();
  active.set(feed.id, job);
  return job;
}
function choose(list) {
  const now = Date.now();
  return list
    .filter(
      (f) =>
        !active.has(f.id) &&
        now - Math.max(attempts.get(f.id) || 0, cache[f.id]?.checked || 0) > 10 * minute,
    )
    .sort((a, b) => (cache[a.id]?.checked || 0) - (cache[b.id]?.checked || 0))[0];
}
function tick() {
  if (!subscribers.size && Date.now() - lastUse > 5 * minute) return;
  for (const [sources, interval] of [
    [zolSources, 3000],
    [dealSources, 33000],
    [appleSources, 5000],
  ]) {
    if (Date.now() - (times.get(sources) || 0) < interval) continue;
    const next = choose(sources);
    if (next && active.size < 4) {
      times.set(sources, Date.now());
      void loadFeed(next);
    }
  }
}
export function boot() {
  tick();
  setInterval(tick, 1100).unref();
  setInterval(() => {
    if (Date.now() - lastUse < 5 * minute) checkFeatured();
  }, 3 * minute).unref();
}
let lastFeatured = 0;
export function checkFeatured() {
  lastUse = Date.now();
  if (Date.now() - lastFeatured < 3 * minute) return;
  lastFeatured = Date.now();
  for (const row of index.values()) if (row.id[0] === 'z' && row.rank < 3) void detail(row);
}

export async function verify(id) {
  const row = index.get(id);
  if (!row || row.id[0] !== 'z' || !row.sourceUrl.startsWith(origin + '/')) return false;
  if (!checks.has(id) && [...checks.values()].filter((v) => Date.now() - v.at < minute).length > 14)
    return false;
  return await detail(row);
}
export function imageFor(id) {
  return photoMap.get(id);
}
export function current(id) {
  return index.get(id);
}
export function catalog() {
  lastUse = Date.now();
  const now = lastUse,
    map = new Map(),
    photos = new Map();
  for (const feed of feeds) {
    const section = cache[feed.id];
    if (!section?.rows || now - section.checked > 7 * 86400000) continue;
    for (const row of section.rows) {
      if (row.quoted && now - row.quoted > 86400000) continue;
      const previous = map.get(row.id);
      if (previous && (previous.exact || previous.checked >= row.checked)) continue;
      const copy = { ...row, offers: [...row.offers] };
      const extra = cache[row.id];
      if (extra?.offer && Math.abs(row.checked - extra.checked) < 30 * minute) {
        copy.offers.push({ ...extra.offer, checked: extra.checked });
      }
      copy.offers.sort((a, b) => a.price - b.price);
      if (!row.image.startsWith('/')) {
        photos.set(row.id, row.image);
        copy.image = '/api/photo/' + row.id + '?v=' + Math.floor(row.checked / 3600000);
      }
      map.set(row.id, copy);
    }
  }
  photoMap = photos;
  index = map;
  const groups = new Map();
  for (const row of map.values()) {
    const k = row.cat;
    const count = groups.get(k) || 0;
    groups.set(k, count + 1);
    if (row.rank == null) row.rank = 50 + count * 4 + (row.offers.length === 1 ? 2 : 0);
  }
  const rows = [...map.values()].sort((a, b) => a.rank - b.rank);
  return { rows, checked: Math.max(0, ...rows.map((i) => i.checked)), refreshing: !!active.size };
}
