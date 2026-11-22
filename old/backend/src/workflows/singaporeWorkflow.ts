import type { BrowserContext, Page } from 'playwright';
import type { BrowserManager, SessionCookie } from '../services/browserManager';
import type { VoucherObservation } from '../models/voucher';
import { isDomain, validateTargetUrl, type SingaporePlatform } from '../platforms';
import type { ScanCoverage, ScanOptions } from '../utils/taskManager';
import { VoucherAgent } from '../services/voucherAgent';
import { attachDemoPricing } from '../services/demoPricing';
import { hasVerificationMessage } from '../utils/verification';

export interface DiscoveryContext {
  targetUrl: string;
  cookies?: SessionCookie[];
  options: ScanOptions;
  signal: AbortSignal;
  onLog: (message: string, level?: 'info' | 'warn' | 'error') => void;
  onScreenshot: (screenshot: string) => void;
  onCouponFound: (coupon: VoucherObservation) => void;
}

export const demoHtml = `<!doctype html><html lang="en"><head><title>WhereBuy demo</title></head>
<body style="font:20px sans-serif;background:#17171b;color:white;padding:32px">
<h1>WhereBuy demo — fictional vouchers</h1><p>No real vouchers are claimed or redeemed.</p>
<article class="voucher-card" data-voucher-id="demo-shop"><h2>Shop voucher: S$5 off</h2><p>Min. spend S$40. Voucher code: DEMO5</p><button onclick="this.textContent='Claimed';this.disabled=true">Collect</button></article>
<article class="coupon-card" data-voucher-id="demo-platform"><h2>Platform voucher: 10% off</h2><p>Min spend S$60. Capped at S$12</p><button onclick="this.textContent='Claimed';this.disabled=true">Claim</button></article>
<article class="voucher-card" data-voucher-id="demo-shipping"><h2>Free shipping voucher</h2><p>Min spend S$20. Eligible items only.</p><button onclick="this.textContent='Collected';this.disabled=true">Collect</button></article>
<article class="voucher-card" hidden>Coupon S$999 off Collect</article>
</body></html>`;

/** DOM candidates are deliberately conservative. Selectors are experimental, not a site contract. */
export async function extractVoucherTexts(page: Page, selectors: string[]): Promise<string[]> {
  return page.evaluate((selector) => {
    // Keep named functions outside serialized callbacks: tsx injects a __name helper
    // for them, which is not present inside the browser's execution context.
    const vocabulary = /\b(voucher|coupon|claim|collect|redeem)\b/i;
    const benefit = /(?:S\$|SGD|\$)\s*\d|\d\s*%|free shipping|shipping (?:voucher|discount)/i;
    const candidates = new Set<HTMLElement>();
    for (const el of document.querySelectorAll<HTMLElement>(selector)) candidates.add(el);
    for (const button of document.querySelectorAll<HTMLElement>('button, [role="button"]')) {
      if (!/^(claim|collect|redeem)(?: now)?$/i.test(button.innerText.trim())) continue;
      let el = button.parentElement;
      for (let depth = 0; el && depth < 4; depth++, el = el.parentElement) {
        const text = el.innerText.replace(/\s+/g, ' ').trim();
        if (text.length <= 1200 && vocabulary.test(text) && benefit.test(text)) { candidates.add(el); break; }
      }
    }
    const cards = [...candidates].filter(el => {
      const text = el.innerText.replace(/\s+/g, ' ').trim();
      const style = getComputedStyle(el);
      return el.getClientRects().length > 0 && style.visibility !== 'hidden' && style.display !== 'none' &&
        text.length <= 1200 && vocabulary.test(text) && benefit.test(text);
    });
    // Prefer the smallest matching card, avoiding aggregate sections and duplicate nested wrappers.
    return [...new Set(cards.filter(el => !cards.some(other => other !== el && el.contains(other)))
      .map(el => el.innerText.replace(/\s+/g, ' ').trim()))].slice(0, 100);
  }, selectors.join(','));
}

export async function detectBarrier(page: Page): Promise<ScanCoverage['stopReason'] | undefined> {
  const url = new URL(page.url());
  const text = (await page.locator('body').innerText()).slice(0, 16000);
  if (/\/checkout|\/payment|\/place-order/i.test(url.pathname)) return 'checkout_blocked';
  if (/captcha|verify\/|security-verification/i.test(url.pathname) ||
      hasVerificationMessage(text)) return 'verification_required';
  if (/access denied|request blocked|too many requests/i.test(text)) return 'access_denied';
  if (/\/login|\/sign-?in|\/buyer\/login/i.test(url.pathname) ||
      await page.locator('input[type="password"]:visible').count() > 0) return 'login_required';
  return undefined;
}

export class SingaporeWorkflow {
  constructor(private browserManager: BrowserManager, private platform: SingaporePlatform,
    private cardSelectors: string[]) {}

  async execute(ctx: DiscoveryContext): Promise<ScanCoverage> {
    let context: BrowserContext | undefined;
    let closing: Promise<void> | undefined;
    const coverage: ScanCoverage = { visitedUrls: [], observations: 0, stopReason: 'exhausted_visible_links', complete: false };
    const seen = new Set<string>();
    const agent = new VoucherAgent();
    const closeContext = () => {
      if (context) closing ??= context.close().catch(() => {});
      return closing;
    };
    const cancel = () => { void closeContext(); };
    ctx.signal.addEventListener('abort', cancel, { once: true });
    try {
      ctx.signal.throwIfAborted();
      context = await this.browserManager.createContext(this.platform, ctx.options.demo ? [] : ctx.cookies);
      ctx.signal.throwIfAborted();
      context.setDefaultTimeout(5000);
      const page = await context.newPage();
      const resources = this.platform === 'shopee'
        ? ['shopee.sg', 'shopeemobile.com', 'susercontent.com', 'shopeeusercontent.com']
        : ['lazada.sg', 'slatic.net', 'lazcdn.com', 'alicdn.com'];
      // Check every request, including redirects. Only platform-owned resources are allowed.
      await context.route('**/*', async route => {
        const request = route.request();
        let url: URL;
        try { url = new URL(request.url()); } catch { return route.abort(); }
        if (ctx.options.demo || url.protocol !== 'https:' || url.port || url.username || url.password) return route.abort();
        if (/\/(?:checkout|payment|place[-_]?order|order\/create|wallet\/topup)(?:[/?]|$)/i.test(url.pathname)) return route.abort();
        if (request.isNavigationRequest()) {
          try { validateTargetUrl(this.platform, url.href); } catch { return route.abort(); }
          if (/\/checkout|\/payment|\/place-order/i.test(url.pathname)) return route.abort();
        } else if (!resources.some(domain => isDomain(url.hostname, domain))) return route.abort();
        return route.continue();
      });
      page.on('dialog', dialog => { void dialog.dismiss().catch(() => {}); });
      context.on('page', popup => { if (popup !== page) void popup.close().catch(() => {}); });
      const queue = [ctx.targetUrl];
      const scheduled = new Set(queue);
      ctx.onLog(ctx.options.demo ? 'DEMO: fictional offers; no shopping site is contacted.' :
        ctx.options.autoClaim ? 'Claim mode: observe each card, act once, verify the same voucher. Coverage remains partial.' :
        'Discovery mode: reading visible vouchers without claiming.');

      while (queue.length && coverage.visitedUrls.length < ctx.options.maxPages) {
        ctx.signal.throwIfAborted();
        const url = queue.shift()!;
        if (ctx.options.demo) await page.setContent(demoHtml);
        else {
          const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
          if (response && [401, 403, 429].includes(response.status())) {
            coverage.stopReason = response.status() === 401 ? 'login_required' : 'access_denied';
            coverage.visitedUrls.push(page.url());
            break;
          }
          if (response && response.status() >= 400) throw new Error(`Platform page returned HTTP ${response.status()}.`);
          validateTargetUrl(this.platform, page.url());
          await page.waitForTimeout(1500);
        }
        const sourceUrl = ctx.options.demo ? url : validateTargetUrl(this.platform, page.url());
        coverage.visitedUrls.push(sourceUrl);
        ctx.onLog(`Scanning ${sourceUrl}`);
        for (let scroll = 0; scroll <= ctx.options.maxScrolls; scroll++) {
          ctx.signal.throwIfAborted();
          if (!ctx.options.demo) {
            const barrier = await detectBarrier(page);
            if (barrier) { coverage.stopReason = barrier; break; }
          }
          const stopped = await agent.scan(page, {
            platform: this.platform, sourceUrl, selectors: this.cardSelectors, demo: ctx.options.demo,
            signal: ctx.signal, maxActions: ctx.options.maxActions ?? 20, autoClaim: ctx.options.autoClaim === true,
            checkBarrier: () => ctx.options.demo ? Promise.resolve(undefined) : detectBarrier(page),
            onLog: ctx.onLog,
            onVoucher: voucher => {
              const key = voucher.fingerprint!;
              if (!seen.has(key)) { if (seen.size >= 500) return; seen.add(key); coverage.observations++; }
              ctx.onCouponFound(attachDemoPricing(voucher));
            },
          });
          coverage.actions = agent.actions;
          if (stopped) { coverage.stopReason = stopped as ScanCoverage['stopReason']; break; }
          if (await agent.openVoucherPanel(page, sourceUrl, ctx.signal, ctx.options.maxActions ?? 20)) {
            // Re-observe newly opened panels before scrolling away.
            scroll--;
            continue;
          }
          if (scroll === ctx.options.maxScrolls || ctx.options.demo) break;
          await page.evaluate(() => window.scrollBy(0, 600));
          await page.waitForTimeout(700);
        }
        ctx.signal.throwIfAborted();
        ctx.onScreenshot(await this.browserManager.captureScreenshot(page));
        if (!['exhausted_visible_links', 'page_limit'].includes(coverage.stopReason)) break;
        if (ctx.options.demo) break;
        // Bounded breadth-first exploration; each page is scanned before another is visited.
        const links = await page.locator('a[href]').evaluateAll(anchors => anchors
          .filter(a => /voucher|coupon/i.test(a.textContent || '') && (a as HTMLElement).getClientRects().length > 0)
          .map(a => (a as HTMLAnchorElement).href).slice(0, 50));
        for (const link of links) {
          try {
            const next = validateTargetUrl(this.platform, link);
            if (!scheduled.has(next) && scheduled.size < 50) { scheduled.add(next); queue.push(next); }
          } catch { /* Cross-platform and shortened links are not followed. */ }
        }
      }
      if (queue.length && coverage.stopReason === 'exhausted_visible_links') coverage.stopReason = 'page_limit';
      ctx.onLog(`Scan ended: ${coverage.stopReason}. ${coverage.observations} observations; coverage is partial.`,
        coverage.observations ? 'info' : 'warn');
      return coverage;
    } finally {
      ctx.signal.removeEventListener('abort', cancel);
      await closeContext();
    }
  }
}
