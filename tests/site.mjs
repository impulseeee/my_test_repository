import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  headless: true,
  args: ['--disable-dev-shm-usage'],
});
const base = process.env.TEST_URL || 'http://localhost:3000/';
const failures = [];
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      locale: 'zh-CN',
      viewport: { width, height: width === 1440 ? 900 : 844 },
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(7000);
    page.on('pageerror', (error) => failures.push(error.message));
    const button = (name) => page.getByRole('button', { name, exact: true });
    const click = async (name) => button(name).click();
    const cards = page.locator('article');
    const first = cards.first();
    const headings = () => page.locator('.info h3').allTextContents();
    const prices = async () =>
      (await page.locator('.offer strong').allTextContents()).map((s) => +s.slice(1));
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await first.waitFor();
    assert.equal(await cards.count(), 20);
    for (const cat of [
      '手机数码',
      '电脑办公',
      '家用电器',
      '美妆护肤',
      '运动户外',
      '服饰鞋包',
      '食品饮料',
      '家居日用',
      '全部分类',
    ]) {
      await click(cat);
      assert.ok((await cards.count()) > 0, cat + ' empty');
      assert.equal(await button(cat).getAttribute('aria-pressed'), 'true');
    }
    const phone = 'Apple iPhone 17 Pro';
    await click('iPhone 17');
    assert.ok((await headings()).includes(phone));
    await click('收藏 ' + phone);
    await click('查看比价 ' + phone);
    const dialog = page.locator('dialog');
    await dialog.waitFor();
    assert.ok((await dialog.locator('.store-line').count()) >= 2);
    assert.ok((await dialog.innerText()).includes('选购建议'));
    assert.ok(await dialog.locator('.primary').first().getAttribute('href'));
    await click('重新查询');
    await dialog.locator('.sources button:not([disabled])').waitFor({ timeout: 18000 });
    await click('关闭');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await first.waitFor();
    await click('我的收藏');
    await button('取消收藏 ' + phone).waitFor({ timeout: 18000 });
    assert.deepEqual(await headings(), [phone]);
    await click('取消收藏 ' + phone);
    assert.equal(await cards.count(), 0);
    await click('最近浏览');
    assert.deepEqual(await headings(), [phone]);
    await click('清空记录');
    await click('确认清空');
    assert.equal(await cards.count(), 0);
    await click('首页');
    await click('省钱榜单');
    await cards.nth(2).waitFor({ timeout: 18000 });
    const percent = await page.locator('.badge').allTextContents();
    const vals = percent.map((v) => parseFloat(v));
    assert.ok(vals.length >= 3 && vals[0] >= vals[1] && vals[1] >= vals[2]);
    await click('首页');
    await click('筛选');
    await dialog.getByLabel('最低价', { exact: true }).fill('100');
    await dialog.getByLabel('最高价', { exact: true }).fill('50');
    assert.ok(await button('应用筛选').isDisabled());
    await dialog.getByLabel('最高价', { exact: true }).fill('2000');
    await dialog.getByLabel('仅看多平台报价').check();
    await dialog.getByRole('button', { name: '京东' }).click();
    await click('应用筛选');
    await click('价格');
    const increasing = await prices();
    assert.ok(increasing.length > 0 && increasing.every((v) => v >= 100 && v <= 2000));
    assert.deepEqual(
      increasing,
      increasing.slice().sort((a, b) => a - b),
    );
    await click('价格');
    const decreasing = await prices();
    assert.deepEqual(
      decreasing,
      decreasing.slice().sort((a, b) => b - a),
    );
    await click('首页');
    const field = page.getByPlaceholder('搜索商品名称或型号');
    await field.fill('索尼耳机');
    await field.press('Enter');
    assert.ok((await headings()).some((t) => t.includes('WH-1000XM5')));
    await field.fill('Switch 2');
    await click('搜索比价');
    assert.ok((await headings()).includes('任天堂 Switch 2'));
    await field.fill('zzxx-404-no-sku');
    await field.press('Enter');
    await page.locator('.repeat-query').waitFor({ timeout: 18000 });
    assert.equal(await cards.count(), 0);
    assert.ok((await page.locator('.online-links a').count()) >= 6);
    assert.ok(
      (await page.locator('.online-links a').first().getAttribute('href')).includes('zzxx-404-no-sku'),
    );
    await page.goto(new URL('?q=oppo%20enco%20free4', base).href, { waitUntil: 'domcontentloaded' });
    await page.locator('.repeat-query').waitFor({ timeout: 18000 });
    const model = 'OPPO Enco Free4';
    await button('查看比价 ' + model).waitFor();
    assert.equal((await headings()).filter((name) => name === model).length, 1);
    if ((await cards.count()) === 1) {
      assert.ok((await page.locator('.single-quotes .store-line').count()) >= 2);
      assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
    }
    await click('查看比价 ' + model);
    assert.ok((await dialog.locator('.store-line').count()) >= 2);
    assert.ok((await dialog.innerText()).includes('选购建议'));
    await click('关闭');
    await page.goBack();
    await page.locator('.repeat-query').waitFor({ timeout: 18000 });
    assert.equal(await field.inputValue(), 'zzxx-404-no-sku');
    await click('清空搜索');
    await first.waitFor({ timeout: 18000 });
    assert.equal(await cards.count(), 20);
    await click('查看更多');
    assert.equal(await cards.count(), 40);
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
    console.log(
      'PASSED',
      width,
      'categories, comparison, ranking, filters, search, favorites, history, paging',
    );
    await page.close();
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
