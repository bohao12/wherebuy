'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { PlatformId, ShopperProfile } from './types';

// Per-device preferences. Kept in localStorage: no account needed, nothing leaves the phone.
// Storage can be unavailable (private mode, blocked site data), so every access is guarded.

const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener('storage', cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('storage', cb);
  };
}

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage blocked: the change lives until reload */
  }
  listeners.forEach(l => l());
}

function useStored<T>(key: string, fallback: T): [T, (next: T) => void, boolean] {
  const raw = useSyncExternalStore(subscribe, () => readRaw(key), () => null);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const value = useMemo<T>(() => {
    if (raw === null) return fallback;
    try {
      return { ...fallback, ...JSON.parse(raw) } as T;
    } catch {
      return fallback;
    }
    // fallback is a constant per call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw]);
  const set = useCallback((next: T) => writeRaw(key, JSON.stringify(next)), [key]);
  return [value, set, hydrated];
}

const DEFAULT_PROFILE: ShopperProfile = { cards: [], newUserOn: [] };

export function useProfile() {
  return useStored<ShopperProfile>('wb.profile', DEFAULT_PROFILE);
}

/** voucherId → SG date the shopper ticked it off. */
export type ClaimMap = Record<string, string>;
const NO_CLAIMS: ClaimMap = {};

export function useClaims() {
  return useStored<ClaimMap>('wb.claims', NO_CLAIMS);
}

export function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter(x => x !== item) : [...list, item];
}

export type { PlatformId };
