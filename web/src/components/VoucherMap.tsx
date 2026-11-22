'use client';

import { useMemo, useState, useTransition } from 'react';
import { addFind, confirmSpot, editSpotPath, submitSpot } from '@/app/actions';
import { sgDate } from '@/lib/claims';
import { PLATFORMS, PLATFORM_IDS } from '@/lib/platforms';
import { sortSpots, spotStatus, upcomingCampaigns, type SpotState } from '@/lib/spots';
import type { PlatformId, Spot, SpotFind } from '@/lib/types';
import { useClaims } from '@/lib/useLocal';
import { useKeepValuesForm } from '@/lib/useKeepValuesForm';
import { PlatformDot } from './ui';

const SECTION: Record<SpotState, string> = { live: 'Live now', today: 'Check today', later: 'Later today', upcoming: 'Coming up' };
const key = (id: string) => `spot:${id}`;

/** 领券地图: every place in each app where vouchers show up, sorted by what's worth checking now. */
export function VoucherMap({ spots, finds, nowIso }: { spots: Spot[]; finds: SpotFind[]; nowIso: string }) {
  const [claims, setClaims] = useClaims();
  const [platform, setPlatform] = useState<PlatformId | 'all'>('all');
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const today = sgDate(now);

  const checked = useMemo(() => new Set(spots.filter(s => claims[key(s.id)] === today).map(s => s.id)), [spots, claims, today]);
  const visible = useMemo(
    () => sortSpots(platform === 'all' ? spots : spots.filter(s => s.platform === platform), checked, now),
    [spots, platform, checked, now],
  );
  const findsBySpot = useMemo(() => {
    const m = new Map<string, SpotFind[]>();
    for (const f of finds) m.set(f.spotId, [...(m.get(f.spotId) ?? []), f]);
    return m;
  }, [finds]);

  const dueToday = spots.filter(s => spotStatus(s, now).state !== 'upcoming');
  const doneToday = dueToday.filter(s => checked.has(s.id)).length;
  const campaigns = upcomingCampaigns(now, 3);

  function toggle(id: string) {
    const next = { ...claims };
    if (checked.has(id)) delete next[key(id)];
    else next[key(id)] = sgDate(new Date());
    setClaims(next);
  }

  // Group the sorted list into sections; checked places go in their own section at the end.
  const groups: { title: string; items: Spot[] }[] = [];
  for (const s of visible) {
    const title = checked.has(s.id) ? 'Checked today' : SECTION[spotStatus(s, now).state];
    const g = groups.find(x => x.title === title);
    if (g) g.items.push(s);
    else groups.push({ title, items: [s] });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="card p-4">
        <div className="text-lg font-bold tabular">{doneToday} / {dueToday.length} places checked today</div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          <div className="h-full rounded-full bg-good transition-all" style={{ width: `${dueToday.length ? (doneToday / dueToday.length) * 100 : 100}%` }} />
        </div>
        <div className="mt-2 text-xs text-muted">
          Coming up: {campaigns.map(c => `${c.name} (${c.date.slice(8)}/${c.date.slice(5, 7)})`).join(' · ')}
        </div>
      </div>

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4" role="group" aria-label="Filter by app">
        {(['all', ...PLATFORM_IDS] as const).map(p => (
          <button key={p} type="button" aria-pressed={platform === p} onClick={() => setPlatform(p)}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink-2 aria-pressed:border-btn aria-pressed:bg-btn aria-pressed:text-btn-ink">
            {p !== 'all' && <PlatformDot platform={p} size={6} />}
            {p === 'all' ? 'All apps' : PLATFORMS[p].name}
          </button>
        ))}
      </div>

      {groups.map(g => (
        <section key={g.title}>
          <h2 className={`mb-2 text-base font-bold ${g.title === 'Live now' ? 'text-good' : ''}`}>{g.title === 'Live now' ? '● ' : ''}{g.title}</h2>
          <ul className="card divide-y divide-line overflow-hidden">
            {g.items.map(s => (
              <SpotRow key={s.id} spot={s} now={now} checked={checked.has(s.id)} finds={findsBySpot.get(s.id) ?? []} onToggle={() => toggle(s.id)} />
            ))}
          </ul>
        </section>
      ))}

      <AddSpot />
    </div>
  );
}

function SpotRow({ spot: s, now, checked, finds, onToggle }: {
  spot: Spot; now: Date; checked: boolean; finds: SpotFind[]; onToggle: () => void;
}) {
  const status = spotStatus(s, now);
  return (
    <li className="flex gap-3 px-4 py-3">
      <button type="button" aria-pressed={checked} aria-label={checked ? 'Checked today, tap to undo' : 'Mark as checked today'} onClick={onToggle}
        className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-sm font-bold ${checked ? 'border-good bg-good text-white' : 'border-line text-transparent hover:border-ink-2'}`}>
        ✓
      </button>
      <div className={`min-w-0 flex-1 ${checked ? 'opacity-50' : ''}`}>
        <div className="flex items-center gap-1.5 text-xs text-muted">
          <PlatformDot platform={s.platform} size={6} />
          {PLATFORMS[s.platform].name} · <span className={status.state === 'live' ? 'font-semibold text-good' : ''}>{status.label}</span>
        </div>
        <div className="mt-0.5 font-bold">{s.name}</div>
        <div className="text-sm text-ink-2">{s.path}</div>
        {finds.length > 0 && (
          <div className="mt-1 text-xs text-ink-2">🔥 {finds.length} found today: <span className="text-ink">{finds[0].note}</span></div>
        )}
        <SpotDetails spot={s} finds={finds} />
      </div>
      <a href={s.url ?? PLATFORMS[s.platform].home} target="_blank" rel="noopener noreferrer" className="btn-ghost shrink-0 self-start min-h-8! px-3! text-xs!">Open ↗</a>
    </li>
  );
}

function SpotDetails({ spot: s, finds }: { spot: Spot; finds: SpotFind[] }) {
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [path, setPath] = useState(s.path);
  const [find, setFind] = useState('');
  const [error, setError] = useState<string>();

  const run = (fn: () => Promise<{ error?: string } | void>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setError(r && 'error' in r ? r.error : undefined);
      if (!(r && r.error)) after?.();
    });

  return (
    <details className="mt-1 text-xs">
      <summary className="cursor-pointer text-ink-2 hover:underline">
        {s.what || 'Details'} · {s.okVotes ? `${s.okVotes} say path is right` : s.source === 'sample' ? 'path not checked yet' : 'new'}
      </summary>
      <div className="mt-2 flex flex-col gap-2">
        {finds.length > 1 && (
          <ul className="list-disc pl-4 text-ink-2">{finds.slice(0, 5).map(f => <li key={f.id}>{f.note}</li>)}</ul>
        )}
        <div className="flex gap-1.5">
          <input className="field min-h-9! flex-1 py-1! text-sm!" maxLength={120} placeholder="Found something? e.g. S$5 off min S$40"
            value={find} onChange={e => setFind(e.target.value)} aria-label="What you found here today" />
          <button type="button" className="btn-ghost min-h-9!" disabled={pending || !find.trim()} onClick={() => run(() => addFind(s.id, find), () => setFind(''))}>Post</button>
        </div>
        {editing ? (
          <div className="flex gap-1.5">
            <input className="field min-h-9! flex-1 py-1! text-sm!" maxLength={200} value={path} onChange={e => setPath(e.target.value)} aria-label="Correct tap path" />
            <button type="button" className="btn min-h-9! px-3!" disabled={pending} onClick={() => run(() => editSpotPath(s.id, path), () => setEditing(false))}>Save</button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className="chip hover:bg-line" disabled={pending} onClick={() => run(() => confirmSpot(s.id))}>✓ Path is right{s.okVotes ? ` · ${s.okVotes}` : ''}</button>
            <button type="button" className="chip hover:bg-line" onClick={() => setEditing(true)}>✎ Path is wrong, fix it</button>
          </div>
        )}
        {error && <p className="font-semibold text-bad" role="alert">{error}</p>}
      </div>
    </details>
  );
}

function AddSpot() {
  const { state, pending, onSubmit } = useKeepValuesForm(submitSpot);
  const [schedule, setSchedule] = useState('daily');
  return (
    <details className="card overflow-hidden">
      <summary className="cursor-pointer px-4 py-3 font-semibold">+ Add a place we&apos;re missing</summary>
      <form method="post" onSubmit={onSubmit} className="flex flex-col gap-3 border-t border-line p-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="s-platform">App</label>
            <select id="s-platform" name="platform" className="field">{PLATFORM_IDS.map(p => <option key={p} value={p}>{PLATFORMS[p].name}</option>)}</select>
          </div>
          <div>
            <label className="label" htmlFor="s-schedule">When</label>
            <select id="s-schedule" name="schedule" className="field" value={schedule} onChange={e => setSchedule(e.target.value)}>
              <option value="daily">Every day</option>
              <option value="window">Certain hours</option>
              <option value="dates">Certain dates</option>
              <option value="anytime">Any time</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="s-name">Name</label>
          <input id="s-name" name="name" className="field" maxLength={60} required placeholder="Shopee Live" />
        </div>
        <div>
          <label className="label" htmlFor="s-path">How to get there in the app</label>
          <input id="s-path" name="path" className="field" maxLength={200} required placeholder="Live tab → open a stream → voucher bar" />
        </div>
        {schedule === 'window' && (
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label" htmlFor="s-start">From hour (0–24)</label><input id="s-start" name="startHour" inputMode="numeric" className="field" placeholder="20" /></div>
            <div><label className="label" htmlFor="s-end">To hour</label><input id="s-end" name="endHour" inputMode="numeric" className="field" placeholder="22" /></div>
          </div>
        )}
        {schedule === 'dates' && (
          <div><label className="label" htmlFor="s-days">Days of month</label><input id="s-days" name="days" className="field" placeholder='25,26,27 or "double"' /></div>
        )}
        <div>
          <label className="label" htmlFor="s-what">What you usually get</label>
          <input id="s-what" name="what" className="field" maxLength={120} placeholder="Stream-only vouchers" />
        </div>
        {state.error && <p className="text-sm font-semibold text-bad" role="alert">{state.error}</p>}
        <button type="submit" className="btn self-start" disabled={pending}>{pending ? 'Adding…' : 'Add place'}</button>
      </form>
    </details>
  );
}
