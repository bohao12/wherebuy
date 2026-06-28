/**
 * API Service
 *
 * Handles all communication with the Coupon Hunter backend,
 * including REST API calls and WebSocket real-time updates.
 */

import { API_BASE_URL, WS_URL } from '@/constants/Api';

// --- Types ---

export interface Platform {
  id: string;
  name: string;
  icon: string;
  webSupported: boolean;
  description: string;
}

export interface TaskLog {
  message: string;
  level: 'info' | 'warn' | 'error';
  timestamp: string;
}

export interface CollectedCoupon {
  id: string;
  code?: string;
  description: string;
  value: string;
  platform: string;
  collectedAt: string;
}

export interface AutomationTask {
  id: string;
  platform: string;
  targetUrl: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  createdAt: string;
  updatedAt: string;
  logs: TaskLog[];
  coupons: CollectedCoupon[];
  latestScreenshot?: string;
  error?: string;
}

export type WSMessage =
  | { type: 'init'; tasks: AutomationTask[] }
  | { type: 'task_update'; task: AutomationTask }
  | { type: 'task_log'; taskId: string; log: TaskLog }
  | { type: 'task_screenshot'; taskId: string; screenshot: string }
  | { type: 'coupon_found'; taskId: string; coupon: CollectedCoupon };

// --- REST API ---

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(error.error || `API error: ${response.status}`);
  }

  return response.json();
}

export const api = {
  /** Check backend health */
  health: () => apiFetch<{ status: string; uptime: number }>('/api/health'),

  /** Get supported platforms */
  getPlatforms: () =>
    apiFetch<{ platforms: Platform[] }>('/api/platforms').then((r) => r.platforms),

  /** Get all tasks */
  getTasks: () =>
    apiFetch<{ tasks: AutomationTask[] }>('/api/tasks').then((r) => r.tasks),

  /** Get a single task */
  getTask: (id: string) =>
    apiFetch<{ task: AutomationTask }>(`/api/tasks/${id}`).then((r) => r.task),

  /** Create a new automation task */
  createTask: (params: { platform: string; targetUrl: string; cookies?: any[]; options?: any }) =>
    apiFetch<{ task: AutomationTask }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(params),
    }).then((r) => r.task),

  /** Cancel a task */
  cancelTask: (id: string) =>
    apiFetch<{ success: boolean }>(`/api/tasks/${id}/cancel`, { method: 'POST' }),

  /** Submit session cookies */
  submitSession: (platform: string, cookies: any[]) =>
    apiFetch<{ success: boolean }>('/api/session', {
      method: 'POST',
      body: JSON.stringify({ platform, cookies }),
    }),

  /** Get task screenshot */
  getScreenshot: (id: string) =>
    apiFetch<{ screenshot: string }>(`/api/tasks/${id}/screenshot`).then((r) => r.screenshot),
};

// --- WebSocket ---

export type WSEventHandler = (message: WSMessage) => void;

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private handlers: Set<WSEventHandler> = new Set();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;

  connect(): void {
    if (this.ws?.readyState === WebSocket.OPEN) return;

    try {
      this.ws = new WebSocket(WS_URL);

      this.ws.onopen = () => {
        console.log('[WS] Connected');
        this.reconnectAttempts = 0;
      };

      this.ws.onmessage = (event) => {
        try {
          const data: WSMessage = JSON.parse(event.data);
          for (const handler of this.handlers) {
            handler(data);
          }
        } catch (e) {
          console.error('[WS] Parse error:', e);
        }
      };

      this.ws.onclose = () => {
        console.log('[WS] Disconnected');
        this.scheduleReconnect();
      };

      this.ws.onerror = (error) => {
        console.error('[WS] Error:', error);
      };
    } catch (error) {
      console.error('[WS] Connection failed:', error);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) return;

    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      console.log(`[WS] Reconnecting (attempt ${this.reconnectAttempts})...`);
      this.connect();
    }, delay);
  }

  subscribe(handler: WSEventHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  disconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }
}

export const wsClient = new WebSocketClient();
