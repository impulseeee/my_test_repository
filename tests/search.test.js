import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSearch, searchPage } from '../server/search.js';
import { mergedProducts } from '../src/searchResults.js';
import { emptyFilters, selectRows } from '../src/logic.js';

const query = 'oppo enco free4';
const model = 'OPPO Enco Free4';
const card = (id, name, price = '¥394', extra = '') => `
  <li data-follow-id="p${id}">
    <a class="pic" href="/microphone/index${id}.shtml">
      <img alt="${name}" src="https://2e.zol-img.com.cn/test.jpg">
    </a>
    <div class="item-b2cprice">
      ${extra}
      <a href="https://union-click.jd.com/jdc?e=jd_100155425935">${price}</a>
    </div>
  </li>`;

test('Enco 型号识别大小写、全角、空格和中文别名，同时保留其他搜索词', () => {
  for (const term of [
    'ＯＰＰＯ　Ｅｎｃｏ　Ｆｒｅｅ４',
    'oppoencofree4',
    '  OPPO  Enco Free 4 蓝牙耳机 ',
    '欧珀 EncoFree4代耳机',
    '欧泊 Enco Free4 真无线耳机',
  ]) {
    assert.equal(normalizeSearch(term).toLowerCase(), query, term);
  }
  assert.equal(normalizeSearch('Enco Free 4 无线蓝牙耳机'), 'Enco Free4');
  assert.equal(normalizeSearch('OPPO Enco X 3'), 'OPPO Enco X3');
  assert.equal(normalizeSearch('欧泊项链'), '欧泊项链');
  assert.equal(normalizeSearch('OPPO Enco Free4 保护套'), 'OPPO Enco Free4 保护套');
});

test('按耳机型号查询中关村在线，合并重复记录、排序同款报价并排除配件和无效价格', async (t) => {
  const item = card(2125525, model, '¥394', '<a href="https://detail.tmall.com/item.htm?id=22">¥404</a>');
  const html = [
    item,
    item,
    card(2, 'OPPO Enco Free3'),
    card(3, 'OPPO Enco Free4 保护套', '¥12'),
    card(4, 'OPPO Enco Free4 耳机壳', '¥8'),
    card(5, model, '暂无报价'),
    card(6, model, '¥0'),
    card(7, '其他品牌 Enco Free4'),
  ].join('');
  const request = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
  );
  const result = await searchPage('zol', query);
  assert.equal(request.mock.calls[0].arguments[0], 'https://detail.zol.com.cn/microphone/oppo/');
  assert.equal(result.rows.length, 1);
  const [row] = result.rows;
  assert.equal(row.id, 'z2125525');
  assert.equal(row.name, model);
  assert.equal(row.remote, true);
  assert.equal(row.sourceUrl, 'https://detail.zol.com.cn/microphone/index2125525.shtml');
  assert.deepEqual(
    row.offers.map((x) => [x.store, x.price]),
    [
      ['京东', 394],
      ['天猫', 404],
    ],
  );
  assert.equal(row.offers[0].link, 'https://item.jd.com/100155425935.html');
  assert.deepEqual(await searchPage('zol', 'oppoencofree4'), result);
  assert.equal(request.mock.callCount(), 1);
});

test('非法来源、无效页码和无效关键词在联网前拒绝', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(''));
  for (const source of ['unknown', '__proto__', 'toString']) {
    assert.equal(await searchPage(source, query), null);
  }
  for (const bad of [null, 17, ' ', '！', 'a\0b', 'a@b.com', 'https://example.com', '字'.repeat(91)]) {
    assert.equal(await searchPage('zol', bad), null);
  }
  for (const page of [0, -1, 1.5, '2', 26]) {
    assert.equal(await searchPage('zol', query, page), null);
  }
  assert.equal(request.mock.callCount(), 0);
});

test('本地和在线同编号只展示一次，同名不同编号各自保留报价，排除错款和无价项', () => {
  const local = {
    id: 'z2125525',
    name: model,
    title: model,
    cat: 1,
    type: '耳机',
    rank: 52,
    checked: 100,
    offers: [{ store: '京东', price: 399 }],
  };
  const other = { ...local, id: 'z2', name: 'OPPO Enco Free3', title: 'OPPO Enco Free3' };
  const noPrice = { ...local, id: 'z3', offers: [] };
  const updated = {
    ...local,
    checked: 200,
    offers: [
      { store: '京东', price: 394 },
      { store: '天猫', price: 404 },
    ],
  };
  const separate = { ...local, id: 's4', offers: [{ store: '苏宁易购', price: 388 }] };
  const rows = mergedProducts(
    [local, other, noPrice],
    [updated, updated, separate, { ...noPrice, id: 's5' }],
    [],
    query,
    'home',
  );
  assert.ok(!rows.some((row) => row.id === 's5'));
  const shown = selectRows(rows, { query, sort: 'priceUp' });
  assert.deepEqual(
    shown.map((row) => row.id),
    ['s4', 'z2125525'],
  );
  assert.deepEqual(shown[0].offers, separate.offers);
  assert.deepEqual(shown[1].offers, updated.offers);
  assert.equal(shown[1].canVerify, true);
  const multi = selectRows(rows, { query, filters: { ...emptyFilters, multi: true } });
  assert.deepEqual(
    multi.map((row) => row.id),
    ['z2125525'],
  );
});

test('当当只提供直达入口时用 GBK 编码关键词，不发送请求或生成虚假报价', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(''));
  const result = await searchPage('dangdang', '三体 1&2', 1, { dangdangDirectOnly: true });
  assert.equal(request.mock.callCount(), 0);
  assert.deepEqual(result.rows, []);
  assert.equal(result.hasMore, false);
  assert.equal(result.directUrl, 'https://search.dangdang.com/?key=%C8%FD%CC%E5+1%262');
});
