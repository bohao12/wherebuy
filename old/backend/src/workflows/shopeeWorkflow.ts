import { SingaporeWorkflow } from './singaporeWorkflow';
import type { BrowserManager } from '../services/browserManager';

export class ShopeeWorkflow extends SingaporeWorkflow {
  constructor(browser: BrowserManager) {
    super(browser, 'shopee', ['[data-voucher-id]', '[class*="voucher-card" i]',
      '[class*="voucher" i]', '[class*="coupon" i]']);
  }
}
