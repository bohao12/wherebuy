/** "S$1,299.90" / "12.9" / "$5" → cents. Returns null for anything that isn't a plain positive amount. */
export function parseDollars(input: string): number | null {
  const s = input.trim().replace(/^(?:S\$|SGD|\$)\s*/i, '').replace(/,/g, '');
  if (!/^\d+(?:\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ''] = s.split('.');
  return Number(whole) * 100 + Number(frac.padEnd(2, '0'));
}

/** 129900 → "S$1,299", 2290 → "S$22.90". */
export function formatSGD(cents: number): string {
  const whole = Math.floor(Math.abs(cents) / 100);
  const rest = Math.abs(cents) % 100;
  const sign = cents < 0 ? '-' : '';
  return `${sign}S$${whole.toLocaleString('en-SG')}${rest ? `.${String(rest).padStart(2, '0')}` : ''}`;
}
