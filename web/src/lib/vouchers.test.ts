import { describe, expect, test } from 'vitest';
import { describeVoucher, runList } from './vouchers';
import { guest, NOW, voucher } from '@/test/factories';

describe('describeVoucher', () => {
  test('fixed voucher with minimum spend', () => {
    expect(describeVoucher(voucher({ amountCents: 500, minSpendCents: 4000 })))
      .toEqual({ headline: 'S$5 off', conditions: ['Min. spend S$40'] });
  });

  test('percent voucher with cap and restrictions', () => {
    const v = voucher({ kind: 'percent', percentBps: 1200, capCents: 1500, amountCents: undefined, minSpendCents: 0, mallOnly: true, newUserOnly: true });
    expect(describeVoucher(v)).toEqual({ headline: '12% off', conditions: ['Capped at S$15', 'Mall stores only', 'New users only'] });
  });

  test('shipping and cashback read naturally', () => {
    expect(describeVoucher(voucher({ slot: 'shipping', amountCents: 300 })).headline).toBe('Up to S$3 off shipping');
    expect(describeVoucher(voucher({ slot: 'cashback', kind: 'percent', percentBps: 400, amountCents: undefined })).headline).toBe('4% cashback');
  });
});

describe('runList', () => {
  const daily = voucher({ id: 'daily', resetsDaily: true, amountCents: 300 });
  const big = voucher({ id: 'big', amountCents: 2000 });
  const card = voucher({ id: 'card', slot: 'payment', cardId: 'dbs', needsClaim: false });
  const newUser = voucher({ id: 'new', newUserOnly: true });
  const expired = voucher({ id: 'old', endsAt: '2026-11-01T00:00:00Z' });

  test('lists active vouchers you can claim, biggest first, without ones that need a card or new account you lack', () => {
    const list = runList([daily, big, card, newUser, expired], guest, {}, NOW);
    expect(list.map(i => i.voucher.id)).toEqual(['big', 'daily']);
  });

  test('includes card and new-user offers when the profile says they apply', () => {
    const list = runList([card, newUser], { cards: ['dbs'], newUserOn: ['shopee'] }, {}, NOW);
    expect(list.map(i => i.voucher.id).sort()).toEqual(['card', 'new']);
  });

  test('marks claimed vouchers, and daily ones come back the next day', () => {
    const list = runList([daily, big], guest, { daily: '2026-11-21', big: '2026-11-21' }, NOW);
    expect(Object.fromEntries(list.map(i => [i.voucher.id, i.claimed]))).toEqual({ daily: false, big: true });
  });
});
