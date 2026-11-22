import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { createApplication } from '../src/server';
import { parseVoucher } from '../src/models/voucher';
import type { ScanCoverage } from '../src/utils/taskManager';

test('API / WebSocket lifecycle: validation, redaction, IDs, attention and cancellation', async t => {
  let aborted = false;
  const application = createApplication({ workflowFactory: platform => ({ execute: async ctx => {
    if (ctx.targetUrl.includes('/slow')) {
      await new Promise<void>((resolve, reject) => {
        ctx.signal.addEventListener('abort', () => { aborted = true; reject(ctx.signal.reason); }, { once: true });
      });
    }
    ctx.onCouponFound(parseVoucher('Voucher S$5 off Min spend S$40', platform, ctx.targetUrl)!);
    ctx.onCouponFound(parseVoucher('Voucher S$5 off Min spend S$40', platform, ctx.targetUrl)!);
    return { visitedUrls: [ctx.targetUrl], observations: 1, complete: false,
      stopReason: ctx.targetUrl.includes('/login') ? 'login_required' : 'exhausted_visible_links' } as ScanCoverage;
  } }) });
  application.server.listen(0, '127.0.0.1');
  await once(application.server, 'listening');
  const address = application.server.address() as { port: number };
  const base = `http://127.0.0.1:${address.port}`;
  const ws = new WebSocket(base.replace('http', 'ws'));
  const messages: any[] = [];
  ws.on('message', data => messages.push(JSON.parse(data.toString())));
  await once(ws, 'open');
  t.after(async () => { ws.terminate(); await application.close(); });
  const post = (path: string, body: unknown) => fetch(`${base}${path}`, { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal((await post('/api/tasks', { platform: 'jd', targetUrl: 'https://jd.com/' })).status, 400);
  assert.equal((await post('/api/tasks', { platform: 'shopee', targetUrl: 'https://127.0.0.1/' })).status, 400);
  assert.equal((await fetch(`${base}/api/tasks`, { headers: { Origin: 'https://evil.test' } })).status, 403);
  assert.equal((await post('/api/session', { platform: 'shopee', cookies: 'secret' })).status, 400);
  assert.equal((await post('/api/session/jd/login', {})).status, 400);
  assert.equal((await post('/api/session/shopee/complete', {})).status, 400);
  const status = await (await fetch(`${base}/api/session/shopee`)).json();
  assert.deepEqual(status, { saved: false, loginOpen: false, authenticated: 'unknown' });
  assert.equal((await post('/api/optimize', { basket: {}, rules: [] })).status, 400);
  const optimized = await (await post('/api/optimize', { basket: {
    platform: 'shopee', currency: 'SGD', channel: 'web', shippingCents: 300, feesCents: 0,
    items: [{ id: 'item', sellerId: 'seller', unitPriceCents: 8000, quantity: 1 }],
  }, rules: [] })).json() as any;
  assert.equal(optimized.optimization.payableCents, 8300);
  const response = await post('/api/tasks', { platform: 'shopee', targetUrl: 'https://shopee.sg/',
    cookies: [{ name: 'session', value: 'DO-NOT-EXPOSE', domain: '.shopee.sg', path: '/' }] });
  assert.equal(response.status, 201);
  const { task } = await response.json() as any;
  const saved = await (await fetch(`${base}/api/tasks/${task.id}`)).json() as any;
  assert.equal(saved.task.status, 'completed');
  assert.equal(saved.task.coupons.length, 1);
  assert.ok(saved.task.coupons[0].id);
  assert.ok(saved.task.coupons[0].collectedAt);
  assert.equal(JSON.stringify(saved).includes('DO-NOT-EXPOSE'), false);
  assert.equal((await post(`/api/tasks/${task.id}/cancel`, {})).status, 409);
  const slow = await (await post('/api/tasks', { platform: 'shopee', targetUrl: 'https://shopee.sg/slow' })).json() as any;
  assert.equal((await post(`/api/tasks/${slow.task.id}/cancel`, {})).status, 200);
  assert.equal(aborted, true);
  const cancelled = await (await fetch(`${base}/api/tasks/${slow.task.id}`)).json() as any;
  assert.equal(cancelled.task.status, 'cancelled');
  const login = await (await post('/api/tasks', { platform: 'lazada', targetUrl: 'https://www.lazada.sg/login' })).json() as any;
  const attention = await (await fetch(`${base}/api/tasks/${login.task.id}`)).json() as any;
  assert.equal(attention.task.status, 'needs_attention');
  assert.equal(JSON.stringify(messages).includes('DO-NOT-EXPOSE'), false);
  assert.ok(messages.some(m => m.type === 'coupon_found' && m.coupon.id === saved.task.coupons[0].id));
});
