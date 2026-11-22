/**
 * API Service
 *
 * Handles all communication with the WhereBuy backend,
 * including REST API calls and WebSocket real-time updates.
 */

import { API_BASE_URL, WS_URL } from '@/constants/Api';

// --- Types ---

export interface Platform {
  id: string;
  name: string;
  icon: string;
  webSupported: boolean;
  enabled: boolean;
  homeUrl?: string;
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
  sourceUrl?: string;
  source?: 'web_dom' | 'demo';
  status?: 'discovered' | 'claiming' | 'claimed' | 'already_claimed' | 'unavailable' | 'claim_failed' | 'claim_unknown';
  claimEvidence?: { result: string; observedAt: string; beforeLabel?: string; afterLabel?: string; detail: string };
  eligibility?: 'unknown';
  currency?: 'SGD';
  minSpendCents?: number;
  capCents?: number;
}

export interface AutomationTask {
  id: string;
  platform: string;
  targetUrl: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled' | 'needs_attention';
  options: { demo: boolean; maxPages: number; maxScrolls: number; autoClaim?: boolean; maxActions?: number };
  optimization?: { baseCents: number; payableCents: number; savingsCents: number;
    selected: { id: string; label: string; savingsCents: number }[]; excluded: { id: string; reason: string }[];
    evaluatedCombinations: number; guarantee: string; checkoutVerified: false; evaluatedAt: string };
  coverage?: { visitedUrls: string[]; observations: number; stopReason: string; complete: false };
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

async function apiFetch<T>(path: string, options?: RequestInit, timeoutMs = 15000): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      signal: options?.signal ?? controller.signal,
      headers: { 'Content-Type': 'application/json', ...options?.headers },
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(error.error || `API error: ${response.status}`);
    }
    return await response.json();
  } finally { clearTimeout(timeout); }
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
  createTask: (params: { platform: string; targetUrl: string; cookies?: any[]; options?: any; basket?: any }) =>
    apiFetch<{ task: AutomationTask }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(params),
    }).then((r) => r.task),

  /** Cancel a task */
  cancelTask: (id: string) =>
    apiFetch<{ success: boolean }>(`/api/tasks/${id}/cancel`, { method: 'POST' }),

  /** Submit session cookies */
  sessionStatus: (platform: string) => apiFetch<{ saved: boolean; loginOpen: boolean; authenticated: 'unknown' }>(`/api/session/${platform}`),
  startLogin: (platform: string) => apiFetch<{ success: boolean }>(`/api/session/${platform}/login`, { method: 'POST' }, 45000),
  finishLogin: (platform: string) => apiFetch<{ success: boolean }>(`/api/session/${platform}/complete`, { method: 'POST' }),
  clearSession: (platform: string) => apiFetch<{ success: boolean }>(`/api/session/${platform}`, { method: 'DELETE' }),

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
  private stopped = false;

  connect(): void {
    this.stopped = false;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);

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
        if (!this.stopped) this.scheduleReconnect();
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
    if (this.stopped || this.reconnectAttempts >= this.maxReconnectAttempts) return;

    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      console.log(`[WS] Reconnecting (attempt ${this.reconnectAttempts})...`);
      this.connect();
    }, delay);
  }

  subscribe(handler: WSEventHandler): () => void {
    this.handlers.add(handler);
    return () => { this.handlers.delete(handler); };
  }

  disconnect(): void {
    this.stopped = true;
    this.reconnectAttempts = 0;
    if (this.ws) this.ws.onclose = null;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }
}

export const wsClient = new WebSocketClient();
