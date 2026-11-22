import express from 'express';
import cors from 'cors';
import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import dotenv from 'dotenv';
import { BrowserManager, validateCookies, type SessionCookie } from './services/browserManager';
import { ShopeeWorkflow } from './workflows/shopeeWorkflow';
import { LazadaWorkflow } from './workflows/lazadaWorkflow';
import type { DiscoveryContext } from './workflows/singaporeWorkflow';
import { platforms, requirePlatform, validateTargetUrl, type SingaporePlatform } from './platforms';
import { TaskManager, TaskStatus, type AutomationTask, type ScanOptions, type ScanCoverage } from './utils/taskManager';
import { optimizeBasket, validateBasket } from './services/basketOptimizer';
import { demoBasket } from './services/demoPricing';

dotenv.config();

export function validateOptions(value: unknown): ScanOptions {
  const input = value ?? {};
  if (typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid scan options.');
  const options = input as Record<string, unknown>;
  if (Object.keys(options).some(key => !['demo', 'maxPages', 'maxScrolls', 'autoClaim', 'maxActions'].includes(key))) throw new Error('Unknown scan option.');
  if (options.demo !== undefined && typeof options.demo !== 'boolean') throw new Error('demo must be a boolean.');
  if (options.autoClaim !== undefined && typeof options.autoClaim !== 'boolean') throw new Error('autoClaim must be a boolean.');
  const bounded = (value: unknown, fallback: number, maximum: number) => {
    if (value === undefined) return fallback;
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > maximum) throw new Error(`Scan limits must be integers from 1 to ${maximum}.`);
    return value;
  };
  return { demo: options.demo === true, maxPages: bounded(options.maxPages, 3, 5), maxScrolls: bounded(options.maxScrolls, 3, 8),
    autoClaim: options.autoClaim === true, maxActions: bounded(options.maxActions, 20, 30) };
}

// Screenshots are fetched separately. Session cookies never enter the task model.
function publicTask(task: AutomationTask) {
  const { latestScreenshot, ...result } = task;
  return result;
}

interface Dependencies {
  browserManager?: BrowserManager;
  workflowFactory?: (platform: SingaporePlatform) => { execute(ctx: DiscoveryContext): Promise<ScanCoverage> };
}

export function createApplication(dependencies: Dependencies = {}) {
  const app = express();
  const server = http.createServer(app);
  const origins = (process.env.ALLOWED_ORIGINS || 'http://localhost:8081,http://127.0.0.1:8081,http://localhost:19006,http://127.0.0.1:19006').split(',').map(s => s.trim());
  const allowed = (origin?: string) => !origin || origins.includes(origin);
  const wss = new WebSocketServer({ server, maxPayload: 1024,
    verifyClient: (info: { origin: string }) => allowed(info.origin) });
  app.use((req, res, next) => {
    if (!allowed(req.headers.origin)) { res.status(403).json({ error: 'Origin is not allowed.' }); return; }
    next();
  });
  app.use(cors({ origin: origins }));
  app.use(express.json({ limit: '256kb' }));
  const taskManager = new TaskManager();
  const browserManager = dependencies.browserManager ?? new BrowserManager();
  const active = new Map<string, AbortController>();
  const running = new Set<Promise<void>>();
  const workflowFactory = dependencies.workflowFactory ?? ((platform: SingaporePlatform) =>
    platform === 'shopee' ? new ShopeeWorkflow(browserManager) : new LazadaWorkflow(browserManager));

  function broadcast(data: object) {
    const payload = JSON.stringify(data);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN && client.bufferedAmount < 2_000_000) client.send(payload);
    }
  }
  const publish = (task: AutomationTask) => broadcast({ type: 'task_update', task: publicTask(task) });
  wss.on('connection', ws => {
    ws.on('error', () => {});
    ws.send(JSON.stringify({ type: 'init', tasks: taskManager.getAllTasks().map(publicTask) }));
  });
  app.get('/api/health', (_req, res) => { res.json({ status: 'ok', uptime: process.uptime() }); });
  app.get('/api/platforms', (_req, res) => { res.json({ platforms }); });
  app.get('/api/tasks', (_req, res) => { res.json({ tasks: taskManager.getAllTasks().map(publicTask) }); });
  app.get('/api/tasks/:id', (req, res) => {
    const task = taskManager.getTask(req.params.id);
    if (!task) { res.status(404).json({ error: 'Task not found' }); return; }
    res.json({ task: publicTask(task) });
  });
  app.post('/api/tasks', (req, res) => {
    try {
      const platform = requirePlatform(req.body?.platform);
      const targetUrl = validateTargetUrl(platform, req.body?.targetUrl);
      const options = validateOptions(req.body?.options);
      const basket = req.body?.basket !== undefined ? validateBasket(req.body.basket) : options.demo ? demoBasket(platform) : undefined;
      if (basket && basket.platform !== platform) throw new Error('Basket and task must use the same platform.');
      const cookies = req.body?.cookies === undefined ? undefined : validateCookies(platform, req.body.cookies);
      if (active.size >= 2) { res.status(429).json({ error: 'Two scans are already active. Wait or cancel one.' }); return; }
      const task = taskManager.createTask({ platform, targetUrl, options, basket });
      const controller = new AbortController();
      active.set(task.id, controller);
      res.status(201).json({ task: publicTask(task) });
      publish(task);
      const work = runAutomation(task, platform, cookies, controller);
      running.add(work);
      void work.finally(() => running.delete(work));
    } catch (error) { res.status(400).json({ error: (error as Error).message }); }
  });
  app.post('/api/tasks/:id/cancel', (req, res) => {
    const task = taskManager.getTask(req.params.id);
    if (!task) { res.status(404).json({ error: 'Task not found' }); return; }
    if (![TaskStatus.PENDING, TaskStatus.RUNNING].includes(task.status)) {
      res.status(409).json({ error: 'Task has already ended.' }); return;
    }
    taskManager.updateTask(task.id, { status: TaskStatus.CANCELLED });
    active.get(task.id)?.abort();
    publish(task);
    res.json({ success: true });
  });
  app.post('/api/session', (req, res) => {
    try {
      const platform = requirePlatform(req.body?.platform);
      const cookies = validateCookies(platform, req.body?.cookies);
      browserManager.storeSession(platform, cookies);
      res.json({ success: true });
    } catch (error) { res.status(400).json({ error: (error as Error).message }); }
  });
  app.post('/api/optimize', (req, res) => {
    try { res.json({ optimization: optimizeBasket(req.body?.basket, req.body?.rules) }); }
    catch (error) { res.status(400).json({ error: (error as Error).message }); }
  });
  app.get('/api/session/:platform', (req, res) => {
    try { res.json(browserManager.sessionStatus(requirePlatform(req.params.platform))); }
    catch (error) { res.status(400).json({ error: (error as Error).message }); }
  });
  app.post('/api/session/:platform/login', async (req, res) => {
    try {
      const platform = requirePlatform(req.params.platform);
      await browserManager.startLogin(platform);
      res.json({ success: true, ...browserManager.sessionStatus(platform) });
    } catch (error) { res.status(400).json({ error: (error as Error).message }); }
  });
  app.post('/api/session/:platform/complete', async (req, res) => {
    try { await browserManager.finishLogin(requirePlatform(req.params.platform)); res.json({ success: true }); }
    catch (error) { res.status(400).json({ error: (error as Error).message }); }
  });
  app.delete('/api/session/:platform', async (req, res) => {
    try { await browserManager.clearSession(requirePlatform(req.params.platform)); res.json({ success: true }); }
    catch (error) { res.status(400).json({ error: (error as Error).message }); }
  });
  app.get('/api/tasks/:id/screenshot', (req, res) => {
    const screenshot = taskManager.getTask(req.params.id)?.latestScreenshot;
    if (!screenshot) { res.status(404).json({ error: 'No screenshot available' }); return; }
    res.json({ screenshot });
  });
  app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(error.status === 413 ? 413 : 400).json({ error: 'Invalid request body.' });
  });

  async function runAutomation(task: AutomationTask, platform: SingaporePlatform,
    cookies: SessionCookie[] | undefined, controller: AbortController) {
    const timer = setTimeout(() => controller.abort(new Error('Scan time limit reached (90 seconds).')), 90000);
    const live = () => !controller.signal.aborted && task.status === TaskStatus.RUNNING;
    try {
      taskManager.updateTask(task.id, { status: TaskStatus.RUNNING });
      publish(task);
      const coverage = await workflowFactory(platform).execute({
        targetUrl: task.targetUrl, cookies, options: task.options, signal: controller.signal,
        onLog: (message, level = 'info') => {
          if (!live()) return;
          const log = taskManager.addLog(task.id, message, level);
          if (log) broadcast({ type: 'task_log', taskId: task.id, log });
        },
        onScreenshot: screenshot => {
          if (!live()) return;
          taskManager.updateTask(task.id, { latestScreenshot: screenshot });
          broadcast({ type: 'task_screenshot', taskId: task.id, screenshot });
        },
        onCouponFound: coupon => {
          if (!live()) return;
          const saved = taskManager.addCoupon(task.id, coupon);
          if (saved) broadcast({ type: 'coupon_found', taskId: task.id, coupon: saved });
        },
      });
      controller.signal.throwIfAborted();
      const blocked = ['login_required', 'verification_required', 'access_denied', 'claim_uncertain', 'checkout_blocked'].includes(coverage.stopReason);
      const optimization = task.basket ? optimizeBasket(task.basket, task.coupons.flatMap(c => c.pricingRule ? [c.pricingRule] : [])) : undefined;
      if (optimization) optimization.excluded.push(...task.coupons.filter(c => !c.pricingRule).map(c => ({ id: c.id, reason: 'pricing_rules_incomplete' })));
      taskManager.updateTask(task.id, { coverage, optimization,
        status: blocked ? TaskStatus.NEEDS_ATTENTION : TaskStatus.COMPLETED });
    } catch (error) {
      taskManager.updateTask(task.id, { status: TaskStatus.FAILED,
        error: controller.signal.aborted ? String(controller.signal.reason?.message || 'Scan stopped') : (error as Error).message });
    } finally {
      clearTimeout(timer);
      active.delete(task.id);
      publish(task);
    }
  }

  async function close() {
    for (const controller of active.values()) controller.abort();
    await Promise.allSettled([...running]);
    for (const client of wss.clients) client.terminate();
    await new Promise<void>(resolve => wss.close(() => resolve()));
    if (server.listening) await new Promise<void>(resolve => server.close(() => resolve()));
    await browserManager.close();
  }
  return { app, server, close };
}

if (require.main === module) {
  const application = createApplication();
  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || '127.0.0.1';
  application.server.listen(port, host, () => console.log(`WhereBuy backend: http://${host}:${port}`));
  const shutdown = () => { void application.close().then(() => process.exit(0)); };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
