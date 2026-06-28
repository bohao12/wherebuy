/**
 * Settings Tab
 *
 * Configuration screen for:
 * - Backend connection URL
 * - Vision AI provider selection and API key
 * - Session cookie management (per-platform)
 * - App info and help
 */

import { useState } from 'react';
import {
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  Platform as RNPlatform,
  Alert,
  Switch,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Text, View } from '@/components/Themed';
import Colors from '@/constants/Colors';

export default function SettingsScreen() {
  const [backendUrl, setBackendUrl] = useState('http://localhost:3001');
  const [aiProvider, setAiProvider] = useState('gemini');
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [headless, setHeadless] = useState(true);

  const providers = [
    { id: 'gemini', name: 'Google Gemini', icon: '🔷', model: 'gemini-2.0-flash' },
    { id: 'openai', name: 'OpenAI', icon: '🟢', model: 'gpt-4o' },
    { id: 'anthropic', name: 'Anthropic', icon: '🟤', model: 'claude-sonnet-4' },
  ];

  const handleSave = () => {
    if (RNPlatform.OS === 'web') {
      alert('Settings saved!');
    } else {
      Alert.alert('Saved', 'Settings updated successfully');
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Backend Connection */}
      <Animated.View entering={FadeInDown.delay(100)}>
        <Text style={styles.sectionTitle}>🌐 Backend Connection</Text>
        <View style={styles.card}>
          <Text style={styles.label}>Server URL</Text>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={backendUrl}
              onChangeText={setBackendUrl}
              placeholder="http://localhost:3001"
              placeholderTextColor={Colors.dark.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <Text style={styles.hint}>
            The address of your Coupon Hunter automation backend
          </Text>
        </View>
      </Animated.View>

      {/* Vision AI Provider */}
      <Animated.View entering={FadeInDown.delay(200)}>
        <Text style={styles.sectionTitle}>🤖 Vision AI Provider</Text>
        <View style={styles.card}>
          <View style={styles.providerGrid}>
            {providers.map((p) => (
              <Pressable
                key={p.id}
                style={[
                  styles.providerChip,
                  aiProvider === p.id && styles.providerChipActive,
                ]}
                onPress={() => setAiProvider(p.id)}
              >
                <Text style={styles.providerIcon}>{p.icon}</Text>
                <Text
                  style={[
                    styles.providerName,
                    aiProvider === p.id && styles.providerNameActive,
                  ]}
                >
                  {p.name}
                </Text>
                <Text style={styles.providerModel}>{p.model}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.label, { marginTop: 16 }]}>API Key</Text>
          <View style={styles.apiKeyRow}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={apiKey}
              onChangeText={setApiKey}
              placeholder={`Enter ${aiProvider} API key...`}
              placeholderTextColor={Colors.dark.textMuted}
              secureTextEntry={!showApiKey}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Pressable
              style={styles.toggleBtn}
              onPress={() => setShowApiKey(!showApiKey)}
            >
              <Text style={styles.toggleBtnText}>{showApiKey ? '🙈' : '👁️'}</Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>
            Used for screenshot analysis to detect coupons and close ads
          </Text>
        </View>
      </Animated.View>

      {/* Browser Settings */}
      <Animated.View entering={FadeInDown.delay(300)}>
        <Text style={styles.sectionTitle}>🌐 Browser Settings</Text>
        <View style={styles.card}>
          <View style={styles.toggleRow}>
            <View style={{ backgroundColor: 'transparent', flex: 1 }}>
              <Text style={styles.toggleLabel}>Headless Mode</Text>
              <Text style={styles.hint}>
                Run browser without visible window (faster, less resource usage)
              </Text>
            </View>
            <Switch
              value={headless}
              onValueChange={setHeadless}
              trackColor={{ false: Colors.dark.surfaceHover, true: Colors.primary + '60' }}
              thumbColor={headless ? Colors.primary : Colors.dark.textMuted}
            />
          </View>
        </View>
      </Animated.View>

      {/* Session Management */}
      <Animated.View entering={FadeInDown.delay(400)}>
        <Text style={styles.sectionTitle}>🔑 Session Management</Text>
        <View style={styles.card}>
          <Text style={styles.sessionDesc}>
            To automate authenticated actions on Taobao/JD, you need to provide your session cookies.
            Log in to the platform in your browser, export cookies, and paste them here.
          </Text>

          {['jd', 'taobao', 'pdd'].map((platform) => (
            <Pressable key={platform} style={styles.sessionBtn}>
              <Text style={styles.sessionBtnIcon}>
                {platform === 'jd' ? '🔴' : platform === 'taobao' ? '🟠' : '🟡'}
              </Text>
              <Text style={styles.sessionBtnText}>
                Configure {platform.toUpperCase()} Session
              </Text>
              <Text style={styles.sessionBtnArrow}>›</Text>
            </Pressable>
          ))}
        </View>
      </Animated.View>

      {/* About */}
      <Animated.View entering={FadeInDown.delay(500)}>
        <Text style={styles.sectionTitle}>ℹ️ About</Text>
        <View style={styles.card}>
          <Text style={styles.aboutTitle}>Coupon Hunter v1.0.0</Text>
          <Text style={styles.aboutDesc}>
            AI-powered automated coupon & voucher collector for Chinese e-commerce platforms.
            Uses Vision-Language Models for intelligent page analysis and Playwright Stealth
            for anti-detection browser automation.
          </Text>
          <View style={styles.techStack}>
            <Text style={styles.techTag}>Expo / React Native</Text>
            <Text style={styles.techTag}>Playwright Stealth</Text>
            <Text style={styles.techTag}>Vision AI (VLM)</Text>
            <Text style={styles.techTag}>WebSocket</Text>
          </View>
        </View>
      </Animated.View>

      {/* Save Button */}
      <Animated.View entering={FadeInDown.delay(600)}>
        <Pressable style={styles.saveButton} onPress={handleSave}>
          <Text style={styles.saveButtonText}>💾 Save Settings</Text>
        </Pressable>
      </Animated.View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  content: {
    padding: 20,
    paddingTop: 12,
  },

  // Section
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.dark.text,
    marginBottom: 10,
    marginTop: 8,
  },
  card: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },

  // Labels & Inputs
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.dark.textSecondary,
    marginBottom: 8,
  },
  inputRow: {
    backgroundColor: 'transparent',
  },
  input: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 10,
    padding: 14,
    fontSize: 14,
    color: Colors.dark.text,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  hint: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    marginTop: 6,
    lineHeight: 16,
  },

  // Provider selection
  providerGrid: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: 'transparent',
  },
  providerChip: {
    flex: 1,
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.dark.border,
  },
  providerChipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '10',
  },
  providerIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  providerName: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.dark.textSecondary,
    textAlign: 'center',
  },
  providerNameActive: {
    color: Colors.primary,
  },
  providerModel: {
    fontSize: 9,
    color: Colors.dark.textMuted,
    marginTop: 2,
  },

  // API Key
  apiKeyRow: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: 'transparent',
  },
  toggleBtn: {
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  toggleBtnText: {
    fontSize: 18,
  },

  // Toggle row
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'transparent',
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.dark.text,
  },

  // Session management
  sessionDesc: {
    fontSize: 12,
    color: Colors.dark.textMuted,
    lineHeight: 18,
    marginBottom: 12,
  },
  sessionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 10,
    padding: 14,
    marginBottom: 8,
    gap: 10,
  },
  sessionBtnIcon: {
    fontSize: 20,
  },
  sessionBtnText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.dark.text,
  },
  sessionBtnArrow: {
    fontSize: 20,
    color: Colors.dark.textMuted,
  },

  // About
  aboutTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.dark.text,
    marginBottom: 8,
  },
  aboutDesc: {
    fontSize: 13,
    color: Colors.dark.textSecondary,
    lineHeight: 20,
    marginBottom: 12,
  },
  techStack: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    backgroundColor: 'transparent',
  },
  techTag: {
    backgroundColor: Colors.dark.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
    overflow: 'hidden',
  },

  // Save button
  saveButton: {
    backgroundColor: Colors.primary,
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
});
