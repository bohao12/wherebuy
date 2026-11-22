import { describe, expect, test } from 'vitest';
import { isClaimed, sgDate } from './claims';
import { voucher } from '@/test/factories';

describe('sgDate', () => {
  test('uses Singapore time, not UTC', () => {
    // 23:30 UTC on the 21st is 07:30 on the 22nd in Singapore.
    expect(sgDate(new Date('2026-11-21T23:30:00Z'))).toBe('2026-11-22');
  });
});

describe('isClaimed', () => {
  const now = new Date('2026-11-22T10:00:00+08:00');

  test('a voucher never ticked off is not claimed', () => {
    expect(isClaimed(voucher(), undefined, now)).toBe(false);
  });

  test('a one-off voucher stays claimed', () => {
    expect(isClaimed(voucher(), '2026-11-01', now)).toBe(true);
  });

  test('a daily voucher claimed yesterday can be claimed again today', () => {
    expect(isClaimed(voucher({ resetsDaily: true }), '2026-11-21', now)).toBe(false);
  });

  test('a daily voucher claimed today stays claimed', () => {
    expect(isClaimed(voucher({ resetsDaily: true }), '2026-11-22', now)).toBe(true);
  });
});
