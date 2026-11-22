/**
 * History Tab
 *
 * Shows all collected coupons across all tasks, grouped by platform.
 * Features:
 * - Filterable by platform
 * - Copy coupon codes to clipboard
 * - Stats summary (total coupons, total value)
 */

import { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  ScrollView,
  Pressable,
  Platform as RNPlatform,
  Linking,
} from 'react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';

import { Text, View } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { type CollectedCoupon } from '@/services/api';
import { useTasks } from '@/services/useTasks';

type PlatformFilter = 'all' | 'shopee' | 'lazada';

export default function HistoryScreen() {
  const { tasks, error } = useTasks();
  const [filter, setFilter] = useState<PlatformFilter>('all');

  // Collect all coupons from all tasks
  const allCoupons = useMemo(() => {
    const coupons: (CollectedCoupon & { taskUrl?: string })[] = [];
    for (const task of tasks) {
      for (const coupon of task.coupons || []) {
        coupons.push({ ...coupon, taskUrl: task.targetUrl });
      }
    }
    return coupons.sort(
      (a, b) => new Date(b.collectedAt).getTime() - new Date(a.collectedAt).getTime()
    );
  }, [tasks]);

  const filteredCoupons = useMemo(
    () => (filter === 'all' ? allCoupons : allCoupons.filter((c) => c.platform === filter)),
    [allCoupons, filter]
  );

  const stats = useMemo(() => {
    const platforms = new Set(allCoupons.map((c) => c.platform));
    return {
      total: allCoupons.length,
      platforms: platforms.size,
      shopee: allCoupons.filter((c) => c.platform === 'shopee').length,
      lazada: allCoupons.filter((c) => c.platform === 'lazada').length,

    };
  }, [allCoupons]);

  const getPlatformColor = (id: string) => {
    const colors: Record<string, string> = {
      shopee: '#EE4D2D',
      lazada: '#168BFF',
      jd: Colors.jd,
      taobao: Colors.taobao,
      pdd: Colors.pdd,
    };
    return colors[id] || Colors.primary;
  };

  const getPlatformIcon = (id: string) => {
    const icons: Record<string, string> = {
      shopee: '🟠',
      lazada: '🔵',
      jd: '🔴',
      taobao: '🟠',
      pdd: '🟡',
    };
    return icons[id] || '🔵';
  };

  const handleCopyCoupon = async (code: string) => {
    if (RNPlatform.OS === 'web') {
      try {
        await navigator.clipboard.writeText(code);
        alert('Coupon code copied!');
      } catch {
        alert('Failed to copy');
      }
    }
  };

  const filters: { id: PlatformFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'shopee', label: '🟠 Shopee' },
    { id: 'lazada', label: '🔵 Lazada' },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {error && <Text>Connection error: {error}</Text>}
      <Text style={styles.emptyDesc}>Claim state and purchase eligibility are separate. Demo entries are fictional; history resets when the backend restarts.</Text>
      {/* Stats Summary */}
      <Animated.View entering={FadeInDown.delay(100)} style={styles.statsCard}>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total Coupons</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: Colors.jd }]}>{stats.shopee}</Text>
            <Text style={styles.statLabel}>Shopee</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: Colors.taobao }]}>{stats.lazada}</Text>
            <Text style={styles.statLabel}>Lazada</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={[styles.statNumber, { color: Colors.pdd }]}>{allCoupons.filter(c => c.source === 'demo').length}</Text>
            <Text style={styles.statLabel}>Demo</Text>
          </View>
        </View>
      </Animated.View>

      {/* Filters */}
      <Animated.View entering={FadeInDown.delay(200)} style={styles.filterRow}>
        {filters.map((f) => (
          <Pressable
            key={f.id}
            style={[styles.filterChip, filter === f.id && styles.filterChipActive]}
            onPress={() => setFilter(f.id)}
          >
            <Text
              style={[
                styles.filterChipText,
                filter === f.id && styles.filterChipTextActive,
              ]}
            >
              {f.label}
            </Text>
          </Pressable>
        ))}
      </Animated.View>

      {/* Empty State */}
      {filteredCoupons.length === 0 && (
        <Animated.View entering={FadeIn.delay(300)} style={styles.emptyState}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyTitle}>No Coupons Yet</Text>
          <Text style={styles.emptyDesc}>
            Discovered vouchers will appear here. Start a scan from the Coupons tab.
          </Text>
        </Animated.View>
      )}

      {/* Coupon List */}
      {filteredCoupons.map((coupon, index) => (
        <Animated.View
          key={coupon.id}
          entering={FadeInDown.delay(250 + index * 50)}
        >
          <View style={styles.couponCard}>
            {/* Left accent bar */}
            <View
              style={[
                styles.couponAccent,
                { backgroundColor: getPlatformColor(coupon.platform) },
              ]}
            />

            <View style={styles.couponContent}>
              <View style={styles.couponHeader}>
                <Text style={styles.couponPlatform}>
                  {getPlatformIcon(coupon.platform)} {coupon.platform.toUpperCase()}
                </Text>
                <Text style={styles.couponValue}>{coupon.value}</Text>
              </View>

              <Text style={styles.couponTime}>{coupon.source === 'demo' ? 'DEMO · Fictional voucher' : 'Discovered · Eligibility unverified'}</Text>
              <Text style={styles.couponTime}>Claim state: {(coupon.status || 'discovered').replace(/_/g, ' ')}</Text>
              {coupon.claimEvidence && <Text style={styles.couponTime} selectable>
                Evidence: {coupon.claimEvidence.beforeLabel ? `${coupon.claimEvidence.beforeLabel} → ` : ''}{coupon.claimEvidence.afterLabel || coupon.claimEvidence.detail}
              </Text>}
              <Text style={styles.couponDescription} selectable>
                {coupon.description}
              </Text>

              {coupon.sourceUrl && coupon.source !== 'demo' && (
                <Pressable onPress={() => { void Linking.openURL(coupon.sourceUrl!).catch(() => {}); }}>
                  <Text style={styles.copyBtnText}>Open source to check / claim</Text>
                </Pressable>
              )}
              <View style={styles.couponFooter}>
                <Text style={styles.couponTime}>
                  {new Date(coupon.collectedAt).toLocaleString()}
                </Text>

                {coupon.code && RNPlatform.OS === 'web' && (
                  <Pressable
                    style={styles.copyBtn}
                    onPress={() => handleCopyCoupon(coupon.code!)}
                  >
                    <Text style={styles.copyBtnText}>📋 {coupon.code}</Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>
        </Animated.View>
      ))}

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

  // Stats
  statsCard: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.primary,
  },
  statLabel: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    marginTop: 2,
    fontWeight: '600',
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: Colors.dark.border,
  },

  // Filters
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.dark.surface,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  filterChipActive: {
    backgroundColor: Colors.primary + '20',
    borderColor: Colors.primary,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.dark.textSecondary,
  },
  filterChipTextActive: {
    color: Colors.primary,
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.dark.text,
    marginBottom: 8,
  },
  emptyDesc: {
    fontSize: 14,
    color: Colors.dark.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 40,
  },

  // Coupon card
  couponCard: {
    flexDirection: 'row',
    backgroundColor: Colors.dark.surface,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    overflow: 'hidden',
  },
  couponAccent: {
    width: 4,
  },
  couponContent: {
    flex: 1,
    padding: 14,
    backgroundColor: 'transparent',
  },
  couponHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    backgroundColor: 'transparent',
  },
  couponPlatform: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.dark.textSecondary,
  },
  couponValue: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.primary,
  },
  couponDescription: {
    fontSize: 13,
    color: Colors.dark.text,
    marginBottom: 8,
    lineHeight: 18,
  },
  couponFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  couponTime: {
    fontSize: 10,
    color: Colors.dark.textMuted,
  },
  copyBtn: {
    backgroundColor: Colors.dark.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  copyBtnText: {
    fontSize: 11,
    color: Colors.dark.textSecondary,
    fontFamily: RNPlatform.OS === 'web' ? 'monospace' : 'Courier',
  },
});
