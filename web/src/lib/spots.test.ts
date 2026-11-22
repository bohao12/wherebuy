import { describe, expect, test } from 'vitest';
import { formatHour, sortSpots, spotStatus, upcomingCampaigns } from './spots';
import type { Spot } from './types';

const sg = (iso: string) => new Date(`${iso}+08:00`);

function spot(over: Partial<Spot> = {}): Spot {
  return {
    id: 's1', platform: 'shopee', name: 'Place', path: 'Me → Vouchers', what: '', schedule: 'daily',
    source: 'sample', okVotes: 0, createdAt: '2026-11-01T00:00:00Z', ...over,
  };
}

describe('formatHour', () => {
  test('uses 12-hour times', () => {
    expect([0, 9, 12, 20].map(formatHour)).toEqual(['12am', '9am', '12pm', '8pm']);
  });
});

describe('spotStatus', () => {
  test('daily places are always worth checking today', () => {
    expect(spotStatus(spot(), sg('2026-11-22T15:00:00'))).toMatchObject({ state: 'today' });
  });

  test('time windows are live inside the window, later before it, tomorrow after it', () => {
    const live = spot({ schedule: 'window', startHour: 20, endHour: 22 });
    expect(spotStatus(live, sg('2026-11-22T20:30:00'))).toEqual({ state: 'live', label: 'Live now · until 10pm' });
    expect(spotStatus(live, sg('2026-11-22T09:00:00'))).toEqual({ state: 'later', label: 'Today 8pm–10pm' });
    expect(spotStatus(live, sg('2026-11-22T23:00:00'))).toEqual({ state: 'upcoming', label: 'Tomorrow 8pm–10pm' });
  });

  test('date places are on during their days and otherwise show the next date', () => {
    const payday = spot({ schedule: 'dates', days: '25,26,27' });
    expect(spotStatus(payday, sg('2026-11-26T10:00:00'))).toEqual({ state: 'live', label: 'On today' });
    expect(spotStatus(payday, sg('2026-11-28T10:00:00'))).toEqual({ state: 'upcoming', label: 'Next: 25 Dec' });
  });

  test('"double" means double-date sales like 12.12', () => {
    const dbl = spot({ schedule: 'dates', days: 'double' });
    expect(spotStatus(dbl, sg('2026-12-12T01:00:00')).state).toBe('live');
    expect(spotStatus(dbl, sg('2026-11-22T10:00:00')).label).toBe('Next: 12 Dec');
  });
});

describe('sortSpots', () => {
  test('live first, then today, later, upcoming; checked places sink to the bottom', () => {
    const now = sg('2026-11-22T20:30:00');
    const daily = spot({ id: 'daily' });
    const live = spot({ id: 'live', schedule: 'window', startHour: 20, endHour: 22 });
    const later = spot({ id: 'later', schedule: 'window', startHour: 23, endHour: 24 });
    const soon = spot({ id: 'soon', schedule: 'dates', days: '25' });
    const done = spot({ id: 'done' });
    const order = sortSpots([soon, done, later, daily, live], new Set(['done']), now).map(s => s.id);
    expect(order).toEqual(['live', 'daily', 'later', 'soon', 'done']);
  });
});

describe('upcomingCampaigns', () => {
  test('lists double-date sales and paydays from today, soonest first', () => {
    const list = upcomingCampaigns(sg('2026-11-22T10:00:00'), 3);
    expect(list.map(c => c.name)).toEqual(['Payday sale', '12.12 sale', 'Payday sale']);
    expect(list.map(c => c.date)).toEqual(['2026-11-25', '2026-12-12', '2026-12-25']);
  });
});
