/**
 * JD.com (京东) Workflow
 *
 * Platform-specific automation for JD.com coupon collection.
 * JD has the most robust web interface among Chinese e-commerce platforms,
 * making it the ideal starting point for web-based automation.
 *
 * Key pages:
 * - Store coupon page: https://shop.jd.com/coupon/{storeId}
 * - Coupon center: https://coupon.jd.com
 * - Product page coupons: in-page expandable section
 */

import { BaseWorkflow, type WorkflowContext } from './baseWorkflow';
import type { BrowserManager } from '../services/browserManager';
import type { VisionAgent } from '../services/visionAgent';

export class JDWorkflow extends BaseWorkflow {
  protected platformId = 'jd';
  protected platformName = '京东 (JD.com)';

  /** Known CSS selectors for JD.com ad/popup close buttons */
  protected adCloseSelectors = [
    // General popup close buttons
    '.modal-close',
    '.dialog-close',
    '.popup-close',
    '[class*="close-btn"]',
    '[class*="closeBtn"]',
    '[class*="J-close"]',
    // JD-specific popups
    '.jd-pop-close',
    '.coupon-pop-close',
    '#J_closeBanner',
    '.promotion-float-close',
    // Login/notification prompts
    '.login-prompt-close',
    '.notification-close',
    // Cookie consent
    '.cookie-bar .close',
  ];

  /** Known CSS selectors for JD.com coupon claim buttons */
  protected couponClaimSelectors = [
    // Store coupon page
    '[class*="coupon-get"]',
    '[class*="quan-get"]',
    '.coupon-item .btn-get',
    '.coupon-item .get-btn',
    // Product page coupons
    '.coupon-area .claim-btn',
    '[class*="receiveCoupon"]',
    '[class*="getCoupon"]',
    // Coupon center
    '.coupon-list .receive-btn',
    '.coupon-card .claim',
    // Text-based matching
    'button:has-text("领取")',
    'a:has-text("领取")',
    'div[role="button"]:has-text("领取")',
    'span:has-text("立即领取")',
  ];

  /** Known CSS selectors for JD.com coupon tab navigation */
  protected couponTabSelectors = [
    // Product page coupon sections
    '[class*="coupon-tab"]',
    '[class*="promotionTag"]',
    'a:has-text("领券")',
    'a:has-text("优惠券")',
    'a:has-text("促销")',
    // Store page tabs
    '.shop-tab-coupon',
    'a:has-text("店铺券")',
    // Navigation
    '#J_couponZone',
    '.coupon-zone-title',
  ];

  constructor(browserManager: BrowserManager, visionAgent: VisionAgent) {
    super(browserManager, visionAgent);
  }

  /**
   * JD-specific deep search:
   * 1. Check for hidden coupon dropdowns on product pages
   * 2. Navigate to store coupon center
   * 3. Scroll through coupon lists
   * 4. Check flash sale / 秒杀 coupon pages
   */
  protected async deepSearch(ctx: WorkflowContext): Promise<void> {
    if (!this.page) return;

    ctx.onLog('  🔎 JD deep search: checking product page coupon dropdown...');

    // Try to expand "更多优惠" / "展开" sections
    const expandSelectors = [
      '[class*="more-coupon"]',
      '[class*="expand-coupon"]',
      'a:has-text("更多优惠")',
      'a:has-text("展开")',
      'span:has-text("更多优惠券")',
    ];

    for (const selector of expandSelectors) {
      try {
        const el = await this.page.$(selector);
        if (el && (await el.isVisible())) {
          await el.click();
          ctx.onLog(`  📂 Expanded hidden section: ${selector}`);
          await this.page.waitForTimeout(1000);
          // Collect newly revealed coupons
          await this.scanAndCollectCoupons(ctx);
        }
      } catch {
        // Ignore
      }
    }

    // Scroll down to find coupons below the fold
    ctx.onLog('  📜 Scrolling to find additional coupons...');
    for (let i = 0; i < 3; i++) {
      await this.page.evaluate(() => window.scrollBy(0, 600));
      await this.page.waitForTimeout(1000);

      // Check for newly loaded coupon elements
      const screenshot = await this.browserManager.captureScreenshot(this.page);
      ctx.onScreenshot(screenshot);

      const analysis = await this.visionAgent.analyzeScreenshot(screenshot, 'jd_scroll_check');

      const newCoupons = analysis.elements.filter(
        (el) => el.type === 'coupon_claim' && el.confidence > 0.6
      );

      if (newCoupons.length > 0) {
        ctx.onLog(`  🆕 Found ${newCoupons.length} new coupons after scrolling`);
        for (const coupon of newCoupons) {
          try {
            await this.page.mouse.click(coupon.center.x, coupon.center.y);
            ctx.onCouponFound({
              description: coupon.label,
              value: this.extractCouponValue(coupon.label),
              platform: this.platformId,
            });
            ctx.onLog(`  🤖 Collected: "${coupon.label}"`);
            await this.page.waitForTimeout(500);
          } catch {
            // Ignore click failures
          }
        }
      }
    }

    // Try navigating to JD coupon center if we're on a store page
    const currentUrl = this.page.url();
    if (currentUrl.includes('shop.jd.com') || currentUrl.includes('mall.jd.com')) {
      ctx.onLog('  🏪 Checking store coupon center...');
      try {
        const couponLink = await this.page.$('a[href*="coupon"]');
        if (couponLink) {
          await couponLink.click();
          await this.page.waitForTimeout(2000);
          await this.closeAdsAndPopups(ctx);
          await this.scanAndCollectCoupons(ctx);
        }
      } catch {
        // Ignore navigation failures
      }
    }

    ctx.onLog('  ✅ JD deep search complete');
  }
}
