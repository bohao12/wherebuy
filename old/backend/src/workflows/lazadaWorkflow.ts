import { SingaporeWorkflow } from './singaporeWorkflow';
import type { BrowserManager } from '../services/browserManager';

export class LazadaWorkflow extends SingaporeWorkflow {
  constructor(browser: BrowserManager) {
    super(browser, 'lazada', ['[data-voucher-id]', '[class*="voucher" i]',
      '[class*="coupon" i]', '[class*="collect" i]']);
  }
}
