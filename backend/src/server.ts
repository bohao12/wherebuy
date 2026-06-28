/**
 * Coupon Hunter - Backend Server
 *
 * Express + WebSocket server for dispatching automation tasks,
 * managing browser sessions, and streaming real-time updates to the frontend.
 */

import express from 'express';
import cors from 'cors';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import dotenv from 'dotenv';
import { BrowserManager } from './services/browserManager';
import { VisionAgent } from './services/visionAgent';
import { JDWorkflow } from './workflows/jdWorkflow';
import { TaobaoWorkflow } from './workflows/taobaoWorkflow';
import { PDDWorkflow } from './workflows/pddWorkflow';
import { TaskManager, TaskStatus, type AutomationTask } from './utils/taskManager';

dotenv.config();

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// --- State ---
const taskManager = new TaskManager();
const browserManager = new BrowserManager();
const visionAgent = new VisionAgent();

// --- WebSocket Connections ---
const clients = new Set<WebSocket>();

wss.on('connection', (ws) => {
  clients.add(ws);
  console.log(`[WS] Client connected. Total: ${clients.size}`);

  // Send current task list on connect
  ws.send(JSON.stringify({
    type: 'init',
    tasks: taskManager.getAllTasks(),
  }));

  ws.on('close', () => {
    clients.delete(ws);
    console.log(`[WS] Client disconnected. Total: ${clients.size}`);
  });
});

function broadcast(data: object) {
  const payload = JSON.stringify(data);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

// --- REST API ---

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

// List supported platforms
app.get('/api/platforms', (_req, res) => {
  res.json({
    platforms: [
      {
        id: 'jd',
        name: '京东 (JD.com)',
        icon: '🔴',
        webSupported: true,
        description: 'Automated coupon collection for JD.com stores and product pages',
      },
      {
        id: 'taobao',
        name: '淘宝 (Taobao)',
        icon: '🟠',
        webSupported: true,
        description: 'Automated coupon collection for Taobao stores, requires login session',
      },
      {
        id: 'pdd',
        name: '拼多多 (Pinduoduo)',
        icon: '🟡',
        webSupported: false,
        description: 'Pinduoduo (limited web support, best via mobile automation)',
      },
    ],
  });
});

// Get all tasks
app.get('/api/tasks', (_req, res) => {
  res.json({ tasks: taskManager.getAllTasks() });
});

// Get single task
app.get('/api/tasks/:id', (req, res) => {
  const task = taskManager.getTask(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  res.json({ task });
});

// Create a new automation task
app.post('/api/tasks', async (req, res) => {
  const { platform, targetUrl, cookies, options } = req.body;

  if (!platform || !targetUrl) {
    return res.status(400).json({ error: 'Missing platform or targetUrl' });
  }

  const task = taskManager.createTask({
    platform,
    targetUrl,
    cookies: cookies || [],
    options: options || {},
  });

  res.status(201).json({ task });

  // Run automation in background
  runAutomation(task);
});

// Cancel a task
app.post('/api/tasks/:id/cancel', (req, res) => {
  const task = taskManager.getTask(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  taskManager.updateTask(task.id, { status: TaskStatus.CANCELLED });
  broadcast({ type: 'task_update', task: taskManager.getTask(task.id) });

  res.json({ success: true });
});

// Submit session cookies for a platform
app.post('/api/session', (req, res) => {
  const { platform, cookies } = req.body;
  if (!platform || !cookies) {
    return res.status(400).json({ error: 'Missing platform or cookies' });
  }

  // Store session cookies in memory (in production, use encrypted storage)
  browserManager.storeSession(platform, cookies);
  res.json({ success: true, message: `Session stored for ${platform}` });
});

// Get latest screenshot for a task
app.get('/api/tasks/:id/screenshot', (req, res) => {
  const task = taskManager.getTask(req.params.id);
  if (!task || !task.latestScreenshot) {
    return res.status(404).json({ error: 'No screenshot available' });
  }
  res.json({ screenshot: task.latestScreenshot });
});

// --- Automation Runner ---

async function runAutomation(task: AutomationTask) {
  try {
    taskManager.updateTask(task.id, { status: TaskStatus.RUNNING });
    broadcast({ type: 'task_update', task: taskManager.getTask(task.id) });

    const emitLog = (message: string, level: 'info' | 'warn' | 'error' = 'info') => {
      taskManager.addLog(task.id, message, level);
      broadcast({
        type: 'task_log',
        taskId: task.id,
        log: { message, level, timestamp: new Date().toISOString() },
      });
    };

    const emitScreenshot = (screenshotBase64: string) => {
      taskManager.updateTask(task.id, { latestScreenshot: screenshotBase64 });
      broadcast({
        type: 'task_screenshot',
        taskId: task.id,
        screenshot: screenshotBase64,
      });
    };

    const emitCoupon = (coupon: { code?: string; description: string; value: string; platform: string }) => {
      taskManager.addCoupon(task.id, coupon);
      broadcast({
        type: 'coupon_found',
        taskId: task.id,
        coupon,
      });
    };

    // Select workflow based on platform
    let workflow;
    switch (task.platform) {
      case 'jd':
        workflow = new JDWorkflow(browserManager, visionAgent);
        break;
      case 'taobao':
        workflow = new TaobaoWorkflow(browserManager, visionAgent);
        break;
      case 'pdd':
        workflow = new PDDWorkflow(browserManager, visionAgent);
        break;
      default:
        throw new Error(`Unsupported platform: ${task.platform}`);
    }

    emitLog(`Starting ${task.platform} automation for: ${task.targetUrl}`);

    await workflow.execute({
      targetUrl: task.targetUrl,
      cookies: task.cookies,
      options: task.options,
      onLog: emitLog,
      onScreenshot: emitScreenshot,
      onCouponFound: emitCoupon,
    });

    taskManager.updateTask(task.id, { status: TaskStatus.COMPLETED });
    emitLog('Task completed successfully');
  } catch (error: any) {
    taskManager.updateTask(task.id, {
      status: TaskStatus.FAILED,
      error: error.message,
    });
    broadcast({ type: 'task_update', task: taskManager.getTask(task.id) });
    console.error(`[Task ${task.id}] Error:`, error);
  }

  broadcast({ type: 'task_update', task: taskManager.getTask(task.id) });
}

// --- Start Server ---

const PORT = parseInt(process.env.PORT || '3001', 10);

server.listen(PORT, () => {
  console.log(`\n🎯 Coupon Hunter Backend running on http://localhost:${PORT}`);
  console.log(`📡 WebSocket server ready`);
  console.log(`🌐 API docs: http://localhost:${PORT}/api/health\n`);
});
