import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseSuning, searchSuning } from '../server/suning.js';

const searchCard = (title = '全效洗衣液 2kg', sku = '602333006', cost = '') =>
  `<li class="item-wrap" id="0000000000-${sku}"><div class="img-block">
   <a class="sellPoint" href="//product.suning.com/0000000000/${sku}.html">
   <img alt="${title}" src="//imgservice2.suning.cn/uimg1/b2c/image/cleaner.jpg_400w_400h_4e"></a></div>
   <div class="price-box"><span class="def-price">${cost}</span></div>
   <div class="store-stock"><a>苏宁自营</a></div></li>`;
test('Only exact query terms count, duplicated SKUs drop out and placeholders are never used', () => {
  const html =
    '<script>{"pageNumbers":"2"}</script><div id="qg_qgprice">￥38.00</div>' +
    searchCard() +
    searchCard() +
    searchCard('洗衣粉', '49284812');
  const result = parseSuning(html, '洗衣液');
  assert.equal(result.rows.length, 1);
  assert.equal(result.hasMore, true);
  assert.equal(parseSuning(html, '洗衣液', 2).hasMore, false);
  assert.equal(result.rows[0].spec, '苏宁自营');
  assert.equal(result.rows[0].link, 'https://product.suning.com/0000000000/602333006.html');
  assert.deepEqual(result.rows[0].offers, []);
  assert.equal(parseSuning(html, '洗衣液 1kg').rows.length, 0);
});
test('Prices require direct on-card values and strictly allowlisted product and image links', () => {
  assert.equal(
    parseSuning(searchCard(undefined, undefined, '¥24.50'), '洗衣液').rows[0].offers[0].price,
    24.5,
  );
  assert.deepEqual(parseSuning(searchCard(undefined, undefined, '¥24-50'), '洗衣液').rows[0].offers, []);
  for (const host of ['product.suning.com', 'imgservice2.suning.cn']) {
    assert.equal(parseSuning(searchCard().replace(host, host + '.example.org'), '洗衣液').rows.length, 0);
  }
});
test('Empty queries and illegal pages do not trigger requests', async () => {
  for (const args of [['.'], ['..'], ['洗衣液', 0], ['洗衣液', 200]])
    assert.deepEqual(await searchSuning(...args), { rows: [], hasMore: false });
});
