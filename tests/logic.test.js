import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advice, selectRows, difference, spread, emptyFilters, merchant, matches } from '../src/logic.js';
import { parseZol, parseDetail, parseDeals, validPhoto, appleOffer } from '../server/sources.js';
const row = {
  id: 'one',
  cat: 1,
  name: '苹果 iPhone 17 Pro',
  title: '苹果iPhone 17 Pro（256GB）',
  spec: '256GB',
  type: '智能手机',
  rank: 0,
  offers: [
    { store: '京东', price: 109.19 },
    { store: '天猫', price: 129.99 },
  ],
};
const single = {
  ...row,
  id: 'two',
  rank: 1,
  cat: 2,
  name: 'Apple MacBook Air',
  title: '苹果笔记本',
  type: '笔记本电脑',
  offers: [{ store: '天猫', price: 84 }],
};
const feed = {
  source: '中关村在线',
  cat: 1,
  type: '智能手机',
  url: 'https://detail.zol.com.cn/cell_phone/apple/',
};
test('同一型号的价差按分取整，避免浮点尾数', () => {
  assert.equal(difference(129.99, 109.19), 20.8);
  assert.equal(Math.round(spread(row)), 16);
  assert.ok(advice(row).includes('20.8'));
  assert.match(advice(single), /无法判断/);
  assert.match(
    advice({
      ...row,
      offers: [
        { store: 'a', price: 99 },
        { store: 'b', price: 99 },
      ],
    }),
    /并列最低/,
  );
});
test('搜索识别中英文、品牌和型号，不把不同品类当成同义词', () => {
  for (const query of ['iphone17 pro', '苹果17', '苹果手机', 'iPhone 17', 'IPHONE 17 PRO']) {
    assert.deepEqual(selectRows([single, row], { query }), [row]);
  }
  assert.equal(matches({ ...row, name: '索尼 WH-1000XM5', type: '耳机' }, '索尼耳机'), true);
  assert.equal(
    matches({ ...row, name: '任天堂 Switch Lite', title: '任天堂 Switch Lite 2022' }, 'Switch 2'),
    false,
  );
});
test('筛选针对最低价，单平台不参加价差排名，收藏保留时间顺序', () => {
  const all = [row, single];
  assert.deepEqual(
    selectRows(all, { filters: { ...emptyFilters, min: '85', max: '110', multi: true } }),
    [row],
  );
  assert.deepEqual(selectRows(all, { sort: 'priceUp' }), [single, row]);
  assert.deepEqual(selectRows(all, { scope: 'ranking', sort: 'gapDown' }), [row]);
  assert.deepEqual(selectRows(all, { scope: 'favorites', ids: ['two', 'one'] }), [single, row]);
  assert.deepEqual(selectRows(all, { filters: { ...emptyFilters, platforms: ['天猫'] } }), [single]);
  assert.deepEqual(selectRows(all, { cat: 2 }), [single]);
  assert.ok(merchant('京东', 'a&b').includes('a%26b'));
});
test('只采集绑定到当前型号的电商报价，排除整系列和模糊范围', () => {
  const el = (href, price) =>
    '<li data-follow-id="p33"><a class="pic" href="' +
    href +
    '"><img alt="产品1" src="https://2a.zol-img.com.cn/test.jpg"></a><div class="item-b2cprice"><a href="https://union-click.jd.com/jdc?e=jd_99887766">' +
    price +
    '</a></div></li>';
  const doc =
    '<ul>' +
    el('/phone/index33.shtml', '¥29.99') +
    el('/series/12/333.html', '¥12') +
    el('/phone/index33.shtml', '¥1.5万') +
    el('/phone/index44.shtml', '¥6') +
    '</ul>';
  const result = parseZol(doc, feed, Date.now());
  assert.equal(result.length, 1);
  assert.deepEqual(result[0].offers, [
    { price: 29.99, link: 'https://item.jd.com/99887766.html', store: '京东' },
  ]);
});
test('详情不混入竞品和预售占位符', () => {
  const offer = (path, price) =>
    '<div class="pk-main-pro pkA"><div class="pk-main__name"><a href="' +
    path +
    '">手机</a></div><div class="pk-b2c-list"><a href="https://s.click.taobao.com/t?e=1"><em>' +
    price +
    '</em></a></div></div>';
  const sample =
    '<h1 class="product-model__name">手机</h1>' +
    offer('/index2', '¥1') +
    offer('/index1', '预约抢购') +
    offer('/index1', '¥89.50');
  assert.deepEqual(parseDetail(sample, '/index1'), [{ store: '天猫', price: 89.5, link: null }]);
});
test('促销报价标记多件和用券，过期24小时的优惠剔除', () => {
  const data = {
    dp_id: '123456-3',
    site_name: '京东',
    title: '大米 5kg',
    image: '',
    img_url: 'https://img14.360buyimg.com/test.jpg',
    price: 16.5,
    price_info: '16.5元（需用券）',
    buy_steps: '购买：[当前商品3件;https://item.jd.com/123456.html]',
    update_time: '2026-12-12 09:00:00',
  };
  const card =
    '<a class="common-product-li-home" href="/item?data=' +
    encodeURIComponent(Buffer.from(encodeURIComponent(JSON.stringify(data))).toString('base64')) +
    '"></a>';
  const def = { source: '购物党', url: 'https://www.gwdang.com/', cat: 7 };
  const now = Date.parse('2026-12-12T02:00Z');
  const result = parseDeals(Buffer.from(card), def, now);
  assert.deepEqual(result[0].offers[0].terms, ['需买3件', '需领券']);
  assert.equal(parseDeals(Buffer.from(card), def, now + 86400000).length, 0);
});
test('限制图片地址，官网价格须匹配具体机型', () => {
  assert.ok(validPhoto('https://img14.360buyimg.com/a.jpg'));
  assert.ok(!validPhoto('https://img14.360buyimg.com.example.com/'));
  assert.ok(!validPhoto('http://localhost/'));
  assert.ok(!validPhoto('https://evil@img14.360buyimg.com'));
  assert.equal(
    appleOffer('"price":{"fullPrice":7999.00},"category":"iphone","name":"iPhone 17 512GB White"', {
      id: 'z2139583',
    }),
    undefined,
  );
});
