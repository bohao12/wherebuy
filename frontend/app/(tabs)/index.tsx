/**
 * Coupons Tab (Main Dashboard)
 *
 * The primary screen where users:
 * 1. Select a platform (JD, Taobao, PDD)
 * 2. Enter a target URL (store, product, or coupon page)
 * 3. Launch automated coupon collection
 *
 * Features a premium dark design with glassmorphic cards,
 * animated platform selection, and a hero CTA.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform as RNPlatform,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';

import { Text, View } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { api, type Platform, type AutomationTask } from '@/services/api';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Platform data (fallback when backend is unavailable)
const PLATFORMS: Platform[] = [
  { id: 'jd', name: '京东 (JD.com)', icon: '🔴', webSupported: true, description: 'JD.com store & product coupons' },
  { id: 'taobao', name: '淘宝 (Taobao)', icon: '🟠', webSupported: true, description: 'Taobao store coupons (requires login)' },
  { id: 'pdd', name: '拼多多 (PDD)', icon: '🟡', webSupported: false, description: 'Pinduoduo (limited web support)' },
];

export default function CouponsScreen() {
  const [selectedPlatform, setSelectedPlatform] = useState<string>('jd');
  const [targetUrl, setTargetUrl] = useState('');
  const [isLaunching, setIsLaunching] = useState(false);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [recentTasks, setRecentTasks] = useState<AutomationTask[]>([]);

  // Animated glow for the launch button
  const glowOpacity = useSharedValue(0.4);

  useEffect(() => {
    glowOpacity.value = withRepeat(
      withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, []);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  // Check backend health on mount
  useEffect(() => {
    checkBackend();
    loadRecentTasks();
  }, []);

  const checkBackend = async () => {
    try {
      await api.health();
      setBackendStatus('online');
    } catch {
      setBackendStatus('offline');
    }
  };

  const loadRecentTasks = async () => {
    try {
      const tasks = await api.getTasks();
      setRecentTasks(tasks.slice(0, 3));
    } catch {
      // Backend offline
    }
  };

  const handleLaunch = useCallback(async () => {
    if (!targetUrl.trim()) {
      if (RNPlatform.OS === 'web') {
        alert('Please enter a target URL');
      } else {
        Alert.alert('Missing URL', 'Please enter a store or product URL to scan for coupons.');
      }
      return;
    }

    setIsLaunching(true);
    try {
      const task = await api.createTask({
        platform: selectedPlatform,
        targetUrl: targetUrl.trim(),
      });
      setRecentTasks((prev) => [task, ...prev].slice(0, 3));
      setTargetUrl('');
      if (RNPlatform.OS === 'web') {
        alert(`Task started! ID: ${task.id.slice(0, 8)}...`);
      } else {
        Alert.alert('🎯 Task Started', `Scanning ${selectedPlatform.toUpperCase()} for coupons...`);
      }
    } catch (error: any) {
      const msg = error.message || 'Failed to start task';
      if (RNPlatform.OS === 'web') {
        alert(`Error: ${msg}`);
      } else {
        Alert.alert('Error', msg);
      }
    } finally {
      setIsLaunching(false);
    }
  }, [targetUrl, selectedPlatform]);

  const getStatusColor = () => {
    switch (backendStatus) {
      case 'online': return Colors.success;
      case 'offline': return Colors.error;
      default: return Colors.warning;
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Status Bar */}
      <Animated.View entering={FadeInDown.delay(100).springify()} style={styles.statusBar}>
        <View style={styles.statusDot}>
          <View style={[styles.dot, { backgroundColor: getStatusColor() }]} />
          <Text style={styles.statusText}>
            Backend: {backendStatus === 'checking' ? 'Connecting...' : backendStatus}
          </Text>
        </View>
        <Pressable onPress={checkBackend} style={styles.refreshBtn}>
          <Text style={styles.refreshText}>🔄</Text>
        </Pressable>
      </Animated.View>

      {/* Hero Section */}
      <Animated.View entering={FadeInDown.delay(200).springify()} style={styles.heroCard}>
        <Text style={styles.heroEmoji}>🎯</Text>
        <Text style={styles.heroTitle}>AI Coupon Hunter</Text>
        <Text style={styles.heroSubtitle}>
          Automatically search, navigate, and collect coupons from Chinese e-commerce platforms
        </Text>
      </Animated.View>

      {/* Platform Selection */}
      <Animated.View entering={FadeInDown.delay(300).springify()}>
        <Text style={styles.sectionTitle}>Select Platform</Text>
        <View style={styles.platformGrid}>
          {PLATFORMS.map((platform) => (
            <PlatformCard
              key={platform.id}
              platform={platform}
              selected={selectedPlatform === platform.id}
              onPress={() => setSelectedPlatform(platform.id)}
            />
          ))}
        </View>
      </Animated.View>

      {/* URL Input */}
      <Animated.View entering={FadeInDown.delay(400).springify()}>
        <Text style={styles.sectionTitle}>Target URL</Text>
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Enter store, product, or coupon page URL..."
            placeholderTextColor={Colors.dark.textMuted}
            value={targetUrl}
            onChangeText={setTargetUrl}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
        </View>
        <Text style={styles.inputHint}>
          💡 Paste a JD/Taobao store URL or product page link
        </Text>
      </Animated.View>

      {/* Launch Button */}
      <Animated.View entering={FadeInUp.delay(500).springify()} style={styles.launchContainer}>
        <Animated.View style={[styles.launchGlow, glowStyle]} />
        <AnimatedPressable
          style={[styles.launchButton, isLaunching && styles.launchButtonDisabled]}
          onPress={handleLaunch}
          disabled={isLaunching || backendStatus === 'offline'}
        >
          {isLaunching ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Text style={styles.launchIcon}>🚀</Text>
              <Text style={styles.launchText}>Hunt Coupons</Text>
            </>
          )}
        </AnimatedPressable>
      </Animated.View>

      {/* Quick Info Cards */}
      <Animated.View entering={FadeInDown.delay(600).springify()} style={styles.infoGrid}>
        <View style={styles.infoCard}>
          <Text style={styles.infoEmoji}>🤖</Text>
          <Text style={styles.infoTitle}>AI Vision</Text>
          <Text style={styles.infoDesc}>Detects buttons & popups using VLM</Text>
        </View>
        <View style={styles.infoCard}>
          <Text style={styles.infoEmoji}>🛡️</Text>
          <Text style={styles.infoTitle}>Stealth Mode</Text>
          <Text style={styles.infoDesc}>Anti-detection browser automation</Text>
        </View>
        <View style={styles.infoCard}>
          <Text style={styles.infoEmoji}>⚡</Text>
          <Text style={styles.infoTitle}>Deep Search</Text>
          <Text style={styles.infoDesc}>Scrolls, clicks tabs, finds hidden deals</Text>
        </View>
      </Animated.View>

      {/* Recent Tasks */}
      {recentTasks.length > 0 && (
        <Animated.View entering={FadeInDown.delay(700).springify()}>
          <Text style={styles.sectionTitle}>Recent Tasks</Text>
          {recentTasks.map((task) => (
            <View key={task.id} style={styles.recentTask}>
              <View style={styles.recentTaskHeader}>
                <Text style={styles.recentTaskPlatform}>
                  {PLATFORMS.find((p) => p.id === task.platform)?.icon}{' '}
                  {task.platform.toUpperCase()}
                </Text>
                <StatusBadge status={task.status} />
              </View>
              <Text style={styles.recentTaskUrl} numberOfLines={1}>
                {task.targetUrl}
              </Text>
              <Text style={styles.recentTaskMeta}>
                {task.coupons?.length || 0} coupons collected
              </Text>
            </View>
          ))}
        </Animated.View>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

// --- Sub-components ---

function PlatformCard({
  platform,
  selected,
  onPress,
}: {
  platform: Platform;
  selected: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      style={[
        styles.platformCard,
        selected && styles.platformCardSelected,
        !platform.webSupported && styles.platformCardDisabled,
        animatedStyle,
      ]}
      onPress={onPress}
      onPressIn={() => { scale.value = withSpring(0.95); }}
      onPressOut={() => { scale.value = withSpring(1); }}
    >
      <Text style={styles.platformIcon}>{platform.icon}</Text>
      <Text style={[styles.platformName, selected && styles.platformNameSelected]}>
        {platform.name}
      </Text>
      {!platform.webSupported && (
        <Text style={styles.platformBadge}>Mobile Only</Text>
      )}
    </AnimatedPressable>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    pending: Colors.warning,
    running: Colors.info,
    completed: Colors.success,
    failed: Colors.error,
    cancelled: Colors.dark.textMuted,
  };

  return (
    <View style={[styles.badge, { backgroundColor: colors[status] + '20' }]}>
      <Text style={[styles.badgeText, { color: colors[status] || Colors.dark.textMuted }]}>
        {status}
      </Text>
    </View>
  );
}

// --- Styles ---

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark.background,
  },
  content: {
    padding: 20,
    paddingTop: 12,
  },

  // Status bar
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.dark.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  statusDot: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    fontSize: 13,
    color: Colors.dark.textSecondary,
  },
  refreshBtn: {
    padding: 4,
  },
  refreshText: {
    fontSize: 16,
  },

  // Hero
  heroCard: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    marginBottom: 28,
    borderWidth: 1,
    borderColor: Colors.primary + '30',
  },
  heroEmoji: {
    fontSize: 48,
    marginBottom: 12,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.dark.text,
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    fontSize: 14,
    color: Colors.dark.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },

  // Section title
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.dark.text,
    marginBottom: 12,
    letterSpacing: 0.2,
  },

  // Platform grid
  platformGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
    backgroundColor: 'transparent',
  },
  platformCard: {
    flex: 1,
    backgroundColor: Colors.dark.surface,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.dark.border,
  },
  platformCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '10',
  },
  platformCardDisabled: {
    opacity: 0.5,
  },
  platformIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  platformName: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.dark.textSecondary,
    textAlign: 'center',
  },
  platformNameSelected: {
    color: Colors.primary,
  },
  platformBadge: {
    fontSize: 9,
    color: Colors.warning,
    marginTop: 4,
    fontWeight: '600',
  },

  // Input
  inputContainer: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    overflow: 'hidden',
  },
  input: {
    padding: 16,
    fontSize: 15,
    color: Colors.dark.text,
  },
  inputHint: {
    fontSize: 12,
    color: Colors.dark.textMuted,
    marginTop: 8,
    marginBottom: 24,
  },

  // Launch button
  launchContainer: {
    alignItems: 'center',
    marginBottom: 32,
    position: 'relative',
  },
  launchGlow: {
    position: 'absolute',
    width: 200,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
    top: 2,
    // Using shadow for glow effect
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 10,
  },
  launchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 28,
    gap: 8,
    minWidth: 200,
    zIndex: 1,
  },
  launchButtonDisabled: {
    backgroundColor: Colors.dark.surfaceHover,
  },
  launchIcon: {
    fontSize: 20,
  },
  launchText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.3,
  },

  // Info cards
  infoGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 28,
    backgroundColor: 'transparent',
  },
  infoCard: {
    flex: 1,
    backgroundColor: Colors.dark.surface,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  infoEmoji: {
    fontSize: 24,
    marginBottom: 6,
  },
  infoTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.dark.text,
    marginBottom: 4,
  },
  infoDesc: {
    fontSize: 10,
    color: Colors.dark.textMuted,
    textAlign: 'center',
    lineHeight: 14,
  },

  // Recent tasks
  recentTask: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  recentTaskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    backgroundColor: 'transparent',
  },
  recentTaskPlatform: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.dark.text,
  },
  recentTaskUrl: {
    fontSize: 12,
    color: Colors.dark.textSecondary,
    marginBottom: 4,
  },
  recentTaskMeta: {
    fontSize: 11,
    color: Colors.dark.textMuted,
  },

  // Badge
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
});
