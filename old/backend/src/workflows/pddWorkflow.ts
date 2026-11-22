/**
 * PDD (拼多多 / Pinduoduo) Workflow
 *
 * Platform-specific automation for Pinduoduo coupon collection.
 *
 * Key challenges:
 * - PDD has extremely limited web interface (mobile-first)
 * - Most coupon functionality is in WeChat mini-program or native app
 * - Web version redirects many features to app download prompts
 *
 * Strategy:
 * - Web: Limited to what's available on mobile.pinduoduo.com
 * - Future: Android Accessibility Service for native app automation
 */

import { BaseWorkflow, type WorkflowContext } from './baseWorkflow';
import type { BrowserManager } from '../services/browserManager';
import type { VisionAgent } from '../services/visionAgent';

export class PDDWorkflow extends BaseWorkflow {
  protected platformId = 'pdd';
  protected platformName = '拼多多 (Pinduoduo)';

  /** Known CSS selectors for PDD ad/popup close buttons */
  protected adCloseSelectors = [
    '.close-btn',
    '[class*="close"]',
    '.dialog-close',
    '.modal-close',
    '.popup-close-btn',
    // App download prompts
    '.download-guide-close',
    '.app-banner-close',
    '[class*="downloadClose"]',
    // Promotion overlays
    '.activity-close',
    '.promo-close',
  ];

  /** Known CSS selectors for PDD coupon claim buttons */
  protected couponClaimSelectors = [
    '[class*="coupon-get"]',
    '[class*="get-coupon"]',
    '[class*="receive-btn"]',
    'button:has-text("领取")',
    'button:has-text("抢")',
    'div:has-text("立即领取"):not(:has(div))',
    'span:has-text("领红包")',
  ];

  /** Known CSS selectors for PDD coupon tab navigation */
  protected couponTabSelectors = [
    'a:has-text("领券")',
    'a:has-text("优惠")',
    '[class*="coupon-tab"]',
    '[class*="bargain"]',
  ];

  constructor(browserManager: BrowserManager, visionAgent: VisionAgent) {
    super(browserManager, visionAgent);
  }

  /**
   * Override to handle PDD's mobile-optimized viewport and app download prompts.
   */
  protected async waitForPageLoad(): Promise<void> {
    if (!this.page) return;

    await this.page.waitForLoadState('domcontentloaded').catch(() => {});
    await this.page.waitForTimeout(2500);

    // PDD often shows "open in app" banners - close them first
    const appBannerSelectors = [
      '.open-app-btn-close',
      '[class*="app-guide"] [class*="close"]',
      '.download-guide .close',
    ];

    for (const selector of appBannerSelectors) {
      try {
        const el = await this.page.$(selector);
        if (el && (await el.isVisible())) {
          await el.click();
          await this.page.waitForTimeout(300);
        }
      } catch {
        // Ignore
      }
    }
  }

  /**
   * PDD-specific deep search:
   * 1. Heavy reliance on Vision AI due to obfuscated web DOM
   * 2. Check for 百亿补贴 (Billion Dollar Subsidy) coupons
   * 3. Look for group-buy coupon stacking
   */
  protected async deepSearch(ctx: WorkflowContext): Promise<void> {
    if (!this.page) return;

    ctx.onLog('  🔎 PDD deep search (limited web mode)...');
    ctx.onLog('  ⚠️ PDD has limited web support. For full automation, use Android Accessibility mode.', 'warn');

    // PDD web pages are heavily obfuscated, so rely primarily on Vision AI
    const screenshot = await this.browserManager.captureScreenshot(this.page);
    ctx.onScreenshot(screenshot);

    const analysis = await this.visionAgent.analyzeScreenshot(
      screenshot,
      'pdd_deep_search: Look for 百亿补贴 coupons, 限时秒杀 deals, 红包 red envelopes, and any claimable vouchers'
    );

    ctx.onLog(`  📋 AI detected ${analysis.elements.length} elements, ${analysis.coupons.length} coupons`);
    ctx.onLog(`  📝 Page state: ${analysis.pageDescription}`);

    // Try all AI-suggested actions
    for (const action of analysis.suggestedActions) {
      ctx.onLog(`  💡 AI suggests: ${action}`);
    }

    // Click all high-confidence coupon claim buttons
    const claims = analysis.elements.filter(
      (el) => el.type === 'coupon_claim' && el.confidence > 0.5
    );

    for (const el of claims) {
      try {
        await this.page.mouse.click(el.center.x, el.center.y);
        ctx.onCouponFound({
          description: el.label,
          value: this.extractCouponValue(el.label),
          platform: this.platformId,
        });
        ctx.onLog(`  🤖 Clicked: "${el.label}"`);
        await this.page.waitForTimeout(800);

        // Re-analyze after each click since PDD pages are very dynamic
        await this.closeAdsAndPopups(ctx);
      } catch {
        // Ignore
      }
    }

    // Attempt scrolling
    for (let i = 0; i < 2; i++) {
      await this.page.evaluate(() => window.scrollBy(0, 400));
      await this.page.waitForTimeout(1500);
    }

    ctx.onLog('  ✅ PDD deep search complete');
  }
}
