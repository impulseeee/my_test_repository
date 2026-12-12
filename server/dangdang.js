import { load } from 'cheerio/slim';
import { fromGBK, toGBK } from './encoding.js';
import { classifyProduct } from './search-deals.js';

const compact = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
const strip = (s) => (s || '').replace(/\s+/g, ' ').trim();
const bookWords =
  /图书|漫画|书籍|教材|教学|手册|全套|科幻|小说|作品|绘本|名著|文集|字典|词典|出版社|丛书|全册|978\d{10}|杂志|童书|课本|诗集|教辅|散文|读物|三体|红楼梦|西游记|哈利波特|刘慈欣/;
const everyday =
  /家用|充电|水壶|杯|壳|膜|链|手套|灯|冰箱|面霜|化妆|笔记本|鼠标|键盘|手机|电视|电器|电池|电脑|平板|相机|烤箱|洗衣|耳机|床|沙发|桌|椅|牙膏|牙刷|毛巾|清洁|奶粉|猫|狗|宠物|自行车|玩具|乐高|积木|雨伞|帽子|音响|音箱|皮带|充电宝|零食|牛奶|球|手表|口红|指甲|洗发|包|衣|裙|鞋|袜|裤|螺丝|螺母|面包|冰淇淋|巧克力|iphone|ipad|huawei|小米|华为|三星|苹果|airpods|switch|macbook|rtx/i;
export function dangdangSearchUrl(keyword, page = 1) {
  const q = toGBK(keyword).replaceAll('%20', '+');
  return q ? 'https://search.dangdang.com/?key=' + q + (page === 1 ? '' : '&page_index=' + page) : null;
}
export function parseDangdang(html, query, page = 1, checked = Date.now()) {
  const $ = load(html),
    items = $('li[id][ddt-pit]'),
    rows = [],
    seen = new Set();
  const queryTokens = query.split(/\s+/).map(compact).filter(Boolean);
  const wantBooks =
    bookWords.test(query) || /[书册]|文学|教材|读本|童话|绘画|名作|作者|教程|小说/.test(query);
  const bookPage = $('.search_now_price').length > items.length / 2;
  const goodsOnly = !wantBooks && (everyday.test(query) || !bookPage);
  for (const el of items) {
    const card = $(el);
    const sku = card.attr('id').replace(/^p/, '');
    if (!/^\d{5,16}$/.test(sku) || seen.has(sku)) continue;
    const anchor = card.find('.name a').first();
    const title = strip(anchor.text() || anchor.attr('title'));
    const text = compact(title);
    if (!text || !queryTokens.length || !queryTokens.every((t) => text.includes(t))) continue;
    if (!anchor.attr('href')?.includes('product.dangdang.com/' + sku + '.html')) continue;
    const author = strip(card.find('.search_book_author').text());
    const shop = strip(card.find('.link a').first().text());
    const book =
      !!author ||
      !!card.find('.search_now_price').length ||
      bookWords.test(title) ||
      (/书店|图书/.test(shop) &&
        /正版|作者|书|故事|期刊|标准|精装|平装|教|学习|T\/|编著|文学|注音|这份猫粮|消失的猫粮|教程|教材|制备工艺|GB\/T/.test(
          title,
        ));
    if (
      goodsOnly &&
      (book ||
        /手册|维修|图解|教程|童话|赠猫粮|绘本|制备工艺|营养指南|攻略|配方|城市第.+集|文艺|文学|精装|工具书|全彩图|[0-9]版|抗静电柔顺洗衣液|出版社/.test(
          title,
        ))
    )
      continue;
    if (/自行车$/.test(query) && /自行车[灯筐铃]|脚撑|车锁|车座|车把|自行车配件/.test(title)) continue;
    const price = Number(
      strip(card.find('.price_n,.search_now_price').first().text()).match(
        /^[¥￥]\s*(\d{1,7}(?:\.\d{1,2})?)$/,
      )?.[1],
    );
    if (!(price > 0)) continue;
    const img = card.find('a.pic img').first();
    const image = (img.attr('data-original') || img.attr('src') || '').replace(
      /^(?:http:)?\/\//,
      'https://',
    );
    if (!/^https:\/\/[a-z0-9-]+\.(?:ddimg\.cn|dangdang\.com)\/[a-z0-9_.\/-]+$/i.test(image)) continue;
    const link = 'https://product.dangdang.com/' + sku + '.html';
    seen.add(sku);
    rows.push({
      id: 'dd' + sku,
      cat: book ? 8 : classifyProduct(title, query),
      name: title,
      title,
      type: book ? '图书' : query,
      spec: shop || author || '当当网',
      image,
      checked,
      offers: [{ store: '当当', price, link, shop: shop || '当当网' }],
      source: '当当网',
      sourceUrl: link,
    });
  }
  return {
    rows,
    hasMore: rows.length > 0 && page < 25 && !!$('.paging a[href*="page_index=' + (page + 1) + '"]').length,
  };
}
export async function searchDangdang(query, page = 1) {
  const url = dangdangSearchUrl(query, page);
  if (!url) return { rows: [], hasMore: false };
  const opts = { redirect: 'manual', signal: AbortSignal.timeout(7800) };
  let response = await fetch(url, opts);
  if (response.status >= 300 && response.status < 400 && response.headers.get('location')) {
    const next = new URL(response.headers.get('location'), url);
    await response.body?.cancel();
    if (next.searchParams.get('noresult') === '1') return { rows: [], hasMore: false };
    if (
      next.hostname !== 'search.dangdang.com' ||
      next.port ||
      next.pathname !== '/' ||
      next.username ||
      next.password
    )
      throw Error('当当搜索暂不可用 ' + response.status + ' ' + next.hostname);
    next.protocol = 'https:';
    if (next.href === url) throw Error('当当搜索重定向重复');
    response = await fetch(next.href, opts);
  }
  if (!response.ok || Number(response.headers.get('content-length')) > 3000000) {
    await response.body?.cancel();
    throw Error('当当暂不可用 ' + response.status);
  }
  const data = await response.arrayBuffer();
  if (data.byteLength > 3000000) throw Error('结果过长');
  const html = /charset=utf-?8/i.test(response.headers.get('content-type') || '')
    ? new TextDecoder().decode(data)
    : fromGBK(data);
  return parseDangdang(html, query, page);
}
