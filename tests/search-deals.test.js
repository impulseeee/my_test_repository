import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchDeals, classifyProduct, matchesProduct } from '../server/search-deals.js';

test('按类别和真实标题筛选，排除配件', () => {
  assert.equal(classifyProduct('天然矿泉水'), 7);
  assert.equal(classifyProduct('经典全价成猫粮'), 8);
  assert.equal(classifyProduct('牙膏'), 8);
  assert.equal(classifyProduct('手机保护壳'), 1);
  assert.ok(matchesProduct({ type: '智能手机', name: '苹果 iPhone 17 Pro' }, '手机'));
  assert.ok(!matchesProduct({ type: '手机壳', name: '苹果 iPhone 17 Pro 手机壳' }, '手机'));
  assert.ok(!matchesProduct({ type: '钢化膜', name: '适用 iPhone 17 Pro' }, 'iPhone 17 Pro'));
  assert.ok(matchesProduct({ type: '手机壳', name: 'iPhone 17 Pro 手机壳' }, '手机壳'));
  assert.ok(!matchesProduct({ type: '车载磁吸手机支架', name: '车载磁吸手机支架' }, '手机'));
  assert.ok(!matchesProduct({ type: '棉袜', name: '鞋子搭配棉袜' }, '鞋'));
});

test('多商家报价、分页、覆盖旧报价并去重', async (t) => {
  const date = (offset) =>
    new Date(Date.now() + 8 * 3600000 - offset).toISOString().slice(0, 19).replace('T', ' ');
  const good = {
    dp_id: '12345',
    site_name: '天猫',
    price: 20.1,
    title: '测试 猫粮 500g',
    keyword: '猫粮',
    img_url: 'https://img.alicdn.com/food.jpg',
    show_title: '测试猫粮',
    buy_steps: '购买：[当前商品1件;https://example.org]',
    shop_name: '测试店',
    update_time: date(10000),
  };
  const list = [
    good,
    { ...good, price: 23.1, update_time: date(30000) },
    { ...good, price: 12.4, site_name: '京东', dp_id: '444-3' },
    { ...good, price: 0.1, dp_id: '987', update_time: date(2 * 86400000) },
    { ...good, title: '无关结果', show_title: '狗粮', keyword: '狗粮', dp_id: '999' },
  ];
  t.mock.method(globalThis, 'fetch', async (url) => {
    const u = new URL(url);
    assert.equal(u.searchParams.get('query'), '猫粮');
    assert.equal(u.searchParams.get('page'), '1');
    return Response.json({ count: 42, list });
  });
  const result = await searchDeals(' 猫粮 ');
  assert.equal(result.hasMore, true);
  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].offers[0].price, 20.1);
  assert.equal(result.rows[1].offers[0].store, '京东');
  assert.equal(result.rows[0].source, '购物党');
  assert.equal(result.rows[1].offers[0].link, 'https://item.jd.com/444.html');
});
test('不把验证页当成商品报价，空白检索不出网', async (t) => {
  const m = t.mock.method(globalThis, 'fetch', async () => new Response('<html></html>'));
  assert.deepEqual(await searchDeals('  '), { rows: [], hasMore: false });
  assert.equal(m.mock.callCount(), 0);
  await assert.rejects(searchDeals('测试'), /暂时不可用/);
});
