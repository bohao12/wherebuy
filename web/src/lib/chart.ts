// Small helpers for the price-history chart.

/** Round axis ticks (1/2/2.5/5 × 10ⁿ steps) whose first and last ticks enclose [min, max]. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  const span = Math.max(1, max - min);
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(f => f * mag).find(s => s >= raw) ?? 10 * mag;
  const first = Math.floor(min / step) * step;
  const last = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = first; v <= last + step * 0.001; v += step) ticks.push(Math.round(v));
  return ticks;
}

/** Listing price at time t: the last observation on or before t. */
export function valueAt(points: { t: number; cents: number }[], t: number): number | undefined {
  let v: number | undefined;
  for (const p of points) {
    if (p.t > t) break;
    v = p.cents;
  }
  return v;
}

