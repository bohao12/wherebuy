import type { PlatformId } from './types';

export type ParsedLink =
  | { platform: PlatformId; externalId: string }
  | { platform: PlatformId; shortLink: true };

/** Share-link hosts that redirect to a product page. Reading them needs opening the link. */
const SHORT_HOSTS: Record<string, PlatformId> = {
  'shp.ee': 'shopee',
  's.shopee.sg': 'shopee',
  's.lazada.sg': 'lazada',
  'c.lazada.sg': 'lazada',
  'amzn.to': 'amazon',
  'a.co': 'amazon',
  'm.tb.cn': 'taobao',
};

function hostIs(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/**
 * Works out which platform and product a pasted link points to, using only the URL.
 * Nothing is fetched, so it works even where a platform blocks automated visitors.
 */
export function parseProductLink(text: string): ParsedLink | null {
  const match = text.match(/https?:\/\/[^\s"'<>]+/i);
  if (!match) return null;
  let url: URL;
  try {
    url = new URL(match[0]);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const path = decodeURIComponent(url.pathname);

  const short = SHORT_HOSTS[host];
  if (short) return { platform: short, shortLink: true };

  if (hostIs(host, 'shopee.sg')) {
    const m = path.match(/-i\.(\d+)\.(\d+)/) ?? path.match(/\/product\/(\d+)\/(\d+)/);
    return m ? { platform: 'shopee', externalId: `${m[1]}.${m[2]}` } : null;
  }
  if (hostIs(host, 'lazada.sg')) {
    const m = path.match(/-i(\d+)(?:-s\d+)?\.html/);
    return m ? { platform: 'lazada', externalId: m[1] } : null;
  }
  if (hostIs(host, 'amazon.sg')) {
    const m = path.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:[/?]|$)/i);
    return m ? { platform: 'amazon', externalId: m[1].toUpperCase() } : null;
  }
  if (hostIs(host, 'taobao.com') || hostIs(host, 'tmall.com')) {
    const id = url.searchParams.get('id') ?? path.match(/\/item\/(\d+)/)?.[1];
    return id && /^\d+$/.test(id) ? { platform: 'taobao', externalId: id } : null;
  }
  if (hostIs(host, 'qoo10.sg')) {
    const m = path.match(/\/(?:item\/[^/]+|g)\/(\d+)/);
    return m ? { platform: 'qoo10', externalId: m[1] } : null;
  }
  return null;
}

const PLATFORM_DOMAINS: [string, PlatformId][] = [
  ['shopee.sg', 'shopee'], ['lazada.sg', 'lazada'], ['amazon.sg', 'amazon'],
  ['taobao.com', 'taobao'], ['tmall.com', 'taobao'], ['qoo10.sg', 'qoo10'],
];

/** Which platform an https link belongs to, or null. Used before storing or showing a user-submitted link. */
export function isPlatformUrl(text: string): PlatformId | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  const host = url.hostname.toLowerCase();
  if (SHORT_HOSTS[host]) return SHORT_HOSTS[host];
  return PLATFORM_DOMAINS.find(([domain]) => hostIs(host, domain))?.[1] ?? null;
}
