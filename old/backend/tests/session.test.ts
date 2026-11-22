import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, type BrowserContext } from 'playwright';
import { BrowserManager } from '../src/services/browserManager';
import { detectBarrier } from '../src/workflows/singaporeWorkflow';

test('local sign-in saves only platform cookies/storage, reuses it, and clears it without exposing secrets', async t => {
  let loginContext: BrowserContext;
  const manager = new BrowserManager(async () => {
    const browser = await chromium.launch({ headless: true });
    const original = browser.newContext.bind(browser);
    browser.newContext = async options => {
      loginContext = await original(options);
      await loginContext.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<h1>Fictional shop account</h1>' }));
      return loginContext;
    };
    return browser;
  });
  t.after(() => manager.close());
  await manager.startLogin('shopee');
  assert.equal(manager.sessionStatus('shopee').loginOpen, true);
  await assert.rejects(manager.startLogin('lazada'), /already open/);
  await loginContext!.addCookies([
    { name: 'test-session', value: 'local-secret', domain: '.shopee.sg', path: '/', secure: true },
    { name: 'foreign', value: 'do-not-copy', domain: '.example.com', path: '/', secure: true },
  ]);
  await loginContext!.pages()[0].evaluate(() => localStorage.setItem('fixture-session', 'local-storage-secret'));
  await manager.finishLogin('shopee');
  assert.deepEqual(manager.sessionStatus('shopee'), { saved: true, loginOpen: false, authenticated: 'unknown' });
  const scan = await manager.createContext('shopee');
  assert.deepEqual((await scan.cookies()).map(c => c.name), ['test-session']);
  assert.equal((await scan.storageState()).origins[0].localStorage[0].value, 'local-storage-secret');
  const guest = await manager.createContext('shopee', []);
  assert.equal((await guest.cookies()).length, 0);
  assert.equal((await guest.storageState()).origins.length, 0);
  assert.equal(JSON.stringify(manager.sessionStatus('shopee')).includes('secret'), false);
  await manager.clearSession('shopee');
  assert.equal(manager.sessionStatus('shopee').saved, false);
  const cleared = await manager.createContext('shopee');
  assert.equal((await cleared.cookies()).length, 0);
});

test('a remaining login/password screen cannot be saved as a ready session', async t => {
  const manager = new BrowserManager(async () => {
    const browser = await chromium.launch({ headless: true });
    const original = browser.newContext.bind(browser);
    browser.newContext = async options => {
      const context = await original(options);
      await context.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<input type="password">' }));
      return context;
    };
    return browser;
  });
  t.after(() => manager.close());
  await manager.startLogin('shopee');
  await assert.rejects(manager.finishLogin('shopee'), /Finish sign-in/);
  assert.equal(manager.sessionStatus('shopee').saved, false);
  await manager.clearSession('shopee');
  assert.equal(manager.sessionStatus('shopee').loginOpen, false);
});

test('Shopee verification failure on a normal URL blocks scanning and session saving even with cookies', async t => {
  let loginContext: BrowserContext;
  const manager = new BrowserManager(async () => {
    const browser = await chromium.launch({ headless: true });
    const original = browser.newContext.bind(browser);
    browser.newContext = async options => {
      loginContext = await original(options);
      await loginContext.route('**/*', route => route.fulfill({ contentType: 'text/html',
        body: "<h1>Please Try Again Later</h1><p>Verification can't be completed. Please try again after a few minutes.</p>" }));
      return loginContext;
    };
    return browser;
  });
  t.after(() => manager.close());
  await manager.startLogin('shopee');
  await loginContext!.addCookies([{ name: 'guest', value: 'not-authenticated', domain: '.shopee.sg', path: '/', secure: true }]);
  assert.equal(await detectBarrier(loginContext!.pages()[0]), 'verification_required');
  await assert.rejects(manager.finishLogin('shopee'), /could not complete verification/);
  assert.equal(manager.sessionStatus('shopee').saved, false);
});
