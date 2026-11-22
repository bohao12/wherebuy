import { useEffect, useState } from 'react';
import { api, wsClient, type AutomationTask, type WSMessage } from './api';

export function applyTaskMessage(tasks: AutomationTask[], message: WSMessage): AutomationTask[] {
  if (message.type === 'init') return message.tasks;
  if (message.type === 'task_update') {
    const previous = tasks.find(t => t.id === message.task.id);
    return [{ ...previous, ...message.task }, ...tasks.filter(t => t.id !== message.task.id)]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  return tasks.map(task => {
    if (task.id !== message.taskId) return task;
    if (message.type === 'task_log') return { ...task, logs: [...task.logs, message.log].slice(-500) };
    if (message.type === 'task_screenshot') return { ...task, latestScreenshot: message.screenshot };
    if (message.type === 'coupon_found') {
      return { ...task, coupons: task.coupons.some(c => c.id === message.coupon.id)
        ? task.coupons.map(c => c.id === message.coupon.id ? message.coupon : c)
        : [...task.coupons, message.coupon] };
    }
    return task;
  });
}

export function useTasks() {
  const [tasks, setTasks] = useState<AutomationTask[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    let receivedSnapshot = false;
    const unsubscribe = wsClient.subscribe(message => {
      receivedSnapshot = true;
      setError(null);
      setTasks(previous => applyTaskMessage(previous, message));
    });
    wsClient.connect();
    void api.getTasks().then(snapshot => {
      if (alive && !receivedSnapshot) setTasks(snapshot);
    }).catch(err => { if (alive && !receivedSnapshot) setError(err.message); });
    return () => { alive = false; unsubscribe(); };
  }, []);
  return { tasks, error };
}
