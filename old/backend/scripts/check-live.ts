// Optional, bounded guest smoke check. No login, claims, or verification bypass.
import { BrowserManager } from '../src/services/browserManager';
import { ShopeeWorkflow } from '../src/workflows/shopeeWorkflow';
import { LazadaWorkflow } from '../src/workflows/lazadaWorkflow';

async function main() {
  const browser = new BrowserManager();
  try {
    for (const [platform, workflow, targetUrl] of [
      ['shopee', new ShopeeWorkflow(browser), 'https://shopee.sg/'],
      ['lazada', new LazadaWorkflow(browser), 'https://www.lazada.sg/'],
    ] as const) {
      try {
        const result = await workflow.execute({ targetUrl, signal: AbortSignal.timeout(45000),
          options: { demo: false, maxPages: 1, maxScrolls: 1 }, cookies: [],
          onLog: message => console.log(platform, message), onCouponFound: () => {}, onScreenshot: () => {} });
        console.log(JSON.stringify({ platform, result }));
      } catch (error) { console.log(JSON.stringify({ platform, error: (error as Error).message })); }
    }
  } finally { await browser.close(); }
}
void main();
