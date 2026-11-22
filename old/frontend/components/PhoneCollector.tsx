import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, Switch } from 'react-native';
import { Text, View } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { emptyPhoneStatus, phoneAvailable, phoneCollector } from '@/modules/wherebuy-phone';

const reasons: Record<string, string> = {
  not_started: 'Ready for a phone test.', opening_shopee: 'Opening Shopee…', opening_vouchers: 'Opening vouchers…',
  reading_vouchers: 'Reading the visible vouchers…', stopped_by_user: 'Stopped by you.',
  verification_required: 'Shopee requested verification. Collection stopped.', login_required: 'Sign in directly in Shopee before starting another run.',
  checkout_blocked: 'A checkout or payment screen appeared. Collection stopped.',
  claim_uncertain: 'A claim could not be confirmed. It will not be retried during this run.',
  unsupported_screen: 'The current Shopee screen has no recognised voucher controls. Try starting with a voucher page already open.',
  navigation_unconfirmed: 'The expected navigation change did not appear. Collection stopped.', navigation_failed: 'A navigation control did not accept the action.',
  claim_limit: 'Reached the five-claim limit.', scroll_limit: 'Reached the three-scroll limit.', time_limit: 'Reached the one-minute limit.',
  no_supported_scroll: 'No single supported voucher list to scroll.', end_of_visible_list: 'Reached the end of the accessible list.',
  no_more_accessible_vouchers: 'Scrolling revealed no new accessible text.', phone_locked: 'Stopped because the phone was locked.',
  left_shopee: 'Stopped because another app became active.', shopee_did_not_open: 'Shopee did not become active.',
  screen_read_failed: 'Android could not read the current screen.', service_interrupted: 'Android interrupted the service.',
  service_disabled: 'The accessibility service was disabled.', could_not_open_shopee: 'Could not open Shopee or show the Stop button.',
};

export default function PhoneCollector() {
  const [status, setStatus] = useState(emptyPhoneStatus);
  const [consent, setConsent] = useState(false);
  const [autoClaim, setAutoClaim] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try { setStatus(await phoneCollector.status()); } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => {
    if (!phoneAvailable) return;
    void refresh();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    const timer = setInterval(() => { if (AppState.currentState === 'active') void refresh(); }, 1500);
    return () => { listener.remove(); clearInterval(timer); };
  }, [refresh]);
  const action = async (operation: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await operation(); await refresh(); } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  return <View style={styles.card}>
    <Text style={styles.title}>Collect on your Android phone</Text>
    <Text style={styles.body}>Experimental Shopee Singapore support. Sign in directly in Shopee first and use English for this first test. WhereBuy follows a fixed sequence while Shopee is visible.</Text>
    {!phoneAvailable ? <Text style={styles.body}>{Platform.OS === 'android'
      ? 'Install the WhereBuy native Android build; Expo Go cannot run the phone collector.'
      : 'This control needs the WhereBuy Android app. Web remains available for browser-agent and optimizer testing.'}</Text> : <>
      <Text style={styles.body}>{status.shopeeInstalled ? 'Shopee Singapore is installed.' : 'Shopee Singapore was not found on this phone.'} {status.enabled ? 'Accessibility service is connected.' : 'Accessibility service is off.'}</Text>
      <Text style={styles.body}>Screen-access disclosure: after you press Start, WhereBuy reads visible Shopee screen controls and voucher terms. If you enable automatic claims, it taps supported Claim/Collect controls. Results stay in memory on this phone and are lost when the app process closes. It does not capture passwords, cookies or screenshots or upload screen content. You can stop using the floating Stop button, or disable access in Android settings.</Text>
      <View style={styles.row}><Text style={styles.label}>I understand and allow this screen access</Text><Switch accessibilityLabel="Allow phone screen access" value={consent} onValueChange={setConsent} disabled={status.running || busy} /></View>
      <Pressable accessibilityRole="button" disabled={!consent || busy || status.running} style={[styles.button, (!consent || busy || status.running) && styles.disabled]} onPress={() => void action(phoneCollector.openSettings)}><Text>Open accessibility settings</Text></Pressable>
      <View style={styles.row}><Text style={styles.label}>Automatically claim up to 5 vouchers</Text><Switch accessibilityLabel="Automatically claim phone vouchers" value={autoClaim} onValueChange={setAutoClaim} disabled={status.running || busy} /></View>
      <Text style={styles.body}>{autoClaim ? 'Claims affect your Shopee account. Only explicit same-card confirmation counts as success.' : 'Discovery only: opens recognised voucher pages and reads cards without claiming. Use this for the first phone test.'} Each run lasts at most one minute and three scrolls.</Text>
      <Pressable accessibilityRole="button" disabled={!consent || !status.enabled || !status.shopeeInstalled || busy || status.running} style={[styles.button, (!consent || !status.enabled || !status.shopeeInstalled || busy || status.running) && styles.disabled]} onPress={() => void action(() => phoneCollector.start(autoClaim, consent))}><Text>{autoClaim ? 'Start collecting in Shopee' : 'Start phone discovery'}</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={!status.running || busy} style={[styles.button, (!status.running || busy) && styles.disabled]} onPress={() => void action(phoneCollector.stop)}><Text>Stop phone collection</Text></Pressable>
      <Text accessibilityLiveRegion="polite" style={styles.body}>{reasons[status.reason] ?? status.reason}</Text>
      <Text style={styles.body}>{status.vouchers.length} voucher observations · {status.claimsAttempted} claims attempted</Text>
      {status.vouchers.map(voucher => <View key={voucher.id} style={styles.result}>
        <Text>{voucher.description}</Text><Text style={styles.body}>Claim state: {voucher.status}</Text><Text style={styles.body}>{voucher.detail}</Text>
      </View>)}
    </>}
    {!!error && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
    <Text style={styles.body}>Phone observations are shown here separately from browser tasks. Incomplete voucher terms are not counted as verified savings. Actual Shopee screens and phone behaviour still need device testing.</Text>
  </View>;
}
const styles = StyleSheet.create({
  card: { backgroundColor: Colors.dark.surface, borderRadius: 16, padding: 20, gap: 12 },
  title: { color: Colors.dark.text, fontSize: 18, fontWeight: '700' },
  body: { color: Colors.dark.textSecondary, fontSize: 14, lineHeight: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'transparent' },
  label: { flex: 1, fontSize: 14 },
  button: { backgroundColor: Colors.primary, padding: 14, borderRadius: 8, alignItems: 'center' },
  disabled: { opacity: 0.4 }, error: { color: Colors.error },
  result: { backgroundColor: Colors.dark.surfaceElevated, borderRadius: 8, padding: 12, gap: 6 },
});
