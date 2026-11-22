import { describe, expect, test } from 'vitest';
import { relativeTime } from './time';

const now = new Date('2026-11-22T12:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

describe('relativeTime', () => {
  test('says "just now" for under two minutes', () => {
    expect(relativeTime(ago(30_000), now)).toBe('just now');
  });

  test('uses minutes, hours and days in the past', () => {
    expect(relativeTime(ago(5 * 60_000), now)).toBe('5 mins ago');
    expect(relativeTime(ago(3 * 3600_000), now)).toBe('3 hours ago');
    expect(relativeTime(ago(86_400_000), now)).toBe('1 day ago');
  });

  test('describes future times as "in …"', () => {
    expect(relativeTime(ago(-2 * 86_400_000), now)).toBe('in 2 days');
  });
});
