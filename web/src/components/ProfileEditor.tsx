'use client';

import { CARDS, PLATFORMS, PLATFORM_IDS } from '@/lib/platforms';
import { toggle, useClaims, useProfile } from '@/lib/useLocal';

export function ProfileEditor() {
  const [profile, setProfile] = useProfile();
  const [claims, setClaims] = useClaims();
  const claimedCount = Object.keys(claims).length;

  return (
    <div className="flex flex-col gap-4">
      <section className="card p-4">
        <h2 className="font-bold">Cards and wallets you pay with</h2>
        <p className="mt-1 text-sm text-ink-2">Card promos count toward your price only when you have that card.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {CARDS.map(c => (
            <label key={c.id} className="flex min-h-11 items-center gap-3 rounded-xl border border-line px-3 has-checked:border-ink has-checked:bg-surface-2">
              <input type="checkbox" className="h-4 w-4" checked={profile.cards.includes(c.id)}
                onChange={() => setProfile({ ...profile, cards: toggle(profile.cards, c.id) })} />
              <span className="text-sm font-medium">{c.name}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="card p-4">
        <h2 className="font-bold">Platforms where you&apos;re a new user</h2>
        <p className="mt-1 text-sm text-ink-2">New-user vouchers are often the biggest. Tick the apps you&apos;ve never ordered from.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {PLATFORM_IDS.map(p => (
            <label key={p} className="flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 has-checked:border-ink has-checked:bg-surface-2">
              <input type="checkbox" className="h-4 w-4" checked={profile.newUserOn.includes(p)}
                onChange={() => setProfile({ ...profile, newUserOn: toggle(profile.newUserOn, p) })} />
              <span className="text-sm font-medium">{PLATFORMS[p].name}</span>
            </label>
          ))}
        </div>
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="font-bold">Claimed vouchers</h2>
          <p className="text-sm text-ink-2">{claimedCount} ticked off on this device.</p>
        </div>
        <button type="button" className="btn-ghost" disabled={!claimedCount} onClick={() => setClaims({})}>Clear ticks</button>
      </section>

      <p className="text-xs text-muted">
        All of this is stored only in this browser. WhereBuy has no accounts and never asks for your Shopee, Lazada or bank
        login.
      </p>
    </div>
  );
}
