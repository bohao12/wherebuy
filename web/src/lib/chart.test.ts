import { describe, expect, test } from 'vitest';
import { niceTicks, valueAt } from './chart';

describe('niceTicks', () => {
  test('covers the whole data range so no line is clipped', () => {
    const ticks = niceTicks(25000, 33500);
    expect(ticks[0]).toBeLessThanOrEqual(25000);
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(33500);
  });

  test('uses round, evenly spaced steps', () => {
    expect(niceTicks(25000, 33000)).toEqual([24000, 26000, 28000, 30000, 32000, 34000]);
  });
});

describe('valueAt', () => {
  const pts = [{ t: 10, cents: 100 }, { t: 20, cents: 90 }];

  test('holds the last known price until the next change', () => {
    expect(valueAt(pts, 15)).toBe(100);
    expect(valueAt(pts, 20)).toBe(90);
    expect(valueAt(pts, 99)).toBe(90);
  });

  test('is undefined before the first observation', () => {
    expect(valueAt(pts, 5)).toBeUndefined();
  });
});
