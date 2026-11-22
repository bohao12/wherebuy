import { StyleSheet } from 'react-native';
import { Text, View } from '@/components/Themed';
import Colors from '@/constants/Colors';
import type { AutomationTask } from '@/services/api';

const money = (cents: number) => `S$${(cents / 100).toFixed(2)}`;
export default function BasketResult({ task }: { task: AutomationTask }) {
  const result = task.optimization;
  if (!result) return null;
  const hasSavings = result.selected.length > 0;
  return <View style={styles.card}>
    <Text style={styles.title}>{task.options.demo ? 'Demo basket result' : 'Basket calculation'}</Text>
    <Text style={styles.price}>{hasSavings ? money(result.payableCents) : 'No verified savings yet'}</Text>
    <Text style={styles.body}>Before vouchers: {money(result.baseCents)} · Savings: {money(result.savingsCents)}</Text>
    {result.selected.map(voucher => <Text key={voucher.id} style={styles.body}>
      −{money(voucher.savingsCents)} · {voucher.label}
    </Text>)}
    {result.excluded.length > 0 && <Text style={styles.body}>
      {result.excluded.length} offer(s) excluded: {[...new Set(result.excluded.map(e => e.reason.replace(/_/g, ' ')))].join(', ')}.
    </Text>}
    <Text style={styles.body}>{result.evaluatedCombinations} valid combination(s) evaluated. Best under the supplied rules; checkout has not been verified.</Text>
  </View>;
}
const styles = StyleSheet.create({
  card: { backgroundColor: Colors.dark.surfaceElevated, padding: 14, borderRadius: 12, marginTop: 12, gap: 8 },
  title: { color: Colors.dark.text, fontWeight: '700', fontSize: 14 },
  price: { color: Colors.success, fontWeight: '800', fontSize: 22 },
  body: { color: Colors.dark.textSecondary, fontSize: 12, lineHeight: 18 },
});
