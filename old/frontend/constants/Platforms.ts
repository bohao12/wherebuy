import type { Platform } from '@/services/api';

export const PLATFORMS: Platform[] = [
  { id: 'shopee', name: 'Shopee SG', icon: '🟠', enabled: true, webSupported: true,
    homeUrl: 'https://shopee.sg/', description: 'Experimental web voucher discovery' },
  { id: 'lazada', name: 'Lazada SG', icon: '🔵', enabled: true, webSupported: true,
    homeUrl: 'https://www.lazada.sg/', description: 'Experimental web voucher discovery' },
  { id: 'jd', name: 'JD.com', icon: '🔴', enabled: false, webSupported: true, description: 'Paused' },
  { id: 'taobao', name: 'Taobao', icon: '🟠', enabled: false, webSupported: true, description: 'Paused' },
  { id: 'pdd', name: 'PDD', icon: '🟡', enabled: false, webSupported: false, description: 'Paused' },
];
