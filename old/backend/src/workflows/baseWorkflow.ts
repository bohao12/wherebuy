/**
 * Base Workflow
 *
 * Abstract base class defining the shared automation loop:
 * 1. Navigate to target URL
 * 2. Close any popups/ads detected by Vision AI
 * 3. Scan for coupons/vouchers
 * 4. Click claim buttons
 * 5. Navigate to additional coupon tabs
 * 6. Repeat until all pages explored
 */

import type { Page, BrowserContext } from 'playwright';
import type { BrowserManager } from '../services/browserManager';
import type { VisionAgent, DetectedElement, AnalysisResult } from '../services/visionAgent';

export interface WorkflowContext {
  targetUrl: string;
  cookies: any[];
  options: Record<string, any>;
  onLog: (message: string, level?: 'info' | 'warn' | 'error') => void;
  onScreenshot: (screenshotBase64: string) => void;
  onCouponFound: (coupon: { code?: string; description: string; value: string; platform: string }) => void;
}

export abstract class BaseWorkflow {
  protected browserManager: BrowserManager;
  protected visionAgent: VisionAgent;
  protected page: Page | null = null;
  protected context: BrowserContext | null = null;

  /** Platform-specific known CSS selectors for common elements */
  protected abstract adCloseSelectors: string[];
  protected abstract couponClaimSelectors: string[];
  protected abstract couponTabSelectors: string[];
  protected abstract platformId: string;
  protected abstract platformName: string;

  constructor(browserManager: BrowserManager, visionAgent: VisionAgent) {
    this.browserManager = browserManager;
    this.visionAgent = visionAgent;
  }

  /**
   * Main execution entry point.
   */
  async execute(ctx: WorkflowContext): Promise<void> {
    try {
      // Step 1: Launch browser and navigate
      ctx.onLog(`🚀 Launching browser for ${this.platformName}...`);
      this.context = await this.browserManager.createContext(this.platformId, ctx.cookies);
      this.page = await this.browserManager.createPage(this.context, ctx.targetUrl);

      await this.waitForPageLoad();
      ctx.onLog('✅ Page loaded successfully');

      // Take initial screenshot
      let screenshot = await this.browserManager.captureScreenshot(this.page);
      ctx.onScreenshot(screenshot);

      // Step 2: Close any initial popups/ads
      ctx.onLog('🔍 Scanning for advertisements and popups...');
      await this.closeAdsAndPopups(ctx);

      // Step 3: Navigate to coupon sections
      ctx.onLog('📋 Navigating to coupon sections...');
      await this.navigateToCouponSections(ctx);

      // Step 4: Scan and collect coupons
      ctx.onLog('🎯 Scanning and collecting coupons...');
      await this.scanAndCollectCoupons(ctx);

      // Step 5: Platform-specific deep search
      ctx.onLog('🔎 Running deep search for hidden coupons...');
      await this.deepSearch(ctx);

      // Final screenshot
      screenshot = await this.browserManager.captureScreenshot(this.page);
      ctx.onScreenshot(screenshot);

      ctx.onLog(`✅ ${this.platformName} automation completed`);
    } finally {
      await this.cleanup();
    }
  }

  /**
   * Wait for the page to fully load (platform-specific wait conditions).
   */
  protected async waitForPageLoad(): Promise<void> {
    if (!this.page) return;
    await this.page.waitForLoadState('networkidle').catch(() => {});
    // Additional delay for dynamic content rendering
    await this.page.waitForTimeout(2000);
  }

  /**
   * Close advertisements and popups using both heuristic selectors and Vision AI.
   */
  protected async closeAdsAndPopups(ctx: WorkflowContext): Promise<void> {
    if (!this.page) return;

    let closedCount = 0;

    // Phase 1: Heuristic CSS selector-based closing
    for (const selector of this.adCloseSelectors) {
      try {
        const elements = await this.page.$$(selector);
        for (const el of elements) {
          if (await el.isVisible()) {
            await el.click();
            closedCount++;
            ctx.onLog(`  🗑️ Closed ad via selector: ${selector}`);
            await this.page.waitForTimeout(500);
          }
        }
      } catch {
        // Selector might not exist on this page
      }
    }

    // Phase 2: Vision AI-based detection for elements missed by selectors
    const screenshot = await this.browserManager.captureScreenshot(this.page);
    ctx.onScreenshot(screenshot);

    const analysis = await this.visionAgent.analyzeScreenshot(screenshot, 'close_ads');

    const adElements = analysis.elements.filter(
      (el) => (el.type === 'ad_close' || el.type === 'popup_close') && el.confidence > 0.6
    );

    for (const el of adElements) {
      try {
        await this.page.mouse.click(el.center.x, el.center.y);
        closedCount++;
        ctx.onLog(`  🤖 AI closed: "${el.label}" (confidence: ${(el.confidence * 100).toFixed(0)}%)`);
        await this.page.waitForTimeout(500);
      } catch (error: any) {
        ctx.onLog(`  ⚠️ Failed to click AI-detected element: ${error.message}`, 'warn');
      }
    }

    ctx.onLog(`  📊 Total ads/popups closed: ${closedCount}`);
  }

  /**
   * Navigate to known coupon section tabs.
   */
  protected async navigateToCouponSections(ctx: WorkflowContext): Promise<void> {
    if (!this.page) return;

    for (const selector of this.couponTabSelectors) {
      try {
        const tab = await this.page.$(selector);
        if (tab && (await tab.isVisible())) {
          await tab.click();
          ctx.onLog(`  📑 Navigated to coupon tab: ${selector}`);
          await this.page.waitForTimeout(1500);

          // Close any popups that appear after tab click
          await this.closeAdsAndPopups(ctx);
        }
      } catch {
        // Tab might not exist
      }
    }

    // Vision AI: detect additional tabs not covered by selectors
    const screenshot = await this.browserManager.captureScreenshot(this.page);
    const analysis = await this.visionAgent.analyzeScreenshot(screenshot, 'find_coupon_tabs');

    const tabElements = analysis.elements.filter(
      (el) => el.type === 'tab_button' && el.confidence > 0.7
    );

    for (const el of tabElements) {
      try {
        await this.page.mouse.click(el.center.x, el.center.y);
        ctx.onLog(`  🤖 AI navigated to tab: "${el.label}"`);
        await this.page.waitForTimeout(1500);
      } catch {
        // Ignore click failures
      }
    }
  }

  /**
   * Scan the current page for coupons and attempt to collect them.
   */
  protected async scanAndCollectCoupons(ctx: WorkflowContext): Promise<void> {
    if (!this.page) return;

    let collectedCount = 0;

    // Phase 1: Heuristic selector-based collection
    for (const selector of this.couponClaimSelectors) {
      try {
        const buttons = await this.page.$$(selector);
        for (const btn of buttons) {
          if (await btn.isVisible()) {
            const text = (await btn.textContent()) || '';
            await btn.click();
            collectedCount++;
            ctx.onCouponFound({
              description: text.trim() || 'Coupon collected',
              value: this.extractCouponValue(text),
              platform: this.platformId,
            });
            ctx.onLog(`  🎫 Collected coupon: ${text.trim()}`);
            await this.page.waitForTimeout(800);
          }
        }
      } catch {
        // Selector might not match
      }
    }

    // Phase 2: Vision AI detection
    const screenshot = await this.browserManager.captureScreenshot(this.page);
    ctx.onScreenshot(screenshot);

    const analysis = await this.visionAgent.analyzeScreenshot(screenshot, 'collect_coupons');

    // Report AI-detected coupons (info only, already visible on page)
    for (const coupon of analysis.coupons) {
      ctx.onLog(`  🔍 AI detected coupon: ${coupon.description} (${coupon.value})`);
    }

    // Click AI-detected claim buttons
    const claimElements = analysis.elements.filter(
      (el) => el.type === 'coupon_claim' && el.confidence > 0.65
    );

    for (const el of claimElements) {
      try {
        await this.page.mouse.click(el.center.x, el.center.y);
        collectedCount++;

        // Find matching coupon info
        const matchingCoupon = analysis.coupons[0] || {
          description: el.label,
          value: 'Unknown',
        };

        ctx.onCouponFound({
          description: matchingCoupon.description || el.label,
          value: matchingCoupon.value || 'Unknown',
          platform: this.platformId,
        });

        ctx.onLog(
          `  🤖 AI collected: "${el.label}" (confidence: ${(el.confidence * 100).toFixed(0)}%)`
        );
        await this.page.waitForTimeout(800);

        // Close any confirmation dialogs
        await this.closeAdsAndPopups(ctx);
      } catch (error: any) {
        ctx.onLog(`  ⚠️ Failed to claim: ${error.message}`, 'warn');
      }
    }

    ctx.onLog(`  📊 Total coupons collected this pass: ${collectedCount}`);
  }

  /**
   * Extract a coupon value (e.g., "¥50", "8折") from button text.
   */
  protected extractCouponValue(text: string): string {
    const yuanMatch = text.match(/[¥￥]\s*(\d+(?:\.\d+)?)/);
    if (yuanMatch) return `¥${yuanMatch[1]}`;

    const discountMatch = text.match(/(\d+(?:\.\d+)?)\s*折/);
    if (discountMatch) return `${discountMatch[1]}折`;

    const percentMatch = text.match(/(\d+(?:\.\d+)?)\s*%/);
    if (percentMatch) return `${percentMatch[1]}% off`;

    return 'Coupon';
  }

  /**
   * Platform-specific deep search for hidden coupons.
   * Override in subclasses for platform-specific logic.
   */
  protected abstract deepSearch(ctx: WorkflowContext): Promise<void>;

  /**
   * Clean up browser resources.
   */
  protected async cleanup(): Promise<void> {
    if (this.context) {
      await this.context.close().catch(() => {});
      this.context = null;
      this.page = null;
    }
  }
}
