'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { niceTicks, valueAt } from '@/lib/chart';
import { formatSGD } from '@/lib/money';
import { PLATFORMS } from '@/lib/platforms';
import type { PlatformId } from '@/lib/types';

export interface ChartSeries {
  key: string;
  platform: PlatformId;
  label: string;
  points: { t: number; cents: number }[];
}

export interface ChartReport {
  platform: PlatformId;
  t: number;
  cents: number;
}

const H = 220;
const M = { top: 12, right: 14, bottom: 26, left: 52 };

const dateFmt = new Intl.DateTimeFormat('en-SG', { day: 'numeric', month: 'short', timeZone: 'Asia/Singapore' });

export function PriceChart({ series, reports }: { series: ChartSeries[]; reports: ChartReport[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const model = useMemo(() => {
    const times = [...new Set(series.flatMap(s => s.points.map(p => p.t)))].sort((a, b) => a - b);
    const values = [...series.flatMap(s => s.points.map(p => p.cents)), ...reports.map(r => r.cents)];
    if (!times.length || !values.length) return null;
    const t0 = Math.min(times[0], ...reports.map(r => r.t));
    const t1 = Math.max(times[times.length - 1], ...reports.map(r => r.t));
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const pad = Math.max(100, (hi - lo) * 0.12);
    const ticks = niceTicks(lo - pad, hi + pad);
    return { times, t0, t1, yMin: ticks[0], yMax: ticks[ticks.length - 1], ticks };
  }, [series, reports]);

  if (!model) return null;
  const innerW = width - M.left - M.right;
  const innerH = H - M.top - M.bottom;
  const x = (t: number) => M.left + ((t - model.t0) / Math.max(1, model.t1 - model.t0)) * innerW;
  const y = (c: number) => M.top + (1 - (c - model.yMin) / Math.max(1, model.yMax - model.yMin)) * innerH;
  const xTicks = [0, 1 / 3, 2 / 3, 1].map(f => model.t0 + f * (model.t1 - model.t0));

  const hoverT = hover === null ? null : model.times[hover];

  function onPointer(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    let best = 0;
    model!.times.forEach((t, i) => {
      if (Math.abs(x(t) - px) < Math.abs(x(model!.times[best]) - px)) best = i;
    });
    setHover(best);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const last = model!.times.length - 1;
      setHover(h => (h === null ? last : Math.max(0, Math.min(last, h + (e.key === 'ArrowLeft' ? -1 : 1)))));
    } else if (e.key === 'Escape') setHover(null);
  }

  return (
    <section aria-labelledby="chart-h" className="card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="chart-h" className="text-lg font-bold">Price history</h2>
          <p className="text-xs text-muted">Listed price per store over the last 90 days. ◆ marks prices people reported paying.</p>
        </div>
        <button type="button" className="btn-ghost" onClick={() => setTable(t => !t)} aria-pressed={table}>
          {table ? 'Show chart' : 'Show table'}
        </button>
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-label="Legend">
        {series.map(s => (
          <li key={s.key} className="inline-flex items-center gap-1.5">
            <svg width="16" height="8" aria-hidden><line x1="1" y1="4" x2="15" y2="4" stroke={PLATFORMS[s.platform].color} strokeWidth="2" strokeLinecap="round" /></svg>
            {s.label}
          </li>
        ))}
        {reports.length > 0 && (
          <li className="inline-flex items-center gap-1.5">
            <svg width="10" height="10" aria-hidden><path d="M5 0.5 9.5 5 5 9.5 0.5 5Z" fill="var(--ink-2)" /></svg>
            Paid (reports)
          </li>
        )}
      </ul>

      {table ? (
        <div className="mt-3 max-h-72 overflow-auto">
          <table className="w-full text-left text-sm tabular">
            <thead className="sticky top-0 bg-surface text-xs text-muted">
              <tr>
                <th className="py-1 pr-3 font-semibold">Date</th>
                {series.map(s => <th key={s.key} className="py-1 pr-3 font-semibold">{s.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {[...model.times].reverse().map(t => (
                <tr key={t} className="border-t border-line">
                  <td className="py-1 pr-3 text-ink-2">{dateFmt.format(t)}</td>
                  {series.map(s => {
                    const v = valueAt(s.points, t);
                    return <td key={s.key} className="py-1 pr-3">{v === undefined ? '–' : formatSGD(v)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={wrap} className="relative mt-2">
          <svg
            width={width}
            height={H}
            role="img"
            aria-label={`Price history for ${series.length} stores. Use the arrow keys to read values, or show the table.`}
            tabIndex={0}
            className="block touch-pan-y outline-none focus-visible:outline-2"
            onPointerMove={onPointer}
            onPointerDown={onPointer}
            onPointerLeave={() => setHover(null)}
            onKeyDown={onKey}
            onBlur={() => setHover(null)}
          >
            {model.ticks.map(v => (
              <g key={v}>
                <line x1={M.left} x2={width - M.right} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth="1" />
                <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--muted)" className="tabular">
                  {formatSGD(v)}
                </text>
              </g>
            ))}
            {xTicks.map((t, i) => (
              <text key={t} x={x(t)} y={H - 6} fontSize="11" fill="var(--muted)" textAnchor={i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}>
                {dateFmt.format(t)}
              </text>
            ))}

            {series.map(s => (
              <polyline
                key={s.key}
                points={s.points.map(p => `${x(p.t)},${y(p.cents)}`).join(' ')}
                fill="none"
                stroke={PLATFORMS[s.platform].color}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
            {series.map(s => {
              const last = s.points[s.points.length - 1];
              return last ? <circle key={s.key} cx={x(last.t)} cy={y(last.cents)} r="4" fill={PLATFORMS[s.platform].color} stroke="var(--surface)" strokeWidth="2" /> : null;
            })}
            {reports.map((r, i) => {
              const cx = x(r.t);
              const cy = y(r.cents);
              return (
                <path key={i} d={`M${cx} ${cy - 6} L${cx + 6} ${cy} L${cx} ${cy + 6} L${cx - 6} ${cy} Z`} fill={PLATFORMS[r.platform].color} stroke="var(--surface)" strokeWidth="2">
                  <title>{`${PLATFORMS[r.platform].name}: paid ${formatSGD(r.cents)} on ${dateFmt.format(r.t)}`}</title>
                </path>
              );
            })}

            {hoverT !== null && (
              <g pointerEvents="none">
                <line x1={x(hoverT)} x2={x(hoverT)} y1={M.top} y2={M.top + innerH} stroke="var(--axis)" strokeWidth="1" />
                {series.map(s => {
                  const v = valueAt(s.points, hoverT);
                  return v === undefined ? null : (
                    <circle key={s.key} cx={x(hoverT)} cy={y(v)} r="4" fill={PLATFORMS[s.platform].color} stroke="var(--surface)" strokeWidth="2" />
                  );
                })}
              </g>
            )}
          </svg>

          {hoverT !== null && (
            <div
              className="pointer-events-none absolute top-1 z-10 min-w-40 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg"
              style={x(hoverT) > width / 2 ? { right: width - x(hoverT) + 10 } : { left: x(hoverT) + 10 }}
              role="status"
            >
              <div className="mb-1 font-semibold text-ink-2">{dateFmt.format(hoverT)}</div>
              {series
                .map(s => ({ s, v: valueAt(s.points, hoverT) }))
                .filter((r): r is { s: ChartSeries; v: number } => r.v !== undefined)
                .sort((a, b) => a.v - b.v)
                .map(({ s, v }) => (
                  <div key={s.key} className="flex items-center gap-2 py-0.5">
                    <svg width="12" height="6" aria-hidden><line x1="1" y1="3" x2="11" y2="3" stroke={PLATFORMS[s.platform].color} strokeWidth="2" strokeLinecap="round" /></svg>
                    <span className="font-bold tabular">{formatSGD(v)}</span>
                    <span className="text-muted">{s.label}</span>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
