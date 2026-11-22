import { describe, expect, test } from 'vitest';
import { formatSGD, parseDollars } from './money';

describe('parseDollars', () => {
  test('reads plain, S$-prefixed and comma-separated amounts into cents', () => {
    expect(parseDollars('12.9')).toBe(1290);
    expect(parseDollars('S$ 12.90')).toBe(1290);
    expect(parseDollars('$1,299')).toBe(129900);
  });

  test('rejects empty, negative, non-numeric and over-precise input', () => {
    expect(parseDollars('')).toBeNull();
    expect(parseDollars('-5')).toBeNull();
    expect(parseDollars('abc')).toBeNull();
    expect(parseDollars('1.999')).toBeNull();
  });
});

describe('formatSGD', () => {
  test('drops .00 on whole dollars and keeps cents otherwise', () => {
    expect(formatSGD(129900)).toBe('S$1,299');
    expect(formatSGD(2290)).toBe('S$22.90');
    expect(formatSGD(0)).toBe('S$0');
  });
});
