'use server';

import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { refresh } from 'next/cache';
import { z } from 'zod';
import { getRepo } from '@/lib/server';
import { isPlatformUrl, parseProductLink } from '@/lib/links';
import { parseDollars } from '@/lib/money';
import { MAX_PROOF_BYTES, detectImageType, saveProof } from '@/lib/proof';
import { CARDS, PLATFORM_IDS, PLATFORMS } from '@/lib/platforms';
import type { PlatformId } from '@/lib/types';

export interface FormState {
  error?: string;
}

const platform = z.enum(PLATFORM_IDS as [string, ...string[]]);
const text = (max: number) => z.string().trim().max(max);
const dollars = z.string().transform((s, ctx) => {
  const c = parseDollars(s);
  if (c === null || c > 10_000_000) {
    ctx.addIssue({ code: 'custom', message: 'Enter an amount like 12.90' });
    return z.NEVER;
  }
  return c;
});
const optionalDollars = z.string().optional().transform(s => (s?.trim() ? parseDollars(s) ?? undefined : undefined));

function firstError(e: z.ZodError): string {
  const issue = e.issues[0];
  const field = issue?.path.join('.');
  return field ? `${field}: ${issue.message}` : issue?.message ?? 'Please check the form.';
}

/** Anonymous id so each browser gets one vote per item. Not an account. */
async function voterId(): Promise<string> {
  const jar = await cookies();
  let id = jar.get('wb_voter')?.value;
  if (!id) {
    id = randomUUID();
    jar.set('wb_voter', id, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 });
  }
  return id;
}

type ReadLink = { platform: PlatformId; externalId: string; url: string } | { error: string };

/** Validates a pasted product link: supported platform, full (not share) link, https. */
function readLink(raw: string): ReadLink {
  const link = parseProductLink(raw);
  if (!link) return { error: 'That link is not a Shopee, Lazada, Amazon.sg, Taobao or Qoo10 product page.' };
  if ('shortLink' in link) {
    return { error: 'Share links (like shp.ee/…) hide the product id. Open the link, then copy the full address from the browser.' };
  }
  const url = raw.match(/https?:\/\/[^\s"'<>]+/i)?.[0] ?? '';
  if (!isPlatformUrl(url)) return { error: 'Only https links to the platform itself are accepted.' };
  return { platform: link.platform, externalId: link.externalId, url };
}

const reportSchema = z.object({
  productId: text(80).optional(),
  platform: platform.optional(),
  link: text(2000).optional(),
  productName: text(120).optional(),
  sellerName: text(60).optional(),
  paid: dollars,
  listed: optionalDollars,
  howNote: text(240).min(3, 'Say briefly which vouchers or promos you used'),
  nickname: text(30),
});

/**
 * Posts "I paid X". Either for a listed product (productId + platform), or from a pasted product
 * link, which finds the product or adds it (with the listed price) so nobody has to add it first.
 */
export async function submitReport(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = reportSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const d = parsed.data;
  const proof = form.get('proof');
  if (!(proof instanceof File) || proof.size === 0) {
    return { error: 'Add a screenshot of your checkout or order showing the final price.' };
  }
  if (proof.size > MAX_PROOF_BYTES) return { error: 'The screenshot is too large (max 3 MB).' };
  const proofBytes = new Uint8Array(await proof.arrayBuffer());
  if (!detectImageType(proofBytes)) return { error: 'The screenshot must be a PNG, JPEG or WebP image.' };
  const repo = getRepo();
  const now = new Date();
  let productId = d.productId || undefined;
  let where = d.platform as PlatformId | undefined;

  if (productId) {
    if (!repo.getProduct(productId)) return { error: 'That product no longer exists.' };
    if (!where) return { error: 'Choose where you bought it.' };
  } else {
    if (!d.link) return { error: 'Choose a product, or paste the link of what you bought.' };
    const link = readLink(d.link);
    if ('error' in link) return { error: link.error };
    where = link.platform;
    productId = repo.findByLink(link.platform, link.externalId)?.id;
    if (!productId) {
      const name = d.productName ?? '';
      if (name.length < 3) return { error: 'This item is new here. Give it a name (at least 3 characters).' };
      productId = repo.addListing({
        productName: name, platform: link.platform, externalId: link.externalId, url: link.url,
        sellerName: d.sellerName || 'Unknown shop', isMall: false, priceCents: d.listed ?? d.paid, shippingCents: 0,
      }, now);
    }
  }

  const saved = saveProof(proofBytes);
  if ('error' in saved) return { error: saved.error };
  repo.addReport({
    productId, platform: where, paidCents: d.paid, listedCents: d.listed,
    howNote: d.howNote, nickname: d.nickname || 'anonymous', proofId: saved.id,
  }, now);
  redirect(`/p/${encodeURIComponent(productId)}?thanks=report#reports`);
}

const listingSchema = z.object({
  link: text(2000).min(1, 'Paste the product link'),
  productId: text(80).optional(),
  productName: text(120),
  sellerName: text(60).min(1, 'Add the shop name'),
  isMall: z.string().optional(),
  price: dollars,
  shipping: optionalDollars,
});

export async function submitListing(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = listingSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const d = parsed.data;
  const link = readLink(d.link);
  if ('error' in link) return { error: link.error };
  const { url } = link;
  const repo = getRepo();
  const productId = d.productId && repo.getProduct(d.productId) ? d.productId : undefined;
  if (!productId && d.productName.length < 3) return { error: 'Give the product a name (at least 3 characters).' };
  const id = repo.addListing({
    productId, productName: d.productName, platform: link.platform, externalId: link.externalId, url,
    sellerName: d.sellerName, isMall: d.isMall === 'on', priceCents: d.price, shippingCents: d.shipping ?? 0,
  }, new Date());
  redirect(`/p/${encodeURIComponent(id)}?thanks=listing`);
}

const voucherSchema = z.object({
  platform,
  title: text(80).min(3),
  slot: z.enum(['shop', 'platform', 'payment', 'shipping', 'cashback']),
  kind: z.enum(['fixed', 'percent']),
  value: z.string().trim().min(1, 'Add the discount amount'),
  cap: optionalDollars,
  minSpend: optionalDollars,
  mallOnly: z.string().optional(),
  newUserOnly: z.string().optional(),
  resetsDaily: z.string().optional(),
  cardId: z.string().optional(),
  endsOn: z.string().optional(),
  claimUrl: text(2000).optional(),
  claimSteps: text(240).min(5, 'Say where to find it in the app'),
});

export async function submitVoucher(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = voucherSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const d = parsed.data;
  let amountCents: number | undefined;
  let percentBps: number | undefined;
  if (d.kind === 'percent') {
    const pct = Number(d.value.replace('%', ''));
    if (!(pct > 0 && pct <= 100)) return { error: 'Percent must be between 1 and 100.' };
    percentBps = Math.round(pct * 100);
  } else {
    const c = parseDollars(d.value);
    if (!c) return { error: 'Enter the amount off, like 5 or 12.50' };
    amountCents = c;
  }
  const claimUrl = d.claimUrl?.trim() || PLATFORMS[d.platform as keyof typeof PLATFORMS].home;
  if (isPlatformUrl(claimUrl) !== d.platform) return { error: `The claim link must be a ${PLATFORMS[d.platform as keyof typeof PLATFORMS].name} https link.` };
  const card = CARDS.find(c => c.id === d.cardId)?.id;
  if (d.slot === 'payment' && !card) return { error: 'Pick which card or wallet the promo is for.' };
  let endsAt: string | undefined;
  if (d.endsOn) {
    const end = new Date(`${d.endsOn}T23:59:59+08:00`);
    if (Number.isNaN(end.getTime()) || end < new Date()) return { error: 'The end date must be today or later.' };
    endsAt = end.toISOString();
  }
  getRepo().addVoucher({
    platform: d.platform as never, title: d.title, slot: d.slot, kind: d.kind, amountCents, percentBps,
    capCents: d.cap, minSpendCents: d.minSpend ?? 0, mallOnly: d.mallOnly === 'on', newUserOnly: d.newUserOnly === 'on',
    cardId: d.slot === 'payment' ? card : undefined, endsAt, resetsDaily: d.resetsDaily === 'on', claimUrl,
    claimSteps: d.claimSteps, needsClaim: d.slot !== 'payment' && d.slot !== 'cashback',
  }, new Date());
  redirect('/vouchers?thanks=voucher');
}

export async function voteVoucher(voucherId: string, value: 'works' | 'expired'): Promise<void> {
  if (typeof voucherId !== 'string' || !['works', 'expired'].includes(value)) return;
  const repo = getRepo();
  if (!repo.getVoucher(voucherId)) return;
  repo.voteVoucher(voucherId, await voterId(), value, new Date());
  refresh();
}

export async function markReportHelpful(reportId: string): Promise<void> {
  if (typeof reportId !== 'string' || reportId.length > 80) return;
  getRepo().voteReportHelpful(reportId, await voterId(), new Date());
  refresh();
}

// ---- Voucher places (活动入口) ----

const pathText = z.string().trim().min(3, 'Path is too short').max(200);

/** Fix a place's tap path (wiki-style; old paths are kept). */
export async function editSpotPath(spotId: string, path: string): Promise<FormState> {
  const p = pathText.safeParse(path);
  if (!p.success) return { error: firstError(p.error) };
  const repo = getRepo();
  if (typeof spotId !== 'string' || !repo.getSpot(spotId)) return { error: 'That place no longer exists.' };
  repo.editSpotPath(spotId, p.data, await voterId(), new Date());
  refresh();
  return {};
}

export async function confirmSpot(spotId: string): Promise<void> {
  const repo = getRepo();
  if (typeof spotId !== 'string' || !repo.getSpot(spotId)) return;
  repo.confirmSpot(spotId, await voterId(), new Date());
  refresh();
}

/** "Found S$5 off here today". */
export async function addFind(spotId: string, note: string): Promise<FormState> {
  const n = z.string().trim().min(2, 'Say what you found').max(120).safeParse(note);
  if (!n.success) return { error: firstError(n.error) };
  const repo = getRepo();
  if (typeof spotId !== 'string' || !repo.getSpot(spotId)) return { error: 'That place no longer exists.' };
  repo.addFind(spotId, n.data, new Date());
  refresh();
  return {};
}

const hour = z.string().optional().transform(s => (s?.trim() ? Number(s) : undefined))
  .refine(h => h === undefined || (Number.isInteger(h) && h >= 0 && h <= 24), 'Hours are 0 to 24');

const spotSchema = z.object({
  platform,
  name: text(60).min(3, 'Name the place'),
  path: pathText,
  what: text(120),
  schedule: z.enum(['daily', 'window', 'dates', 'anytime']),
  startHour: hour,
  endHour: hour,
  days: z.string().trim().optional()
    .refine(d => !d || d === 'double' || (/^\d{1,2}(,\s*\d{1,2})*$/.test(d) && d.split(',').every(x => +x >= 1 && +x <= 31)),
      'Days look like "25,26,27" or "double"'),
  url: text(2000).optional(),
});

export async function submitSpot(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = spotSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const d = parsed.data;
  if (d.schedule === 'window' && (d.startHour === undefined || d.endHour === undefined || d.startHour >= d.endHour)) {
    return { error: 'Give a start and end hour, like 20 and 22 for 8–10pm.' };
  }
  if (d.schedule === 'dates' && !d.days) return { error: 'Give the days, like "25,26,27" or "double".' };
  const url = d.url?.trim() || undefined;
  if (url && isPlatformUrl(url) !== d.platform) return { error: `The link must be a ${PLATFORMS[d.platform as PlatformId].name} https link.` };
  getRepo().addSpot({
    platform: d.platform as PlatformId, name: d.name, path: d.path, what: d.what, schedule: d.schedule,
    startHour: d.startHour, endHour: d.endHour, days: d.days?.replace(/\s/g, '') || undefined,
    url: url ?? PLATFORMS[d.platform as PlatformId].home,
  }, new Date());
  redirect('/vouchers?thanks=spot');
}
