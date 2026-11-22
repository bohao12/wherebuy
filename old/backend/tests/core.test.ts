import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVoucher } from '../src/models/voucher';
import { requirePlatform, validateTargetUrl } from '../src/platforms';
import { BrowserManager, validateCookies } from '../src/services/browserManager';
import { TaskManager, TaskStatus } from '../src/utils/taskManager';
import { validateOptions } from '../src/server';

test('SGD parsing distinguishes benefit, minimum spend and cap', () => {
  const v = parseVoucher('Voucher S$5.50 off Min. spend S$40 Voucher code: SAVE5', 'shopee', 'https://shopee.sg/');
  assert.equal(v?.amountCents, 550);
  assert.equal(v?.minSpendCents, 4000);
  assert.equal(v?.code, 'SAVE5');
  assert.equal(v?.status, 'discovered');
  assert.equal(v?.eligibility, 'unknown');
  const p = parseVoucher('Coupon 10% off Min spend SGD 100 capped at S$12.50', 'lazada', 'https://www.lazada.sg/');
  assert.equal(p?.percent, 10);
  assert.equal(p?.capCents, 1250);
  assert.equal(p?.minSpendCents, 10000);
});

test('prices, bare claim buttons and unsupported benefits are not guaranteed savings', () => {
  assert.equal(parseVoucher('S$50 headphones', 'shopee', 'https://shopee.sg/'), null);
  assert.equal(parseVoucher('Collect', 'shopee', 'https://shopee.sg/'), null);
  assert.equal(parseVoucher('Voucher US$5 off', 'shopee', 'https://shopee.sg/'), null);
  assert.equal(parseVoucher('Voucher 150% off', 'shopee', 'https://shopee.sg/'), null);
  const v = parseVoucher('Voucher up to S$50 off', 'shopee', 'https://shopee.sg/');
  assert.equal(v?.kind, 'unknown');
  assert.equal(v?.amountCents, undefined);
  assert.equal(v?.minSpendCents, undefined);
  assert.equal(parseVoucher('Voucher 10% cashback', 'shopee', 'https://shopee.sg/')?.kind, 'unknown');
  assert.equal(parseVoucher('Free shipping voucher No min spend', 'lazada', 'https://www.lazada.sg/')?.minSpendCents, 0);
});

test('URL validation blocks local addresses, lookalikes, wrong market and credentials', () => {
  for (const url of ['http://shopee.sg/', 'https://shopee.sg.evil.test/', 'https://127.0.0.1/',
    'https://shopee.sg@evil.test/', 'https://user:pass@shopee.sg/', 'https://shopee.sg:444/',
    'https://shopee.com.my/', 'file:///etc/passwd', 'https://shp.ee/a']) {
    assert.throws(() => validateTargetUrl('shopee', url), url);
  }
  assert.equal(validateTargetUrl('lazada', 'https://www.lazada.sg/shop?a=1&utm_source=test'), 'https://www.lazada.sg/shop?a=1');
  assert.throws(() => requirePlatform('jd'));
  assert.throws(() => validateOptions({ maxPages: 100 }));
  assert.throws(() => validateOptions({ demo: 'false' }));
  assert.throws(() => validateOptions({ autoClaim: 'yes' }));
  assert.throws(() => validateOptions({ maxActions: 500 }));
  assert.equal(validateOptions({ autoClaim: true }).autoClaim, true);
});

test('cookies stay platform-scoped and stored session is available to later tasks', () => {
  assert.throws(() => validateCookies('shopee', [{ name: 'a', value: 'b', domain: '.evil.test', path: '/' }]));
  const cookies = validateCookies('shopee', [{ name: 'session', value: 'secret', domain: '.shopee.sg', path: '/' }]);
  const manager = new BrowserManager();
  manager.storeSession('shopee', cookies);
  assert.deepEqual(manager.getSession('shopee'), cookies);
  assert.equal(manager.getSession('lazada'), undefined);
});

test('observations deduplicate within a source and cancellation is terminal', () => {
  const manager = new TaskManager();
  const task = manager.createTask({ platform: 'shopee', targetUrl: 'https://shopee.sg/', options: { demo: true, maxPages: 1, maxScrolls: 1 } });
  const coupon = parseVoucher('Voucher S$5 off Min spend S$40', 'shopee', task.targetUrl)!;
  assert.ok(manager.addCoupon(task.id, coupon)?.id);
  assert.equal(manager.addCoupon(task.id, coupon), undefined);
  assert.ok(manager.addCoupon(task.id, parseVoucher('Voucher S$5 off Min spend S$80', 'shopee', task.targetUrl)!));
  assert.equal(task.coupons.length, 2);
  manager.updateTask(task.id, { status: TaskStatus.CANCELLED });
  manager.updateTask(task.id, { status: TaskStatus.COMPLETED });
  assert.equal(task.status, TaskStatus.CANCELLED);
  assert.equal(manager.addCoupon(task.id, coupon), undefined);
  assert.equal('cookies' in task, false);
});
