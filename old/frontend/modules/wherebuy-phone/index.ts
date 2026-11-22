import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';

export interface PhoneVoucher {
  id: string;
  description: string;
  status: string;
  detail: string;
  eligibility: 'unknown';
  source: 'android_accessibility';
}
export interface PhoneStatus {
  available: boolean;
  enabled: boolean;
  shopeeInstalled: boolean;
  running: boolean;
  reason: string;
  claimsAttempted: number;
  scrolls: number;
  startedAt: number;
  autoClaim: boolean;
  vouchers: PhoneVoucher[];
}
interface PhoneModule {
  status(): Promise<PhoneStatus>;
  openSettings(): Promise<void>;
  start(autoClaim: boolean, consent: boolean): Promise<void>;
  stop(): Promise<void>;
}
const native = Platform.OS === 'android' ? requireOptionalNativeModule<PhoneModule>('WhereBuyPhone') : null;
export const phoneAvailable = !!native;
export const emptyPhoneStatus: PhoneStatus = { available: !!native, enabled: false, shopeeInstalled: false,
  running: false, reason: 'not_started', claimsAttempted: 0, scrolls: 0, startedAt: 0, autoClaim: false, vouchers: [] };
function requirePhone() {
  if (!native) throw new Error('Install the WhereBuy Android build. Phone control is unavailable in Expo Go, web and iOS.');
  return native;
}
export const phoneCollector = {
  status: () => native ? native.status() : Promise.resolve(emptyPhoneStatus),
  openSettings: () => requirePhone().openSettings(),
  start: (autoClaim: boolean, consent: boolean) => requirePhone().start(autoClaim, consent),
  stop: () => requirePhone().stop(),
};
