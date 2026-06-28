/**
 * Browser Manager
 *
 * Manages Playwright browser instances with stealth capabilities.
 * Handles session cookie injection, viewport emulation, and
 * screenshot capture for Vision AI analysis.
 */

import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';

interface SessionData {
  cookies: any[];
  storedAt: string;
}

export class BrowserManager {
  private browser: Browser | null = null;
  private sessions: Map<string, SessionData> = new Map();

  /**
   * Launch a stealth-configured browser instance.
   * Uses standard Playwright with anti-detection arguments.
   */
  async launchBrowser(): Promise<Browser> {
    if (this.browser && this.browser.isConnected()) {
      return this.browser;
    }

    const isHeadless = process.env.HEADLESS !== 'false';

    this.browser = await chromium.launch({
      headless: isHeadless,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-features=IsolateOrigins,site-per-process',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu',
        '--lang=zh-CN',
      ],
    });

    console.log('[BrowserManager] Browser launched');
    return this.browser;
  }

  /**
   * Create a new browser context with stealth settings and optional cookie injection.
   */
  async createContext(platform: string, cookies?: any[]): Promise<BrowserContext> {
    const browser = await this.launchBrowser();

    const width = parseInt(process.env.BROWSER_VIEWPORT_WIDTH || '1280', 10);
    const height = parseInt(process.env.BROWSER_VIEWPORT_HEIGHT || '800', 10);

    const context = await browser.newContext({
      viewport: { width, height },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
      geolocation: { latitude: 39.9042, longitude: 116.4074 }, // Beijing
      permissions: ['geolocation'],
      extraHTTPHeaders: {
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
    });

    // Inject anti-detection scripts
    await context.addInitScript(() => {
      // Override navigator.webdriver
      Object.defineProperty(navigator, 'webdriver', {
        get: () => undefined,
      });

      // Override chrome runtime
      (window as any).chrome = {
        runtime: {},
      };

      // Override permissions query
      const originalQuery = window.navigator.permissions.query;
      window.navigator.permissions.query = (parameters: any) =>
        parameters.name === 'notifications'
          ? Promise.resolve({ state: Notification.permission } as PermissionStatus)
          : originalQuery(parameters);

      // Override plugins length
      Object.defineProperty(navigator, 'plugins', {
        get: () => [1, 2, 3, 4, 5],
      });

      // Override languages
      Object.defineProperty(navigator, 'languages', {
        get: () => ['zh-CN', 'zh', 'en'],
      });
    });

    // Inject stored session cookies if available
    const sessionCookies = cookies || this.sessions.get(platform)?.cookies;
    if (sessionCookies && sessionCookies.length > 0) {
      await context.addCookies(sessionCookies);
      console.log(`[BrowserManager] Injected ${sessionCookies.length} cookies for ${platform}`);
    }

    return context;
  }

  /**
   * Create a new page in the given context and navigate to the target URL.
   */
  async createPage(context: BrowserContext, url: string): Promise<Page> {
    const page = await context.newPage();

    // Mask automation signals
    await page.addInitScript(() => {
      delete (window as any).__playwright;
      delete (window as any).__pw_manual;
    });

    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    console.log(`[BrowserManager] Navigated to: ${url}`);

    return page;
  }

  /**
   * Capture a full-page screenshot and return as base64.
   */
  async captureScreenshot(page: Page): Promise<string> {
    const buffer = await page.screenshot({ type: 'jpeg', quality: 70 });
    return buffer.toString('base64');
  }

  /**
   * Store session cookies for a platform for future reuse.
   */
  storeSession(platform: string, cookies: any[]): void {
    this.sessions.set(platform, {
      cookies,
      storedAt: new Date().toISOString(),
    });
    console.log(`[BrowserManager] Stored session for ${platform} (${cookies.length} cookies)`);
  }

  /**
   * Retrieve stored session cookies for a platform.
   */
  getSession(platform: string): any[] | null {
    return this.sessions.get(platform)?.cookies || null;
  }

  /**
   * Close the browser and clean up resources.
   */
  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      console.log('[BrowserManager] Browser closed');
    }
  }
}
