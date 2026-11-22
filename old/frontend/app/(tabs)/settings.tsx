import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, Pressable } from 'react-native';
import { Text, View } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { API_BASE_URL, setBackendUrl } from '@/constants/Api';
import { api, wsClient } from '@/services/api';
import PhoneCollector from '@/components/PhoneCollector';

export default function SettingsScreen() {
  const [url, setUrl] = useState(API_BASE_URL);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sessionMessages, setSessionMessages] = useState<Record<string, string>>({});
  const [sessionBusy, setSessionBusy] = useState(false);
  useEffect(() => {
    for (const platform of ['shopee', 'lazada']) void api.sessionStatus(platform).then(status =>
      setSessionMessages(previous => ({ ...previous, [platform]: status.saved ? 'Session saved; validity is checked when scanning.' : 'No saved session.' }))).catch(() => {});
  }, []);
  const sessionAction = async (platform: string, action: 'startLogin' | 'finishLogin' | 'clearSession') => {
    setSessionBusy(true);
    try {
      await api[action](platform);
      setSessionMessages(previous => ({ ...previous, [platform]: action === 'startLogin'
        ? 'Sign in in the browser on your backend computer, then press Save session. Window expires after 5 minutes.'
        : action === 'finishLogin' ? 'Session saved in memory. You can now run a live task.' : 'Saved session cleared.' }));
    } catch (error) { setSessionMessages(previous => ({ ...previous, [platform]: (error as Error).message })); }
    finally { setSessionBusy(false); }
  };
  const apply = async () => {
    const previous = API_BASE_URL;
    setBusy(true);
    try {
      setBackendUrl(url);
      await api.health();
      wsClient.disconnect();
      wsClient.connect();
      setMessage('Connected. This address is active until the app reloads.');
    } catch (error) {
      setBackendUrl(previous);
      setMessage(`Could not connect: ${(error as Error).message}. Previous address restored.`);
    } finally { setBusy(false); }
  };
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <PhoneCollector />
      <View style={styles.card}>
        <Text style={styles.title}>Backend connection</Text>
        <TextInput accessibilityLabel="Backend server URL" style={styles.input} value={url} onChangeText={setUrl}
          autoCapitalize="none" autoCorrect={false} keyboardType="url" />
        <Pressable disabled={busy} style={styles.button} onPress={apply}>
          <Text>{busy ? 'Connecting…' : 'Apply and test connection'}</Text>
        </Pressable>
        <Text selectable style={styles.body}>{message}</Text>
        <Text style={styles.body}>On a phone, use your computer’s Wi-Fi address. Both devices must reach the same backend. The server must be configured to accept LAN connections.</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.title}>Shopping sessions</Text>
        <Text style={styles.body}>Sign-in opens on the computer running the backend. Enter your credentials there. Session data stays in backend memory; a saved session is not proof of successful login.</Text>
        {['shopee', 'lazada'].map(platform => <View key={platform} style={styles.card}>
          <Text style={styles.title}>{platform === 'shopee' ? 'Shopee' : 'Lazada'}</Text>
          <Pressable disabled={sessionBusy} style={styles.button} onPress={() => sessionAction(platform, 'startLogin')}><Text>Open {platform} sign-in</Text></Pressable>
          <Pressable disabled={sessionBusy} style={styles.button} onPress={() => sessionAction(platform, 'finishLogin')}><Text>Save {platform} session</Text></Pressable>
          <Pressable disabled={sessionBusy} onPress={() => sessionAction(platform, 'clearSession')}><Text>Clear {platform} session / close sign-in</Text></Pressable>
          <Text style={styles.body}>{sessionMessages[platform]}</Text>
        </View>)}
      </View>
      <View style={styles.card}>
        <Text style={styles.title}>Singapore browser agent</Text>
        <Text style={styles.body}>The browser agent can claim supported web vouchers and verify the result. The separate Android collector above works with supported phone controls. Neither places orders. Claimed vouchers still need eligible basket and stacking rules before they can count toward savings.</Text>
        <Text style={styles.body}>Demo scans use fictional offers. Live scans may need sign-in or verification; they stop when a supported barrier is detected. Chinese platforms are paused.</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.title}>Local development</Text>
        <Text style={styles.body}>No AI API key is needed for Singapore scans. Browser settings and persistent connection configuration are documented in the project README.</Text>
        <Text style={styles.body}>Tasks and optional browser sessions are held only in backend memory and are lost on restart. This is a single-user development preview.</Text>
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Colors.dark.background },
  content: { padding: 20, gap: 16 },
  card: { backgroundColor: Colors.dark.surface, borderRadius: 16, padding: 20, gap: 12 },
  title: { color: Colors.dark.text, fontSize: 18, fontWeight: '700' },
  body: { color: Colors.dark.textSecondary, fontSize: 14, lineHeight: 22 },
  input: { color: Colors.dark.text, borderColor: Colors.dark.border, borderWidth: 1, borderRadius: 8, padding: 12 },
  button: { backgroundColor: Colors.primary, padding: 14, borderRadius: 8, alignItems: 'center' },
});
