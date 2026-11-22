import crypto from 'node:crypto';
import type { VoucherObservation } from '../models/voucher';
import type { Basket, OptimizationResult } from '../services/basketOptimizer';

export enum TaskStatus {
  PENDING = 'pending', RUNNING = 'running', COMPLETED = 'completed', FAILED = 'failed',
  CANCELLED = 'cancelled', NEEDS_ATTENTION = 'needs_attention',
}
export interface TaskLog { message: string; level: 'info' | 'warn' | 'error'; timestamp: string; }
export interface CollectedCoupon extends VoucherObservation { id: string; collectedAt: string; }
export interface ScanOptions { demo: boolean; maxPages: number; maxScrolls: number; autoClaim?: boolean; maxActions?: number; }
export interface ScanCoverage {
  visitedUrls: string[];
  observations: number;
  stopReason: 'exhausted_visible_links' | 'page_limit' | 'login_required' | 'verification_required' | 'access_denied' | 'action_limit' | 'claim_uncertain' | 'checkout_blocked';
  actions?: number;
  complete: false;
}
export interface AutomationTask {
  id: string; platform: string; targetUrl: string; options: ScanOptions; status: TaskStatus;
  createdAt: string; updatedAt: string; logs: TaskLog[]; coupons: CollectedCoupon[];
  latestScreenshot?: string; error?: string; coverage?: ScanCoverage;
  basket?: Basket;
  optimization?: OptimizationResult;
}
const terminal = new Set([TaskStatus.COMPLETED, TaskStatus.FAILED, TaskStatus.CANCELLED, TaskStatus.NEEDS_ATTENTION]);

export class TaskManager {
  private tasks = new Map<string, AutomationTask>();
  createTask(params: Pick<AutomationTask, 'platform' | 'targetUrl' | 'options' | 'basket'>): AutomationTask {
    if (this.tasks.size >= 100) throw new Error('Task history is full (100 tasks). Restart the local backend to clear it.');
    const now = new Date().toISOString();
    const task: AutomationTask = { ...params, id: crypto.randomUUID(), status: TaskStatus.PENDING,
      createdAt: now, updatedAt: now, logs: [], coupons: [] };
    this.tasks.set(task.id, task);
    return task;
  }
  getTask(id: string) { return this.tasks.get(id); }
  getAllTasks() { return [...this.tasks.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)); }
  updateTask(id: string, updates: Partial<AutomationTask>): void {
    const task = this.tasks.get(id);
    if (!task || terminal.has(task.status)) return;
    Object.assign(task, updates, { updatedAt: new Date().toISOString() });
  }
  addLog(id: string, message: string, level: TaskLog['level'] = 'info'): TaskLog | undefined {
    const task = this.tasks.get(id);
    if (!task || terminal.has(task.status)) return;
    const log = { message, level, timestamp: new Date().toISOString() };
    task.logs.push(log);
    if (task.logs.length > 500) task.logs.shift();
    return log;
  }
  addCoupon(id: string, coupon: VoucherObservation): CollectedCoupon | undefined {
    const task = this.tasks.get(id);
    if (!task || terminal.has(task.status)) return;
    const key = coupon.fingerprint ?? `${coupon.platform}|${coupon.sourceUrl}|${coupon.description}`;
    const existing = task.coupons.find(c => c.fingerprint === key);
    if (existing) {
      if (existing.status === coupon.status && JSON.stringify(existing.claimEvidence) === JSON.stringify(coupon.claimEvidence)) return;
      Object.assign(existing, coupon, { id: existing.id, collectedAt: existing.collectedAt, fingerprint: key });
      task.updatedAt = new Date().toISOString();
      return existing;
    }
    if (task.coupons.length >= 500) return;
    const saved = { ...coupon, fingerprint: key, id: crypto.randomUUID(), collectedAt: new Date().toISOString() };
    task.coupons.push(saved);
    task.updatedAt = saved.collectedAt;
    return saved;
  }
}
