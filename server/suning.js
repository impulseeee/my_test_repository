import { load } from 'cheerio/slim';

const store = '苏宁易购';
const clean = (s) =>
  String(s || '')
    .replace(/\s+/g, ' ')
    .trim();
const key = (s) =>
  clean(s)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
const categories = [
  [1, /手机|耳机|摄像机|相机|充电器|充电宝|手环|音箱|镜头|平板|游戏机|iphone|airpods/i],
  [2, /电脑|笔记本|打印机|鼠标|键盘|路由器|显示器|显卡|主板|硬盘|显存|macbook/i],
  [3, /电视|冰箱|空调|洗衣机|烘干机|净水|吹风机|电饭|电器|微波炉|电磁炉|热水器|吸尘器|电风扇|扫地机/],
  [4, /洗面奶|面霜|口红|防晒|彩妆|化妆|眼霜|精华液|护肤|面膜|唇膏|香水/],
  [5, /运动|跑鞋|篮球|足球|羽毛球|球拍|健身|登山|户外|骑行|露营|帐篷/],
  [6, /羽绒服|上衣|内衣|衬衫|裤子|套装服|女装|男装|书包|手提包|背包|皮鞋|凉鞋|女鞋|男鞋|短裙|长裙/],
  [7, /牛奶|饮料|奶粉|零食|牛肉|面包|饼干|咖啡|坚果|巧克力|白酒|啤酒|大米|食用油|酱油|饮用水|茶叶|果汁/],
];
function category(s) {
  return categories.find(([, pattern]) => pattern.test(s))?.[0];
}
function sourceUrl(query, page) {
  return (
    'https://search.suning.com/' +
    encodeURIComponent(query) +
    '/' +
    (page > 1 ? '&iy=0&isNoResult=0&cp=' + (page - 1) : '')
  );
}
export function parseSuning(html, query, page = 1, checked = Date.now()) {
  const $ = load(html),
    rows = [],
    seen = new Set();
  const terms = clean(query).split(' ').map(key).filter(Boolean);
  const type = clean(query),
    cat = category(type),
    source = sourceUrl(query, page);
  const pages = Number(html.match(/"pageNumbers"\s*:\s*"(\d+)"/)?.[1] || 1);
  for (const el of $('li.item-wrap[id]')) {
    const card = $(el),
      imageLink = card.find('.img-block a.sellPoint').first();
    const m = (imageLink.attr('href') || '').match(
      /^(?:https?:)?\/\/product\.suning\.com\/(\d{10})\/(\d{5,20})\.html(?:[?#].*)?$/,
    );
    if (!m || card.attr('id') !== m[1] + '-' + m[2]) continue;
    const id = 'sn' + m[1] + '-' + m[2];
    if (seen.has(id)) continue;
    const img = imageLink.find('img').first();
    const title = clean(
      img.attr('alt') || card.find('.title-selling-point a').first().contents().first().text(),
    );
    const image = (img.attr('src') || '').replace(/^(?:http:)?\/\//, 'https://');
    if (!title || !/^https:\/\/imgservice\d*\.suning\.cn\/[\w/.+-]+$/.test(image)) continue;
    const normalized = key(title);
    if (!terms.length || !terms.every((t) => normalized.includes(t))) continue;
    const link = 'https://product.suning.com/' + m[1] + '/' + m[2] + '.html';
    const spec = clean(card.find('.store-stock a').first().text()) || store;
    // Regional pricing normally arrives outside the HTML. Never use hidden prices or ranges.
    const text = clean(card.find('.price-box .def-price').first().text());
    const price = Number(text.match(/^[¥￥]\s*(\d{1,8}(?:\.\d{1,2})?)$/)?.[1]);
    const offers = price > 0 ? [{ store, price, link, shop: spec }] : [];
    seen.add(id);
    rows.push({
      id,
      cat: cat || category(title) || 8,
      type,
      name: title,
      title,
      spec,
      image,
      checked,
      offers,
      store,
      link,
      source: store,
      sourceUrl: source,
    });
  }
  return { rows, hasMore: rows.length > 0 && page < Math.min(50, pages) };
}
export async function searchSuning(query, page = 1) {
  const q = clean(query);
  if (!key(q) || q.length > 100 || !Number.isInteger(page) || page < 1 || page > 50)
    return { rows: [], hasMore: false };
  const res = await fetch(sourceUrl(q, page), { redirect: 'manual', signal: AbortSignal.timeout(7600) });
  if (!res.ok || Number(res.headers.get('content-length')) > 2500000) {
    await res.body?.cancel();
    throw Error('苏宁易购搜索暂不可用');
  }
  const html = await res.text();
  if (html.length > 2500000) throw Error('苏宁易购响应过大');
  return parseSuning(html, q, page);
}
