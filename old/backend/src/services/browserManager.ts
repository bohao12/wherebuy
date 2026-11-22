import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { isDomain, validateTargetUrl, type SingaporePlatform } from '../platforms';
import { hasVerificationMessage } from '../utils/verification';

export type SessionCookie = Parameters<BrowserContext['addCookies']>[0][number];

function launchLocalBrowser(headless: boolean): Promise<Browser> {
  return chromium.launch({ headless, channel: process.env.BROWSER_CHANNEL?.trim() || undefined });
}

export function validateCookies(platform: SingaporePlatform, value: unknown): SessionCookie[] {
  if (!Array.isArray(value) || value.length > 100) throw new Error('Cookies must be an array of at most 100 entries.');
  const domain = `${platform}.sg`;
  return value.map(c => {
    if (!c || typeof c !== 'object' || typeof c.name !== 'string' || typeof c.value !== 'string' ||
        c.name.length > 256 || c.value.length > 8192 || typeof c.domain !== 'string' ||
        !isDomain(c.domain.replace(/^\./, ''), domain) || typeof c.path !== 'string' || !c.path.startsWith('/')) {
      throw new Error(`Each cookie needs a name, value, ${domain} domain and path.`);
    }
    if (c.expires !== undefined && (typeof c.expires !== 'number' || !Number.isFinite(c.expires))) throw new Error('Invalid cookie expiry.');
    if (c.sameSite !== undefined && !['Strict', 'Lax', 'None'].includes(c.sameSite)) throw new Error('Invalid cookie sameSite.');
    return { name: c.name, value: c.value, domain: c.domain, path: c.path,
      expires: c.expires, httpOnly: c.httpOnly === true, secure: true, sameSite: c.sameSite };
  });
}

export class BrowserManager {
  constructor(private launchLoginBrowser: () => Promise<Browser> = () => launchLocalBrowser(false)) {}
  private browser: Browser | null = null;
  private launching: Promise<Browser> | null = null;
  private sessions = new Map<string, SessionCookie[]>();
  private states = new Map<string, Awaited<ReturnType<BrowserContext['storageState']>>>();
  private loginStarting = false;
  private loginLaunch?: Promise<Browser>;
  private login?: { platform: SingaporePlatform; browser: Browser; context: BrowserContext; timer: ReturnType<typeof setTimeout> };

  async launchBrowser(): Promise<Browser> {
    if (this.browser?.isConnected()) return this.browser;
    if (!this.launching) {
      this.launching = launchLocalBrowser(process.env.HEADLESS !== 'false')
        .then(browser => { this.browser = browser; return browser; })
        .finally(() => { this.launching = null; });
    }
    return this.launching;
  }

  async createContext(platform: string, cookies?: SessionCookie[]): Promise<BrowserContext> {
    const browser = await this.launchBrowser();
    const singapore = platform === 'shopee' || platform === 'lazada';
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      locale: singapore ? 'en-SG' : 'zh-CN',
      timezoneId: singapore ? 'Asia/Singapore' : 'Asia/Shanghai',
      serviceWorkers: 'block', acceptDownloads: false,
      storageState: cookies === undefined ? this.states.get(platform) : undefined,
    });
    try {
      // Omitted override uses stored session; [] explicitly scans as guest.
      const sessionCookies = cookies ?? this.sessions.get(platform);
      if (sessionCookies?.length) await context.addCookies(sessionCookies);
      return context;
    } catch (error) {
      await context.close();
      throw error;
    }
  }

  async createPage(context: BrowserContext, url: string): Promise<Page> {
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    return page;
  }
  async captureScreenshot(page: Page): Promise<string> {
    return (await page.screenshot({ type: 'jpeg', quality: 65, timeout: 5000 })).toString('base64');
  }
  storeSession(platform: string, cookies: SessionCookie[]): void { this.states.delete(platform); this.sessions.set(platform, cookies); }
  getSession(platform: string): SessionCookie[] | undefined { return this.sessions.get(platform); }

  sessionStatus(platform: SingaporePlatform) {
    return { saved: this.states.has(platform) || !!this.sessions.get(platform)?.length,
      loginOpen: this.login?.platform === platform, authenticated: 'unknown' as const };
  }

  async startLogin(platform: SingaporePlatform): Promise<void> {
    if (this.loginStarting || this.login) throw new Error('A sign-in window is already open. Finish or close that session first.');
    this.loginStarting = true;
    let browser: Browser | undefined;
    try {
      this.loginLaunch = this.launchLoginBrowser();
      browser = await this.loginLaunch;
      const context = await browser.newContext({ locale: 'en-SG', timezoneId: 'Asia/Singapore', acceptDownloads: false });
      const page = await context.newPage();
      await page.goto(platform === 'shopee' ? 'https://shopee.sg/' : 'https://www.lazada.sg/', { waitUntil: 'domcontentloaded', timeout: 30000 });
      const pending = { platform, browser, context, timer: setTimeout(() => { void this.closeLogin(); }, 5 * 60_000) };
      this.login = pending;
      browser.on('disconnected', () => { if (this.login === pending) { clearTimeout(pending.timer); this.login = undefined; } });
    } catch (error) { await browser?.close().catch(() => {}); throw error; }
    finally { this.loginStarting = false; this.loginLaunch = undefined; }
  }

  async finishLogin(platform: SingaporePlatform): Promise<void> {
    const pending = this.login;
    if (!pending || pending.platform !== platform) throw new Error('No matching sign-in window is open.');
    const pages = pending.context.pages();
    const page = pages[pages.length - 1];
    if (!page) throw new Error('Sign-in window has closed.');
    validateTargetUrl(platform, page.url());
    if (hasVerificationMessage(await page.locator('body').innerText())) {
      throw new Error('The platform could not complete verification. Session was not saved. Close this attempt and wait before trying again.');
    }
    if (/\/login|\/sign-?in|\/verify|captcha/i.test(new URL(page.url()).pathname) ||
      await page.locator('input[type="password"]:visible').count()) throw new Error('Finish sign-in in the platform browser before saving.');
    const state = await pending.context.storageState();
    if (this.login !== pending) throw new Error('Sign-in session expired.');
    state.cookies = state.cookies.filter(cookie => isDomain(cookie.domain.replace(/^\./, ''), `${platform}.sg`));
    state.origins = state.origins.filter(origin => { try { validateTargetUrl(platform, origin.origin); return true; } catch { return false; } });
    if (!state.cookies.length) throw new Error('No platform session cookies were found.');
    this.states.set(platform, state);
    this.sessions.delete(platform);
    await this.closeLogin();
  }

  async closeLogin(): Promise<void> {
    const pending = this.login;
    this.login = undefined;
    if (pending) { clearTimeout(pending.timer); await pending.browser.close().catch(() => {}); }
  }

  async clearSession(platform: SingaporePlatform): Promise<void> {
    this.sessions.delete(platform);
    this.states.delete(platform);
    if (this.login?.platform === platform) await this.closeLogin();
  }
  async close(): Promise<void> {
    await this.closeLogin();
    if (this.loginLaunch) await this.loginLaunch.then(browser => browser.close()).catch(() => {});
    if (this.launching) await this.launching.catch(() => {});
    await this.browser?.close();
    this.browser = null;
    this.sessions.clear();
    this.states.clear();
  }
}
