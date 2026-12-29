'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadSyncQueueFactory() {
  const ctx = {
    window: {},
    console,
    CustomEvent: function(type, init) { this.type = type; this.detail = init && init.detail; }
  };
  const code = fs.readFileSync(path.join(__dirname, '..', 'core', 'sync-queue.js'), 'utf8');
  vm.runInNewContext(code, ctx, { filename: 'sync-queue.js' });
  return ctx.window.createSyncQueue;
}

function makeFakeTimers() {
  let nextId = 1;
  const pending = new Map();
  return {
    pending,
    setTimeout(fn, delay) {
      const id = nextId++;
      pending.set(id, { fn, delay });
      return id;
    },
    clearTimeout(id) {
      pending.delete(id);
    },
    runAll() {
      const entries = [...pending.entries()];
      pending.clear();
      for (const [, item] of entries) item.fn();
    }
  };
}

test('SyncQueue.create: schedulePush debounces rapid calls into one push', () => {
  const createSyncQueue = loadSyncQueueFactory();
  const timers = makeFakeTimers();
  const pushed = [];
  const queue = createSyncQueue({
    isOnline: () => true,
    getUser: () => ({ id: 'u1' }),
    onPush: async (st) => { pushed.push(st); return { ok: true }; },
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    pushDebounceMs: 400,
    window: {}
  });

  queue.schedulePush({ xp: 10 });
  queue.schedulePush({ xp: 20 });
  queue.schedulePush({ xp: 30 });
  assert.equal(queue.getSyncState(), 'pending');
  assert.equal(timers.pending.size, 1);

  timers.runAll();
  assert.equal(pushed.length, 1);
  assert.equal(pushed[0].xp, 30);
});

test('SyncQueue.create: exponential backoff doubles delay up to retryMaxMs and resets on markSuccess', () => {
  const createSyncQueue = loadSyncQueueFactory();
  const timers = makeFakeTimers();
  let online = false;
  const queue = createSyncQueue({
    isOnline: () => online,
    getUser: () => ({ id: 'u1' }),
    getState: () => ({ xp: 5 }),
    onPush: async () => ({ ok: true }),
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    retryBaseMs: 5000,
    retryMaxMs: 15000,
    window: {}
  });

  const delays = [];
  queue.markOfflineQueued();
  assert.equal(queue.isRetryPending(), true);
  assert.equal(queue.getSyncState(), 'offline');

  for (let i = 0; i < 3; i++) {
    const first = [...timers.pending.values()][0];
    delays.push(first.delay);
    timers.runAll();
  }
  assert.deepEqual(delays, [5000, 10000, 15000]);

  online = true;
  queue.markSuccess();
  assert.equal(queue.isRetryPending(), false);
  assert.equal(queue.getSyncState(), 'synced');
  assert.equal(timers.pending.size, 0);

  queue.markFailure('boom');
  const resetDelay = [...timers.pending.values()][0].delay;
  assert.equal(resetDelay, 5000);
});

test('SyncQueue.create: lifecycle listeners flush on online and visibilitychange hidden', async () => {
  const createSyncQueue = loadSyncQueueFactory();
  const timers = makeFakeTimers();
  const winListeners = {};
  const docListeners = {};
  const emitted = [];
  const pushed = [];
  let online = false;

  const fakeWin = {
    S: { xp: 99 },
    addEventListener: (ev, fn) => { winListeners[ev] = fn; },
    dispatchEvent: (ev) => { emitted.push(ev.detail); return true; }
  };
  const fakeDoc = {
    visibilityState: 'hidden',
    addEventListener: (ev, fn) => { docListeners[ev] = fn; }
  };

  const queue = createSyncQueue({
    window: fakeWin,
    document: fakeDoc,
    isOnline: () => online,
    getUser: () => ({ id: 'u1' }),
    onPush: async (st) => { pushed.push(st); queue.markSuccess(); return { ok: true }; },
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout
  });

  queue.bindLifecycleListeners();
  queue.schedulePush({ xp: 99 });
  assert.equal(queue.getSyncState(), 'offline');

  online = true;
  winListeners.online();
  assert.equal(pushed.length, 1);
  assert.equal(queue.getSyncState(), 'synced');
  assert.ok(emitted.some(s => s.syncState === 'reconnecting'));

  queue.schedulePush({ xp: 100 });
  docListeners.visibilitychange();
  assert.equal(pushed.length, 2);

  const idle = await queue.flushPending();
  assert.deepEqual(JSON.parse(JSON.stringify(idle)), { ok: true, skipped: true });
});

test('SyncQueue.create: reset clears pending timers and reverts to signed_out', () => {
  const createSyncQueue = loadSyncQueueFactory();
  const timers = makeFakeTimers();
  const queue = createSyncQueue({
    isOnline: () => true,
    getUser: () => ({ id: 'u1' }),
    onPush: async () => ({ ok: true }),
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    window: {}
  });

  queue.schedulePush({ xp: 1 });
  assert.equal(timers.pending.size, 1);
  queue.reset();
  assert.equal(timers.pending.size, 0);
  assert.equal(queue.getSyncState(), 'signed_out');
  assert.equal(queue.isRetryPending(), false);
  assert.equal(queue.getLastError(), null);
});
