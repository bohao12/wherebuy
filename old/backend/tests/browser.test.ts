import test from 'node:test';
import assert from 'node:assert/strict';
import { BrowserManager } from '../src/services/browserManager';
import { ShopeeWorkflow } from '../src/workflows/shopeeWorkflow';
import { LazadaWorkflow } from '../src/workflows/lazadaWorkflow';
import { demoHtml, extractVoucherTexts } from '../src/workflows/singaporeWorkflow';
import type { VoucherObservation } from '../src/models/voucher';

test('both platform adapters run the real browser/extractor on offline demo pages', async t => {
  const browser = new BrowserManager();
  t.after(() => browser.close());
  for (const workflow of [new ShopeeWorkflow(browser), new LazadaWorkflow(browser)]) {
    const coupons: VoucherObservation[] = [];
    let screenshot = '';
    const coverage = await workflow.execute({ targetUrl: workflow instanceof ShopeeWorkflow ? 'https://shopee.sg/' : 'https://www.lazada.sg/',
      options: { demo: true, maxPages: 3, maxScrolls: 3 }, signal: new AbortController().signal,
      onCouponFound: coupon => coupons.push(coupon), onLog: () => {}, onScreenshot: image => { screenshot = image; } });
    assert.equal(coupons.length, 3);
    assert.ok(coupons.every(c => c.source === 'demo' && c.status === 'discovered'));
    assert.equal(coverage.complete, false);
    assert.ok(screenshot.length > 1000);
  }
});

test('DOM extraction excludes hidden cards and nested aggregate duplicates; does not click', async t => {
  const browser = new BrowserManager();
  t.after(() => browser.close());
  const context = await browser.createContext('shopee');
  const page = await context.newPage();
  await page.setContent(demoHtml.replace('<body ', '<body onclick="window.clicked=true" '));
  const cards = await extractVoucherTexts(page, ['[class*="voucher"]', '[class*="coupon"]']);
  assert.equal(cards.length, 3);
  assert.equal(cards.some(c => c.includes('999')), false);
  assert.equal(await page.evaluate(() => (window as any).clicked), undefined);
});

test('pre-cancelled workflow never launches a browser', async () => {
  const browser = new BrowserManager();
  browser.createContext = async () => { throw new Error('must not launch'); };
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(new ShopeeWorkflow(browser).execute({ targetUrl: 'https://shopee.sg/',
    options: { demo: true, maxPages: 1, maxScrolls: 1 }, signal: controller.signal,
    onLog: () => {}, onCouponFound: () => {}, onScreenshot: () => {} }), { name: 'AbortError' });
});

test('stored cookies reach the browser only when no explicit guest override is supplied', async t => {
  const browser = new BrowserManager();
  t.after(() => browser.close());
  browser.storeSession('shopee', [{ name: 'session', value: 'local-test', domain: '.shopee.sg', path: '/', secure: true }]);
  const stored = await browser.createContext('shopee');
  const guest = await browser.createContext('shopee', []);
  assert.equal((await stored.cookies())[0].value, 'local-test');
  assert.equal((await guest.cookies()).length, 0);
  const page = await guest.newPage();
  assert.equal(await page.evaluate(() => navigator.language), 'en-SG');
  assert.equal(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone), 'Asia/Singapore');
});

test('cancelling an in-progress scan closes the browser context before returning', async t => {
  const browser = new BrowserManager();
  t.after(() => browser.close());
  const controller = new AbortController();
  let closed = false;
  const createContext = browser.createContext.bind(browser);
  browser.createContext = async (...args) => {
    const context = await createContext(...args);
    context.on('close', () => { closed = true; });
    return context;
  };
  await assert.rejects(new ShopeeWorkflow(browser).execute({ targetUrl: 'https://shopee.sg/',
    options: { demo: true, maxPages: 1, maxScrolls: 1 }, signal: controller.signal,
    onLog: message => { if (message.startsWith('Scanning')) controller.abort(); },
    onCouponFound: () => assert.fail('must not publish after cancellation'), onScreenshot: () => {} }), { name: 'AbortError' });
  assert.equal(closed, true);
});
