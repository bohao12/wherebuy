/**
 * Tasks Tab
 *
 * Shows active and recent automation tasks with:
 * - Real-time log streaming via WebSocket
 * - Live screenshot preview from the automation browser
 * - Task status indicators with animated transitions
 * - Cancel/retry actions
 */

import { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Platform as RNPlatform,
  Alert,
} from 'react-native';
import Animated, { FadeInDown, FadeIn, Layout } from 'react-native-reanimated';

import { Text, View } from '@/components/Themed';
import Colors from '@/constants/Colors';
import { api, wsClient, type AutomationTask, type TaskLog, type WSMessage } from '@/services/api';

export default function TasksScreen() {
  const [tasks, setTasks] = useState<AutomationTask[]>([]);
  const [expandedTask, setExpandedTask] = useState<string | null>(null);
  const [screenshots, setScreenshots] = useState<Record<string, string>>({});
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    // Load existing tasks
    loadTasks();

    // Connect WebSocket for real-time updates
    wsClient.connect();
    const unsubscribe = wsClient.subscribe(handleWSMessage);

    return () => {
      unsubscribe();
    };
  }, []);

  const loadTasks = async () => {
    try {
      const taskList = await api.getTasks();
      setTasks(taskList);
    } catch {
      // Backend offline
    }
  };

  const handleWSMessage = (msg: WSMessage) => {
    switch (msg.type) {
      case 'init':
        setTasks(msg.tasks);
        break;
      case 'task_update':
        setTasks((prev) =>
          prev.map((t) => (t.id === msg.task.id ? msg.task : t))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        );
        break;
      case 'task_log':
        setTasks((prev) =>
          prev.map((t) =>
            t.id === msg.taskId
              ? { ...t, logs: [...t.logs, msg.log] }
              : t
          )
        );
        break;
      case 'task_screenshot':
        setScreenshots((prev) => ({ ...prev, [msg.taskId]: msg.screenshot }));
        break;
      case 'coupon_found':
        setTasks((prev) =>
          prev.map((t) =>
            t.id === msg.taskId
              ? { ...t, coupons: [...(t.coupons || []), msg.coupon] }
              : t
          )
        );
        break;
    }
  };

  const handleCancel = async (taskId: string) => {
    try {
      await api.cancelTask(taskId);
      loadTasks();
    } catch (error: any) {
      if (RNPlatform.OS === 'web') {
        alert(error.message);
      } else {
        Alert.alert('Error', error.message);
      }
    }
  };

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { color: string; icon: string; label: string }> = {
      pending: { color: Colors.warning, icon: '⏳', label: 'Pending' },
      running: { color: Colors.info, icon: '🔄', label: 'Running' },
      completed: { color: Colors.success, icon: '✅', label: 'Completed' },
      failed: { color: Colors.error, icon: '❌', label: 'Failed' },
      cancelled: { color: Colors.dark.textMuted, icon: '🚫', label: 'Cancelled' },
    };
    return configs[status] || configs.pending;
  };

  const getPlatformInfo = (id: string) => {
    const platforms: Record<string, { name: string; icon: string }> = {
      jd: { name: 'JD.com', icon: '🔴' },
      taobao: { name: 'Taobao', icon: '🟠' },
      pdd: { name: 'PDD', icon: '🟡' },
    };
    return platforms[id] || { name: id, icon: '🔵' };
  };

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header Summary */}
      <Animated.View entering={FadeInDown.delay(100)} style={styles.summaryBar}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryCount}>
            {tasks.filter((t) => t.status === 'running').length}
          </Text>
          <Text style={styles.summaryLabel}>Running</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryCount}>
            {tasks.reduce((sum, t) => sum + (t.coupons?.length || 0), 0)}
          </Text>
          <Text style={styles.summaryLabel}>Coupons</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryCount}>{tasks.length}</Text>
          <Text style={styles.summaryLabel}>Total Tasks</Text>
        </View>
      </Animated.View>

      {/* Empty State */}
      {tasks.length === 0 && (
        <Animated.View entering={FadeIn.delay(300)} style={styles.emptyState}>
          <Text style={styles.emptyIcon}>⚡</Text>
          <Text style={styles.emptyTitle}>No Tasks Yet</Text>
          <Text style={styles.emptyDesc}>
            Go to the Coupons tab to launch your first automated coupon hunt!
          </Text>
        </Animated.View>
      )}

      {/* Task List */}
      {tasks.map((task, index) => {
        const statusConfig = getStatusConfig(task.status);
        const platformInfo = getPlatformInfo(task.platform);
        const isExpanded = expandedTask === task.id;
        const screenshot = screenshots[task.id] || task.latestScreenshot;

        return (
          <Animated.View
            key={task.id}
            entering={FadeInDown.delay(150 + index * 80)}
            layout={Layout.springify()}
          >
            <Pressable
              style={[styles.taskCard, isExpanded && styles.taskCardExpanded]}
              onPress={() => setExpandedTask(isExpanded ? null : task.id)}
            >
              {/* Task Header */}
              <View style={styles.taskHeader}>
                <View style={styles.taskHeaderLeft}>
                  <Text style={styles.taskPlatformIcon}>{platformInfo.icon}</Text>
                  <View style={{ backgroundColor: 'transparent' }}>
                    <Text style={styles.taskPlatformName}>{platformInfo.name}</Text>
                    <Text style={styles.taskTime}>
                      {new Date(task.createdAt).toLocaleTimeString()}
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: statusConfig.color + '20' },
                  ]}
                >
                  <Text style={{ fontSize: 12 }}>{statusConfig.icon}</Text>
                  <Text style={[styles.statusPillText, { color: statusConfig.color }]}>
                    {statusConfig.label}
                  </Text>
                </View>
              </View>

              {/* URL */}
              <Text style={styles.taskUrl} numberOfLines={1}>
                {task.targetUrl}
              </Text>

              {/* Coupon Count */}
              <View style={styles.taskStats}>
                <Text style={styles.taskStatsText}>
                  🎫 {task.coupons?.length || 0} coupons collected
                </Text>
                {task.status === 'running' && (
                  <Pressable
                    style={styles.cancelBtn}
                    onPress={() => handleCancel(task.id)}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </Pressable>
                )}
              </View>

              {/* Expanded: Screenshot + Logs */}
              {isExpanded && (
                <Animated.View entering={FadeIn.duration(300)} style={styles.expandedContent}>
                  {/* Screenshot */}
                  {screenshot && (
                    <View style={styles.screenshotContainer}>
                      <Text style={styles.sectionLabel}>📷 Live Preview</Text>
                      <Image
                        source={{ uri: `data:image/jpeg;base64,${screenshot}` }}
                        style={styles.screenshot}
                        resizeMode="contain"
                      />
                    </View>
                  )}

                  {/* Logs */}
                  <View style={styles.logsContainer}>
                    <Text style={styles.sectionLabel}>📋 Logs</Text>
                    <ScrollView style={styles.logScroll} nestedScrollEnabled>
                      {(task.logs || []).slice(-20).map((log, i) => (
                        <View key={i} style={styles.logEntry}>
                          <Text
                            style={[
                              styles.logText,
                              log.level === 'error' && styles.logError,
                              log.level === 'warn' && styles.logWarn,
                            ]}
                          >
                            {log.message}
                          </Text>
                        </View>
                      ))}
                      {(task.logs || []).length === 0 && (
                        <Text style={styles.logEmpty}>No logs yet...</Text>
                      )}
                    </ScrollView>
                  </View>

                  {/* Error */}
                  {task.error && (
                    <View style={styles.errorBox}>
                      <Text style={styles.errorText}>❌ {task.error}</Text>
                    </View>
                  )}
                </Animated.View>
              )}
            </Pressable>
          </Animated.View>
        );
      })}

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

  // Summary bar
  summaryBar: {
    flexDirection: 'row',
    backgroundColor: Colors.dark.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  summaryCount: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.primary,
  },
  summaryLabel: {
    fontSize: 11,
    color: Colors.dark.textMuted,
    marginTop: 2,
    fontWeight: '600',
  },
  summaryDivider: {
    width: 1,
    backgroundColor: Colors.dark.border,
    marginVertical: 4,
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

  // Task card
  taskCard: {
    backgroundColor: Colors.dark.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.dark.border,
  },
  taskCardExpanded: {
    borderColor: Colors.primary + '40',
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    backgroundColor: 'transparent',
  },
  taskHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'transparent',
  },
  taskPlatformIcon: {
    fontSize: 24,
  },
  taskPlatformName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.dark.text,
  },
  taskTime: {
    fontSize: 11,
    color: Colors.dark.textMuted,
  },
  taskUrl: {
    fontSize: 12,
    color: Colors.dark.textSecondary,
    marginBottom: 8,
  },
  taskStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  taskStatsText: {
    fontSize: 12,
    color: Colors.dark.textMuted,
  },

  // Status pill
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 4,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },

  // Cancel button
  cancelBtn: {
    backgroundColor: Colors.error + '20',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  cancelBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.error,
  },

  // Expanded content
  expandedContent: {
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.dark.border,
    paddingTop: 12,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.dark.textSecondary,
    marginBottom: 8,
  },

  // Screenshot
  screenshotContainer: {
    marginBottom: 12,
    backgroundColor: 'transparent',
  },
  screenshot: {
    width: '100%',
    height: 200,
    borderRadius: 10,
    backgroundColor: Colors.dark.surfaceElevated,
  },

  // Logs
  logsContainer: {
    backgroundColor: 'transparent',
  },
  logScroll: {
    maxHeight: 200,
    backgroundColor: Colors.dark.surfaceElevated,
    borderRadius: 10,
    padding: 10,
  },
  logEntry: {
    marginBottom: 4,
    backgroundColor: 'transparent',
  },
  logText: {
    fontSize: 11,
    color: Colors.dark.textSecondary,
    fontFamily: RNPlatform.OS === 'web' ? 'monospace' : 'Courier',
    lineHeight: 16,
  },
  logError: {
    color: Colors.error,
  },
  logWarn: {
    color: Colors.warning,
  },
  logEmpty: {
    fontSize: 12,
    color: Colors.dark.textMuted,
    fontStyle: 'italic',
  },

  // Error
  errorBox: {
    marginTop: 8,
    backgroundColor: Colors.error + '15',
    borderRadius: 8,
    padding: 10,
  },
  errorText: {
    fontSize: 12,
    color: Colors.error,
  },
});
