/**
 * Task Manager
 *
 * In-memory task state management for automation tasks.
 * Tracks task lifecycle, logs, screenshots, and collected coupons.
 */

import crypto from 'crypto';

export enum TaskStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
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
  cookies: any[];
  options: Record<string, any>;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
  logs: TaskLog[];
  coupons: CollectedCoupon[];
  latestScreenshot?: string;
  error?: string;
}

export class TaskManager {
  private tasks: Map<string, AutomationTask> = new Map();

  createTask(params: {
    platform: string;
    targetUrl: string;
    cookies: any[];
    options: Record<string, any>;
  }): AutomationTask {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const task: AutomationTask = {
      id,
      platform: params.platform,
      targetUrl: params.targetUrl,
      cookies: params.cookies,
      options: params.options,
      status: TaskStatus.PENDING,
      createdAt: now,
      updatedAt: now,
      logs: [],
      coupons: [],
    };

    this.tasks.set(id, task);
    return task;
  }

  getTask(id: string): AutomationTask | undefined {
    return this.tasks.get(id);
  }

  getAllTasks(): AutomationTask[] {
    return Array.from(this.tasks.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  updateTask(id: string, updates: Partial<AutomationTask>): void {
    const task = this.tasks.get(id);
    if (!task) return;

    Object.assign(task, updates, { updatedAt: new Date().toISOString() });
  }

  addLog(id: string, message: string, level: 'info' | 'warn' | 'error' = 'info'): void {
    const task = this.tasks.get(id);
    if (!task) return;

    task.logs.push({
      message,
      level,
      timestamp: new Date().toISOString(),
    });
    task.updatedAt = new Date().toISOString();
  }

  addCoupon(id: string, coupon: { code?: string; description: string; value: string; platform: string }): void {
    const task = this.tasks.get(id);
    if (!task) return;

    task.coupons.push({
      id: crypto.randomUUID(),
      ...coupon,
      collectedAt: new Date().toISOString(),
    });
    task.updatedAt = new Date().toISOString();
  }

  deleteTask(id: string): boolean {
    return this.tasks.delete(id);
  }
}
