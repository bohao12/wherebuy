import test from 'node:test';
import assert from 'node:assert/strict';
import { BrowserManager } from '../src/services/browserManager';
import { VoucherAgent, type AgentOptions } from '../src/services/voucherAgent';
import { ShopeeWorkflow } from '../src/workflows/shopeeWorkflow';
import { optimizeBasket } from '../src/services/basketOptimizer';
import { demoBasket } from '../src/services/demoPricing';
import type { VoucherObservation } from '../src/models/voucher';

function card(id: string, button = '<button onclick="this.textContent=\'Claimed\'">Claim</button>') {
  return `<article class="voucher-card" data-voucher-id="${id}"><h2>Voucher S$5 off</h2><p>Min spend S$40</p>${button}</article>`;
}
async function fixture(t: any, html: string, extra: Partial<AgentOptions> = {}) {
  const browser = new BrowserManager();
  t.after(() => browser.close());
  const context = await browser.createContext('shopee', []);
  const page = await context.newPage();
  await page.setContent(html);
  const states = new Map<string, VoucherObservation>();
  const options: AgentOptions = { platform: 'shopee', sourceUrl: 'https://shopee.sg/', selectors: ['.voucher-card'],
    demo: true, autoClaim: true, maxActions: 20, signal: new AbortController().signal,
    checkBarrier: async () => undefined, onLog: () => {}, onVoucher: v => states.set(v.fingerprint!, v), ...extra };
  return { page, states, options, agent: new VoucherAgent() };
}

test('agent observes again after reordering/replacing cards, and never clicks Buy or Redeem', async t => {
  const html = card('one', '<button onclick="this.textContent=\'Claimed\';document.body.prepend(document.querySelector(\'[data-voucher-id=two]\'))">Claim</button>') +
    card('two') + card('redeem', '<button onclick="window.wrong=true">Redeem with coins</button>') +
    '<button onclick="window.wrong=true">Buy now</button>';
  const { page, states, options, agent } = await fixture(t, html);
  assert.equal(await agent.scan(page, options), undefined);
  assert.equal(agent.actions, 2);
  assert.equal([...states.values()].filter(v => v.status === 'claimed').length, 2);
  assert.equal(await page.evaluate(() => (window as any).wrong), undefined);
  await agent.scan(page, options);
  assert.equal(agent.actions, 2);
});

test('generic success toast and a disabled claim button are not proof of ownership', async t => {
  const { page, states, options, agent } = await fixture(t, card('one',
    '<button onclick="this.disabled=true;document.querySelector(\'[role=status]\').textContent=\'Success\'">Claim</button>') + '<div role="status"></div>');
  assert.equal(await agent.scan(page, options), 'claim_uncertain');
  assert.equal([...states.values()][0].status, 'claim_unknown');
  await agent.scan(page, options);
  assert.equal(agent.actions, 1);
});

test('removed card remains uncertain, even if another voucher shows Claimed', async t => {
  const { page, states, options, agent } = await fixture(t,
    card('one', '<button onclick="this.parentElement.remove()">Collect</button>') + card('other', '<button>Claimed</button>'));
  assert.equal(await agent.scan(page, options), 'claim_uncertain');
  assert.equal([...states.values()].find(v => v.platformVoucherId === 'one')?.status, 'claim_unknown');
});

test('expired and already-owned cards are not clicked, explicit rejection is recorded', async t => {
  const { page, states, options, agent } = await fixture(t, card('owned', '<button>Collected</button>') +
    card('expired', '<p>Expired</p><button onclick="window.wrong=true">Claim</button>') +
    card('rejected', '<div role="alert"></div><button onclick="this.previousElementSibling.textContent=\'Claim failed\'">Claim</button>'));
  await agent.scan(page, options);
  assert.equal(agent.actions, 1);
  assert.deepEqual([...states.values()].map(v => v.status).sort(), ['already_claimed', 'claim_failed', 'unavailable'].sort());
  assert.equal(await page.evaluate(() => (window as any).wrong), undefined);
});

test('action budget and ambiguous duplicate IDs prevent extra clicks', async t => {
  const { page, options, agent } = await fixture(t, card('a') + card('b'), { maxActions: 1 });
  assert.equal(await agent.scan(page, options), 'action_limit');
  assert.equal(agent.actions, 1);
  await page.setContent(card('duplicate') + card('duplicate'));
  const second = new VoucherAgent();
  await second.scan(page, options);
  assert.equal(second.actions, 0);
});

test('verification barrier after action stops the agent and does not claim success', async t => {
  const { page, states, options, agent } = await fixture(t, card('one', '<button onclick="window.blocked=true">Claim</button>') + card('two'));
  options.checkBarrier = async () => await page.evaluate(() => (window as any).blocked) ? 'verification_required' : undefined;
  assert.equal(await agent.scan(page, options), 'verification_required');
  assert.equal(agent.actions, 1);
  assert.equal([...states.values()].find(v => v.platformVoucherId === 'one')?.status, 'claim_unknown');
});

test('read-only mode publishes observations without clicking', async t => {
  const { page, states, options, agent } = await fixture(t, card('one'), { autoClaim: false });
  await agent.scan(page, options);
  assert.equal(agent.actions, 0);
  assert.equal([...states.values()][0].status, 'discovered');
});

test('nested voucher price labels do not replace the actionable card', async t => {
  const { page, states, options, agent } = await fixture(t,
    '<article class="voucher-card" data-voucher-id="one"><div class="voucher-title">Voucher S$5 off</div><p>Min spend S$40</p><button onclick="this.textContent=\'Claimed\'">Claim</button></article>');
  options.selectors = ['[class*="voucher"]'];
  await agent.scan(page, options);
  assert.equal(agent.actions, 1);
  assert.equal(states.size, 1);
  assert.equal([...states.values()][0].status, 'claimed');
});

test('workflow claims demo vouchers, provides evidence and feeds actual results to optimizer', async t => {
  const browser = new BrowserManager();
  t.after(() => browser.close());
  const saved = new Map<string, VoucherObservation>();
  const result = await new ShopeeWorkflow(browser).execute({ targetUrl: 'https://shopee.sg/',
    options: { demo: true, autoClaim: true, maxActions: 10, maxPages: 1, maxScrolls: 1 }, signal: new AbortController().signal,
    onLog: () => {}, onScreenshot: () => {}, onCouponFound: v => saved.set(v.fingerprint!, v) });
  assert.equal(result.actions, 3);
  assert.equal(result.observations, 3);
  assert.ok([...saved.values()].every(v => v.status === 'claimed' && v.claimEvidence?.afterLabel));
  assert.equal(optimizeBasket(demoBasket('shopee'), [...saved.values()].map(v => v.pricingRule)).payableCents, 6750);
});
