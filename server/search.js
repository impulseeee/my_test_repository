import { searchZol } from './zol-search.js';
import { searchSuning } from './suning.js';
import { searchDeals } from './search-deals.js';
import { searchDangdang, dangdangSearchUrl } from './dangdang.js';

const providers = { zol: searchZol, deals: searchDeals, dangdang: searchDangdang, suning: searchSuning };
const memory = new Map();
const ttl = 5 * 60000;

export function normalizeSearch(query) {
  return String(query ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/欧珀|欧泊(?=\s*enco)/gi, 'OPPO')
    .replace(/(enco)\s*(free|air|buds|x)\s*(\d+)/gi, '$1 $2$3')
    .replace(/(oppo)\s*(?=enco)/gi, '$1 ')
    .replace(
      /(enco\s*(?:free|air|buds|x)\s*\d+)\s*(?:代)?(?:无线蓝牙耳机|真无线耳机|蓝牙耳机|耳机)$/i,
      '$1',
    );
}

export async function searchPage(
  source,
  query,
  page = 1,
  { origin = '', dangdangDirectOnly = false } = {},
) {
  if (
    typeof query !== 'string' ||
    query.length > 128 ||
    !Object.hasOwn(providers, source) ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 25
  )
    return null;
  const q = normalizeSearch(query);
  if (!q || q.length > 90 || !/[\p{L}\p{N}]/u.test(q) || /[\u0000-\u001F]|:\/\/|@/.test(q)) return null;
  const directUrl = source === 'dangdang' ? dangdangSearchUrl(q) : undefined;
  if (source === 'dangdang' && dangdangDirectOnly)
    return { source, directUrl, rows: [], page, hasMore: false, checked: Date.now() };
  const key = '/api/search?' + new URLSearchParams({ source, q, page: String(page) });
  let hit = memory.get(key);
  if (hit && Date.now() - hit.checked < ttl) return hit;
  const cache = origin ? globalThis.caches?.default : null;
  if (cache) {
    try {
      const cached = await cache.match(origin + key);
      if (cached?.ok) {
        const data = await cached.json();
        if (Date.now() - data.checked < ttl) return data;
      }
    } catch {}
  }
  const result = await providers[source](q, page);
  const unique = new Map();
  for (const row of result.rows) {
    if (
      !row?.title ||
      !row.id ||
      row.title.length > 500 ||
      !row.image ||
      !row.sourceUrl?.startsWith('https://')
    )
      continue;
    if (!row.offers.length && !(source === 'suning' && row.link?.startsWith('https://product.suning.com/')))
      continue;
    if (
      row.offers.some(
        (o) => !Number.isFinite(o.price) || o.price <= 0 || (o.link && !o.link.startsWith('https://')),
      )
    )
      continue;
    if (
      /(?:enco|airpods|freebuds|耳机)/i.test(q) &&
      !/(套|耳帽|耳塞|保护|壳|硅胶|仓|配件|皮套|套装|充电盒)/.test(q) &&
      /保护[套壳]|耳机[套壳]|收纳包|耳塞套|替换耳帽|硅胶套|保护盒/.test(row.title)
    )
      continue;
    unique.set(row.id, { ...row, remote: true, offers: [...row.offers].sort((a, b) => a.price - b.price) });
  }
  const data = {
    source,
    directUrl,
    rows: [...unique.values()],
    page,
    hasMore: page < 25 && !!result.hasMore && unique.size > 0,
    checked: Date.now(),
  };
  if (memory.size >= 100) memory.delete(memory.keys().next().value);
  memory.set(key, data);
  if (cache)
    try {
      await cache.put(
        origin + key,
        Response.json(data, { headers: { 'Cache-Control': 'public,max-age=300' } }),
      );
    } catch {}
  return data;
}
