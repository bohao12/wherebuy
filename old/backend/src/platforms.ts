export const platforms = [
  { id: 'shopee', name: 'Shopee Singapore', icon: '🟠', webSupported: true, enabled: true,
    description: 'Experimental discovery of visible vouchers; app and account offers may be missing.',
    domain: 'shopee.sg', homeUrl: 'https://shopee.sg/' },
  { id: 'lazada', name: 'Lazada Singapore', icon: '🔵', webSupported: true, enabled: true,
    description: 'Experimental discovery of visible vouchers; eligibility needs checkout verification.',
    domain: 'lazada.sg', homeUrl: 'https://www.lazada.sg/' },
  { id: 'jd', name: 'JD.com (paused)', icon: '🔴', webSupported: true, enabled: false,
    description: 'Legacy prototype retained; not validated.', domain: 'jd.com', homeUrl: 'https://www.jd.com/' },
  { id: 'taobao', name: 'Taobao (paused)', icon: '🟠', webSupported: true, enabled: false,
    description: 'Legacy prototype retained; not validated.', domain: 'taobao.com', homeUrl: 'https://www.taobao.com/' },
  { id: 'pdd', name: 'Pinduoduo (paused)', icon: '🟡', webSupported: false, enabled: false,
    description: 'Legacy prototype retained; not validated.', domain: 'pinduoduo.com', homeUrl: 'https://www.pinduoduo.com/' },
] as const;

export type SingaporePlatform = 'shopee' | 'lazada';

export function requirePlatform(value: unknown): SingaporePlatform {
  if (value !== 'shopee' && value !== 'lazada') {
    throw new Error('Choose Shopee or Lazada. Chinese platforms are paused.');
  }
  return value;
}

export function isDomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

export function validateTargetUrl(platform: SingaporePlatform, value: unknown): string {
  if (typeof value !== 'string' || value.length > 2048) throw new Error('Enter a valid platform URL.');
  let url: URL;
  try { url = new URL(value); } catch { throw new Error('Enter a full HTTPS platform URL.'); }
  const domain = platforms.find(p => p.id === platform)!.domain;
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !isDomain(url.hostname, domain)) {
    throw new Error(`Use an HTTPS ${domain} URL without credentials or a custom port. Expand shortened links first.`);
  }
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|spm$|sp_atk$|xptdk$)/i.test(key)) url.searchParams.delete(key);
  }
  return url.href;
}
