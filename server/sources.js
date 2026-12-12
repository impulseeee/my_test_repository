import { load } from 'cheerio';
import iconv from 'iconv-lite';

export const zolSources = [
  ['apple', 1, 'cell_phone/apple/', '智能手机'],
  ['sony', 1, 'microphone/sony/', '耳机'],
  ...['oppo', 'huawei', 'xiaomi', 'edifier', 'bose', 'jbl', 'sennheiser', 'vivo'].map((brand) => [
    'audio-' + brand,
    1,
    'microphone/' + brand + '/',
    '耳机',
  ]),
  ['dyson', 3, 'electric_hair_dryer/dyson/', '电吹风'],
  ['mac', 2, 'notebook/apple/', '笔记本电脑'],
  ['switch', 1, 'zsyxj/nintendo/', '掌上游戏机'],
  ['air', 3, 'purifier/xiaomi/', '空气净化器'],
  ['ear', 1, 'microphone/apple/', '蓝牙耳机'],
  ['camera', 1, 'digital_camera_index/subcate15_752_list_1.html', '数码相机'],
  ['logi', 2, 'mice/logitech/', '鼠标'],
  ['huawei', 1, 'cell_phone/huawei/', '智能手机'],
  ['mi', 1, 'cell_phone/xiaomi/', '智能手机'],
  ['laptops', 2, 'notebook/', '笔记本电脑'],
  ...[2127867, 2140615, 2144274, 2163542, 2163560, 2155661].map((id) => [
    'tv' + id,
    3,
    'digital_tv/index' + id + '.shtml',
    '电视机',
  ]),
  ['x100vi', 1, 'digital_camera/index1441093.shtml', '数码相机'],
  ['tablets', 2, 'tablepc/', '平板电脑'],
  ['fridge', 3, 'icebox/', '电冰箱'],
  ['ac', 3, 'air-condition/', '空调'],
  ['watch', 5, 'gpswatch/', '智能手表'],
  ['camera2', 1, 'digital_camera/', '数码相机'],
  ['clean', 3, 'sweeping_robot/', '扫地机器人'],
  ['phones', 1, 'cell_phone/', '智能手机'],
  ['monitors', 2, 'lcd/', '显示器'],
  ['keyboards', 2, 'keyboard/', '键盘'],
  ['wash', 3, 'washer/', '洗衣机'],
  ['power', 1, 'pocketpower/', '充电宝'],
  ['rice', 3, 'rice_cooker/', '电饭煲'],
  ['fan', 3, 'electric_fan/', '电风扇'],
  ['toothbrush', 8, 'electrical_toothbrush/', '电动牙刷'],
  ['router', 2, 'router/', '路由器'],
  ['coffee', 3, 'coffee-machine/', '咖啡机'],
  ['band', 5, 'intelligentbracelet/', '智能手环'],
  ['shaving', 8, 'shaving_razor/', '剃须刀'],
  ['drink', 3, 'water-purification-unit/', '净水器'],
  ['oven', 3, 'microwave_oven/', '微波炉'],
  ['android', 1, 'cell_phone/samsung/', '智能手机'],
  ['matepad', 2, 'tablepc/apple/', '平板电脑'],
].map(([id, cat, path, type]) => ({
  id,
  cat,
  type,
  url: 'https://detail.zol.com.cn/' + path,
  source: '中关村在线',
}));

export const dealSources = [
  [5, '22000000'],
  [4, '16000000'],
  [7, '1C000000'],
  [6, '1F000000'],
  [8, '12000000'],
  [6, '20000000'],
  [7, '1B000000'],
  [6, '10000000'],
  [6, '25000000'],
  [8, '11000000'],
  [8, 'pdd'],
].map(([cat, id]) => ({ cat, id, url: 'https://www.gwdang.com/v2/home/' + id, source: '购物党' }));

const featured = {
  z2139584: ['Apple iPhone 17 Pro', '256GB · 5G 手机', 'phone'],
  z1408101: ['索尼 WH-1000XM5', '头戴式无线降噪耳机', 'headphones'],
  z1466477: ['戴森 Supersonic HD15', '高速吹风机 · HD15', 'dryer'],
  'g100247125139-3': ['耐克 Pegasus 42', '男子跑步鞋 · 白色 43 码', 'shoes'],
  'g6921188318719755208-129': ['SK-II 神仙水', '护肤精华露 · 230ml 礼盒', 'skii'],
  z2122626: ['Apple MacBook Air 13', 'M4 · 16GB + 256GB', 'laptop'],
  z1795853: ['任天堂 Switch 2', '掌上游戏机 · 港版', 'switch'],
  z1287837: ['小米空气净化器 3', '米家 · 智能空气净化器', 'purifier'],
  z1794828: ['Apple AirPods Pro 3', '入耳式主动降噪耳机', 'airpods'],
  z1441093: ['富士 X100VI', '复古便携数码相机', 'camera'],
  z1407600: ['罗技 MX Master 3S', '无线办公鼠标', 'mx'],
};
const zbase = 'https://detail.zol.com.cn';
const imageHosts =
  /^(?:[0-9a-z-]+\.)*(?:zol-img\.com\.cn|360buyimg\.com|alicdn\.com|appsimg\.com|pddpic\.com)$/;
export function validPhoto(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      imageHosts.test(url.hostname)
    );
  } catch {
    return false;
  }
}
function decorate(row) {
  const brand = featured[row.id];
  if (brand) {
    [row.name, row.spec] = brand;
    row.image = '/products/' + brand[2] + '.webp';
    row.rank = Object.keys(featured).indexOf(row.id);
  }
  return row;
}
const clean = (x) => (x || '').trim().replace(/\s+/g, ' ');
function parsePrice(text) {
  const m = clean(text).match(/^[¥￥]\s*([\d,]+(?:\.\d{1,2})?)$/);
  return m ? Number(m[1].replaceAll(',', '')) : 0;
}
function jdLink(href) {
  const item = href?.match(/[?&]e=jd_(\d{6,})(?:&|$)/)?.[1];
  return item ? 'https://item.jd.com/' + item + '.html' : null;
}
function priceRows($, links) {
  const offers = new Map();
  for (const node of links) {
    const a = $(node),
      href = a.attr('href') || '';
    let store = /^https?:\/\/(?:union-click|item)\.jd\.com\//.test(href)
      ? '京东'
      : /^https?:\/\/(?:s\.click\.taobao|detail\.tmall)\.com\//.test(href)
        ? '天猫'
        : null;
    if (store === '天猫' && a.text().includes('淘宝')) store = '淘宝';
    const price = parsePrice(a.find('.m-price,em,.red').first().text() || a.text());
    if (store === '天猫' && offers.has('淘宝') && offers.get('淘宝').price === price) continue;
    if (!store || !price || offers.has(store)) continue;
    offers.set(store, { store, price, link: store === '京东' ? jdLink(href) : null });
  }
  return [...offers.values()];
}
export function parseZol(input, feed, checked) {
  const $ = load(typeof input === 'string' ? input : iconv.decode(input, 'gb18030'));
  const single = feed.url.match(/index(\d+)\.shtml$/);
  if (single) {
    const title = clean($('.product-model__name').first().text());
    const picture = $('img[alt]')
      .toArray()
      .find((img) => img.attribs.alt === title && validPhoto(img.attribs.src));
    const offers = parseDetail(input, new URL(feed.url).pathname);
    if (!title || !offers.length || !picture) return [];
    return [
      decorate({
        id: 'z' + single[1],
        cat: feed.cat,
        name: title,
        title,
        spec: feed.type,
        type: feed.type,
        image: picture.attribs.src,
        checked,
        offers,
        source: feed.source,
        sourceUrl: feed.url,
        exact: true,
      }),
    ];
  }
  const list = [];
  for (const node of $('[data-follow-id]')) {
    const card = $(node);
    const id = card.attr('data-follow-id').match(/^p(\d+)$/)?.[1];
    const pic = card.find('a.pic, .pic-box > a').first(),
      photo = pic.find('img');
    const src = pic.attr('href');
    if (!id || !src?.endsWith('/index' + id + '.shtml') || !/^\/[\w-]+\//.test(src)) continue;
    const title = clean(photo.attr('alt'));
    const image = (
      card.find('.pic-box').attr('data-rel') ||
      photo.attr('.src') ||
      photo.attr('src') ||
      ''
    ).replace(/^http:/, 'https:');
    const offers = priceRows($, card.find('.item-b2cprice a'));
    if (!offers.length || !title || !validPhoto(image)) continue;
    const parts = title.match(/^(.+?)[（(]([^（）()]+)[）)]$/);
    const name = (parts?.[1] || title).replace(/([\u4e00-\u9fff])([A-Za-z])/g, '$1 $2');
    list.push(
      decorate({
        id: 'z' + id,
        cat: feed.cat,
        name,
        title,
        spec: parts?.[2] || feed.type,
        type: feed.type,
        image,
        offers,
        checked,
        source: feed.source,
        sourceUrl: zbase + src,
      }),
    );
  }
  return list;
}
export function parseDetail(input, path) {
  const $ = load(typeof input === 'string' ? input : iconv.decode(input, 'gb18030'));
  if (!$('.product-model__name').length) return [];
  const rows = $('.product-price-box .m-price, .price-b2c .m-price').closest('a').toArray();
  for (const box of $('.pk-main-pro.pkA')) {
    if ($(box).find('.pk-main__name a').attr('href') === path) rows.push(...$(box).find('.pk-b2c-list a'));
  }
  return priceRows($, rows);
}
function dealLink(store, id) {
  const key = id.split('-')[0];
  if (!/^\d+$/.test(key)) return null;
  const urls = {
    京东: 'https://item.jd.com/' + key + '.html',
    天猫: 'https://detail.tmall.com/item.htm?id=' + key,
    淘宝: 'https://item.taobao.com/item.htm?id=' + key,
    唯品会: 'https://www.vip.com/detail-0000000000-' + key + '.html',
    拼多多: 'https://mobile.yangkeduo.com/goods.html?goods_id=' + key,
  };
  return urls[store] || null;
}
function getTerms(info, steps) {
  const quantity = steps.match(/当前商品(\d+)件/)?.[1] || info.match(/需买(\d+)件/)?.[1];
  const notes = [];
  if (Number(quantity) > 1) notes.push('需买' + quantity + '件');
  if (/用券|元券|减\d+元;https/.test(info + steps)) notes.push('需领券');
  if (/政府补贴|国补/.test(steps)) notes.push('需符合补贴条件');
  if (/首单|新客/.test(steps)) notes.push('限新客');
  if (/超V|会员|PLUS/i.test(steps)) notes.push('含会员优惠');
  if (/返.*积分/.test(info)) notes.push('积分折算价');
  if (!notes.length && steps.includes('领券：')) notes.push('活动价');
  return notes;
}
const mixedCategories = [
  [1, /充电器|充电宝|数码|手机|耳机|相机/],
  [2, /键盘|鼠标|电脑|打印纸/],
  [3, /缝纫机|空气净化|家电|电风扇|空调/],
  [4, /面霜|精华|眼霜|水乳|护肤|唇膏|防晒/],
  [5, /运动|户外|健身|跑鞋/],
  [6, /羽绒|童装|夹克|连衣裙|鞋|袜|内衣|短裤/],
  [7, /生抽|酱油|杯面|速食|鲜鸡蛋|椰子油|杂粮|玉米油|零食|咖啡|牛奶|食用油|饮料/],
  [8, /卷纸|厕纸|洗衣|吸顶灯|纸巾|水杯|牙刷|被子|床上用品/],
];
export function parseDeals(input, feed, checked) {
  const cards = Array.isArray(input);
  const html = cards ? '' : input.toString('utf8');
  const $ = cards ? null : load(html);
  const result = [];
  for (const el of cards ? input : $('a.common-product-li-home')) {
    try {
      let v = el;
      if (!cards) {
        const url = new URL($(el).attr('href'), feed.url);
        if (url.origin !== 'https://www.gwdang.com') continue;
        const data = url.searchParams.get('data');
        if (!data || data.length > 30000) continue;
        v = JSON.parse(decodeURIComponent(atob(data.replaceAll(' ', '+'))));
      }
      const {
        title,
        price,
        dp_id: sku,
        site_name: store,
        price_info: info = '',
        buy_steps: steps = '',
      } = v;
      const image = v.img_url.replace(/^http:/, 'https:');
      const quoted = Date.parse(v.update_time.replace(' ', 'T') + '+08:00');
      if (
        !Number.isFinite(quoted) ||
        quoted > checked + 300000 ||
        checked - quoted > 86400000 ||
        !(Number(price) > 0) ||
        !validPhoto(image) ||
        !title
      )
        continue;
      const link = dealLink(store, sku);
      if (!link) continue;
      const type = clean(cards ? v.keyword : $(el).find('.keyword').text());
      const terms = getTerms(info, steps);
      const detail = steps
        .replace(/;[^\]]*\]/g, '】')
        .replaceAll('[', '【')
        .replace(/^购买：.*$/gm, '')
        .replace(/\n+/g, ' ')
        .trim();
      const idx = html.indexOf('dp_id:"' + sku + '"');
      const short = idx < 0 ? '' : html.slice(idx, idx + 650).match(/show_title:"([^"]+)"/)?.[1];
      const name = (cards ? v.show_title : short)?.replaceAll('\\u002F', '/') || title;
      const cat =
        feed.id === 'pdd' ? mixedCategories.find(([, re]) => re.test(type + title))?.[0] : feed.cat;
      if (!cat) continue;
      result.push(
        decorate({
          id: 'g' + sku,
          cat,
          name,
          title,
          spec: clean(v.shop_name) || type || store + '好价',
          type,
          image,
          offers: [{ store, price: Number(price), link, terms, detail, shop: clean(v.shop_name) }],
          quoted,
          checked,
          source: feed.source,
          sourceUrl: feed.url,
        }),
      );
    } catch {
      /* Ignore malformed cards independently of other merchants. */
    }
  }
  return result;
}
export function appleOffer(html, entry) {
  const raw =
    entry.id === 'z2139583'
      ? html.match(/"price":\{"fullPrice":([\d.]+)\},"category":"iphone","name":"iPhone 17 256GB /)?.[1]
      : html.match(
          /"currentPrice":\{"amount":"RMB [\d,]+","raw_amount":"([\d.]+)"\}.{0,260}?"basePartNumber":"MFHP4"/,
        )?.[1];
  if (Number(raw) > 0) return { store: 'Apple 官网', price: Number(raw), link: entry.url };
}
export const appleSources = [
  { id: 'z2139583', url: 'https://www.apple.com.cn/shop/buy-iphone/iphone-17' },
  { id: 'z1794828', url: 'https://www.apple.com.cn/shop/buy-airpods/airpods-pro-3' },
];
