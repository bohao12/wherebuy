import type { Voucher } from './types';

/** YYYY-MM-DD in Singapore time (UTC+8, no daylight saving). */
export function sgDate(d: Date): string {
  return new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
}

/**
 * Has the shopper already ticked this voucher off? `claimedOn` is the SG date they ticked it.
 * Daily vouchers come back the next day.
 */
export function isClaimed(
  v: Pick<Voucher, 'resetsDaily'>, claimedOn: string | undefined, now: Date,
): boolean {
  if (!claimedOn) return false;
  return v.resetsDaily ? claimedOn === sgDate(now) : true;
}
