// When is each voucher place (活动入口) worth checking? All times are Singapore time.
import type { Spot } from './types';

export type SpotState = 'live' | 'today' | 'later' | 'upcoming';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = 86_400_000;

/** Singapore calendar parts (UTC+8, no daylight saving). */
function sg(now: Date) {
  const t = new Date(now.getTime() + 8 * 3600_000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), iso: t.toISOString().slice(0, 10) };
}

export function formatHour(h: number): string {
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${h % 24 < 12 ? 'am' : 'pm'}`;
}

/** Does `days` ("25,26,27" or "double") include this date? Empty means every day. */
function onDay(days: string | undefined, m: number, d: number): boolean {
  if (!days) return true;
  if (days.trim() === 'double') return m === d;
  return days.split(',').map(x => Number(x.trim())).includes(d);
}

/** First date after today that matches `days`, within a year. */
function nextDay(days: string | undefined, now: Date): { m: number; d: number } | null {
  for (let i = 1; i <= 366; i++) {
    const p = sg(new Date(now.getTime() + i * DAY));
    if (onDay(days, p.m, p.d)) return { m: p.m, d: p.d };
  }
  return null;
}

export function spotStatus(spot: Spot, now: Date): { state: SpotState; label: string } {
  const t = sg(now);
  if (spot.schedule === 'daily') return { state: 'today', label: 'Daily · new at 12am' };
  if (spot.schedule === 'anytime') return { state: 'today', label: 'Any time' };

  if (spot.schedule === 'dates') {
    if (onDay(spot.days, t.m, t.d)) return { state: 'live', label: 'On today' };
    const n = nextDay(spot.days, now);
    return { state: 'upcoming', label: n ? `Next: ${n.d} ${MONTHS[n.m - 1]}` : 'Not scheduled' };
  }

  // Time window, optionally only on some days.
  const start = spot.startHour ?? 0;
  const end = spot.endHour ?? 24;
  const hours = `${formatHour(start)}–${formatHour(end)}`;
  if (onDay(spot.days, t.m, t.d)) {
    if (t.h >= start && t.h < end) return { state: 'live', label: `Live now · until ${formatHour(end)}` };
    if (t.h < start) return { state: 'later', label: `Today ${hours}` };
  }
  if (!spot.days) return { state: 'upcoming', label: `Tomorrow ${hours}` };
  const n = nextDay(spot.days, now);
  return { state: 'upcoming', label: n ? `Next: ${n.d} ${MONTHS[n.m - 1]}, ${hours}` : 'Not scheduled' };
}

const RANK: Record<SpotState, number> = { live: 0, today: 1, later: 2, upcoming: 3 };

/** Live now first, then today, later today, coming up. Places already checked today go last. */
export function sortSpots(spots: Spot[], checked: Set<string>, now: Date): Spot[] {
  return [...spots]
    .map((s, i) => ({ s, i, rank: (checked.has(s.id) ? 10 : 0) + RANK[spotStatus(s, now).state] }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map(x => x.s);
}

/** Big recurring sales: double dates (1.1 … 12.12) and payday (25th). */
export function upcomingCampaigns(now: Date, count: number): { name: string; date: string }[] {
  const out: { name: string; date: string }[] = [];
  for (let i = 0; i <= 400 && out.length < count; i++) {
    const p = sg(new Date(now.getTime() + i * DAY));
    if (p.m === p.d) out.push({ name: `${p.m}.${p.d} sale`, date: p.iso });
    if (p.d === 25 && out.length < count) out.push({ name: 'Payday sale', date: p.iso });
  }
  return out;
}
