/**
 * Taobao (淘宝) Workflow
 *
 * Platform-specific automation for Taobao coupon collection.
 * Taobao has stricter anti-bot measures and requires authenticated sessions.
 *
 * Key challenges:
 * - Frequent login verification popups (slider captcha)
 * - Heavily obfuscated class names
 * - Dynamic promotional overlays
 *
 * Key pages:
 * - Store coupons: within store pages
 * - Coupon center: https://taoquan.taobao.com
 * - Product page coupons: expandable in-page sections
 */

import { BaseWorkflow, type WorkflowContext } from './baseWorkflow';
import type { BrowserManager } from '../services/browserManager';
import type { VisionAgent } from '../services/visionAgent';

export class TaobaoWorkflow extends BaseWorkflow {
  protected platformId = 'taobao';
  protected platformName = '淘宝 (Taobao)';

  /** Known CSS selectors for Taobao ad/popup close buttons */
  protected adCloseSelectors = [
    // General popup close
    '.baxia-dialog-close',
    '.dialog-close',
    '.sufei-dialog-close',
    '[class*="closeBtn"]',
    '[class*="close-icon"]',
    '.tb-close',
    // Promotion overlays
    '.J_TbNoticeClose',
    '.tb-notice-close',
    '.promo-pop-close',
    // Login prompts
    '.login-dialog-close',
    '.mini-login-close',
    // Full-screen takeover ads
    '.tb-fullscreen-close',
    '.J_Close',
    // Cookie / notification bars
    '.header-notice-close',
  ];

  /** Known CSS selectors for Taobao coupon claim buttons */
  protected couponClaimSelectors = [
    // Store coupons
    '[class*="coupon-btn"]',
    '[class*="quan-btn"]',
    '.coupon-receive-btn',
    '.shop-coupon-get',
    // Product page
    '[class*="itemCoupon"] [class*="get"]',
    '[class*="receiveCoupon"]',
    // Text-based
    'button:has-text("领取")',
    'button:has-text("立即领取")',
    'a:has-text("领取")',
    'div:has-text("领取"):not(:has(div))',
    'span:has-text("一键领取")',
    'span:has-text("马上领取")',
  ];

  /** Known CSS selectors for Taobao coupon tab navigation */
  protected couponTabSelectors = [
    '[class*="coupon-tab"]',
    '[class*="quan-tab"]',
    'a:has-text("领券")',
    'a:has-text("优惠券")',
    'a:has-text("店铺优惠")',
    '.J_TabCoupon',
    // Store page navigation
    '.shop-nav a:has-text("优惠")',
  ];

  constructor(browserManager: BrowserManager, visionAgent: VisionAgent) {
    super(browserManager, visionAgent);
  }

  /**
   * Override to add Taobao-specific login detection.
   */
  protected async waitForPageLoad(): Promise<void> {
    if (!this.page) return;

    await this.page.waitForLoadState('domcontentloaded').catch(() => {});
    await this.page.waitForTimeout(3000); // Taobao is slow to render

    // Check if redirected to login page
    const url = this.page.url();
    if (url.includes('login.taobao.com') || url.includes('login.tmall.com')) {
      console.warn('[TaobaoWorkflow] Redirected to login page. Session cookies may be invalid.');
    }
  }

  /**
   * Taobao-specific deep search:
   * 1. Check for 聚划算 (Juhuasuan) coupons
   * 2. Navigate to 领券中心 (Coupon Center)
   * 3. Check 淘金币 (Taobao Gold) coupons
   * 4. Scroll through product recommendation coupons
   */
  protected async deepSearch(ctx: WorkflowContext): Promise<void> {
    if (!this.page) return;

    // Check login state
    const url = this.page.url();
    if (url.includes('login.taobao.com') || url.includes('login.tmall.com')) {
      ctx.onLog('  ⚠️ Login required - please provide valid session cookies', 'warn');
      return;
    }

    ctx.onLog('  🔎 Taobao deep search: checking hidden coupon sections...');

    // Expand hidden coupon areas
    const expandSelectors = [
      '[class*="more-quan"]',
      '[class*="coupon-more"]',
      'a:has-text("查看更多优惠")',
      'a:has-text("展开全部")',
      'span:has-text("更多优惠")',
    ];

    for (const selector of expandSelectors) {
      try {
        const el = await this.page.$(selector);
        if (el && (await el.isVisible())) {
          await el.click();
          ctx.onLog(`  📂 Expanded: ${selector}`);
          await this.page.waitForTimeout(1000);
          await this.scanAndCollectCoupons(ctx);
        }
      } catch {
        // Ignore
      }
    }

    // Try to find 红包 (Red Envelope) links
    ctx.onLog('  🧧 Checking for red envelopes (红包)...');
    try {
      const redEnvelope = await this.page.$('a:has-text("红包"), [class*="hongbao"]');
      if (redEnvelope && (await redEnvelope.isVisible())) {
        await redEnvelope.click();
        await this.page.waitForTimeout(1500);
        await this.closeAdsAndPopups(ctx);
        await this.scanAndCollectCoupons(ctx);
      }
    } catch {
      // Ignore
    }

    // Scroll through for dynamic loading
    ctx.onLog('  📜 Scrolling for lazy-loaded coupons...');
    for (let i = 0; i < 3; i++) {
      await this.page.evaluate(() => window.scrollBy(0, 500));
      await this.page.waitForTimeout(1200);

      const screenshot = await this.browserManager.captureScreenshot(this.page);
      ctx.onScreenshot(screenshot);

      const analysis = await this.visionAgent.analyzeScreenshot(screenshot, 'taobao_scroll');
      const claimButtons = analysis.elements.filter(
        (el) => el.type === 'coupon_claim' && el.confidence > 0.6
      );

      for (const btn of claimButtons) {
        try {
          await this.page.mouse.click(btn.center.x, btn.center.y);
          ctx.onCouponFound({
            description: btn.label,
            value: this.extractCouponValue(btn.label),
            platform: this.platformId,
          });
          ctx.onLog(`  🤖 Collected: "${btn.label}"`);
          await this.page.waitForTimeout(500);
        } catch {
          // Ignore
        }
      }
    }

    ctx.onLog('  ✅ Taobao deep search complete');
  }
}
