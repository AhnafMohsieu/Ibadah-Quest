'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeStore(obj) {
  return {
    get length() { return Object.keys(obj).length; },
    key: (i) => Object.keys(obj)[i] || null,
    getItem: (k) => (k in obj ? obj[k] : null),
    setItem: (k, v) => { obj[k] = String(v); },
    removeItem: (k) => { delete obj[k]; }
  };
}

function createCloudSyncWithMock(opts = {}) {
  const lsData = Object.assign({}, opts.lsData || {});
  const calls = { rpc: [], deletedTables: [], upserts: {}, warns: [] };
  const session = opts.session !== undefined ? opts.session : { user: { id: 'u-123', email: 'a@example.com' } };

  const client = {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      getSession: async () => ({ data: { session } }),
      signOut: async () => ({ error: null })
    },
    from: (table) => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
      upsert: async (payload) => {
        calls.upserts[table] = payload;
        return { error: null };
      },
      delete: () => ({
        eq: async (_col, val) => {
          calls.deletedTables.push({ table, val });
          if (opts.onDeleteTable) return opts.onDeleteTable(table, val);
          return { error: null };
        }
      })
    })
  };
  if (opts.hasRpc !== false) {
    client.rpc = async (fnName) => {
      calls.rpc.push(fnName);
      if (opts.onRpc) return opts.onRpc(fnName);
      return { data: null, error: null };
    };
  }

  const ctx = {
    console: {
      log: () => {},
      warn: (...args) => calls.warns.push(args.join(' ')),
      error: () => {}
    },
    localStorage: makeStore(lsData),
    navigator: { onLine: true },
    supabase: { createClient: () => client },
    window: {},
    document: { addEventListener: () => {} },
    setTimeout: () => 1,
    clearTimeout: () => {}
  };
  ctx.window = ctx;
  ctx.window.addEventListener = () => {};
  for (const file of ['cloud-auth.js', 'sync-queue.js', 'cloud-sync.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'core', file), 'utf8'), ctx, { filename: file });
  }
  return { CloudSync: ctx.CloudSync, lsData, calls };
}

function createDataTransferEnv(opts = {}) {
  const lsData = Object.assign({
    iq9_active_user: 'default',
    iq9_user_default: JSON.stringify({ xp: 100, tp: 5, _cloudUserId: 'u-123' }),
    iq_zakat_inputs: JSON.stringify({ zkCash: '1000' }),
    iq_guest_mode: '1'
  }, opts.lsData || {});
  const deletedCaches = [];
  const deletedIdbs = [];
  const toasts = [];
  const warns = [];
  let signedOut = false;
  let confirmCallback = null;
  let downloaded = null;
  let stateObj = { xp: 100, tp: 5, _cloudUserId: 'u-123', introSeen: true };
  let destroyedUser = null;

  const ctx = {
    console: { log: () => {}, warn: (...a) => warns.push(a.join(' ')), error: () => {} },
    navigator: { userAgent: 'Mozilla/5.0' },
    localStorage: makeStore(lsData),
    sessionStorage: makeStore({}),
    caches: { delete: async (name) => { deletedCaches.push(name); return true; } },
    indexedDB: { deleteDatabase: (name) => { deletedIdbs.push(name); return {}; } },
    document: { getElementById: () => null },
    window: {}
  };
  ctx.window = ctx;
  ctx.freshState = () => ({ xp: 0, tp: 0, introSeen: false });
  ctx.saveState = () => { lsData.iq9_user_default = JSON.stringify(stateObj); };
  ctx.iqApplyTheme = () => {};
  ctx.renderAll = () => {};
  ctx.iqIcon = () => '';
  ctx.toast = (_i, msg) => { toasts.push(String(msg)); };
  ctx.iqConfirmDialog = (_title, _msg, _label, onConfirm) => { confirmCallback = onConfirm; };
  ctx.Storage = { destroy: async (u) => { destroyedUser = u; } };
  ctx.CloudSync = opts.cloudSync || {
    getCachedUser: () => ({ id: 'u-123', email: 'a@example.com' }),
    deleteCloudState: async () => ({ ok: true, mode: 'account_rpc' }),
    signOut: async () => { signedOut = true; return { ok: true }; }
  };

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'core', 'backup.js'), 'utf8'), ctx, { filename: 'core/backup.js' });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'core', 'data-transfer.js'), 'utf8'), ctx, { filename: 'core/data-transfer.js' });
  const dt = ctx.createDataTransfer({
    window: ctx,
    document: ctx.document,
    localStorage: ctx.localStorage,
    sessionStorage: ctx.sessionStorage,
    storage: ctx.Storage,
    cloudSync: ctx.CloudSync,
    backup: ctx.Backup,
    toast: ctx.toast,
    iqConfirmDialog: ctx.iqConfirmDialog,
    iqIcon: ctx.iqIcon,
    freshState: ctx.freshState,
    saveState: ctx.saveState,
    iqApplyTheme: ctx.iqApplyTheme,
    renderAll: ctx.renderAll,
    downloadBackup: (d) => { downloaded = d; }
  });
  dt.setBootHooks({
    getState: () => stateObj,
    setState: (n) => { stateObj = n; },
    getCurrentUser: () => 'default'
  });

  return {
    dt,
    lsData,
    deletedCaches,
    deletedIdbs,
    toasts,
    warns,
    getSignedOut: () => signedOut,
    getState: () => stateObj,
    getDestroyedUser: () => destroyedUser,
    getDownloaded: () => downloaded,
    runConfirm: async () => {
      assert.equal(typeof confirmCallback, 'function');
      return confirmCallback();
    }
  };
}

test('HIGH-10: CloudSync.deleteCloudState calls delete_my_account RPC first and clears last sync key', async () => {
  const { CloudSync, lsData, calls } = createCloudSyncWithMock({
    lsData: { iq_cloud_last_sync_u_123: '2027-01-01T00:00:00Z', 'iq_cloud_last_sync_u-123': '2027-01-01T00:00:00Z' }
  });
  await CloudSync.init();
  const res = await CloudSync.deleteCloudState();
  assert.equal(res.ok, true);
  assert.equal(res.mode, 'account_rpc');
  assert.deepEqual(calls.rpc, ['delete_my_account']);
  assert.equal(lsData['iq_cloud_last_sync_u-123'], undefined);
  assert.equal(calls.deletedTables.length, 0);
});

test('HIGH-10: CloudSync.deleteCloudState fails closed on HTTP 500 RPC error without deleting last sync key', async () => {
  const { CloudSync, lsData, calls } = createCloudSyncWithMock({
    lsData: { 'iq_cloud_last_sync_u-123': '2027-01-01T00:00:00Z' },
    onRpc: async () => ({ error: { code: '500', message: 'Internal Server Error' } })
  });
  await CloudSync.init();
  const res = await CloudSync.deleteCloudState();
  assert.equal(res.ok, false);
  assert.match(res.error, /Internal Server Error/);
  assert.equal(lsData['iq_cloud_last_sync_u-123'], '2027-01-01T00:00:00Z');
  assert.equal(calls.deletedTables.length, 0);
  assert.ok(calls.warns.some((w) => w.includes('delete')), 'must log detection warning on failure');
});

test('HIGH-10: CloudSync.deleteCloudState falls back to all 4 tables when delete_my_account RPC is missing', async () => {
  const { CloudSync, lsData, calls } = createCloudSyncWithMock({
    lsData: { 'iq_cloud_last_sync_u-123': '2027-01-01T00:00:00Z' },
    onRpc: async () => ({ error: { code: 'PGRST202', message: 'Could not find the function public.delete_my_account' } })
  });
  await CloudSync.init();
  const res = await CloudSync.deleteCloudState();
  assert.equal(res.ok, true);
  assert.equal(res.mode, 'tables_only');
  assert.equal(res.authRetained, true);
  assert.deepEqual(
    calls.deletedTables.map((d) => d.table).sort(),
    ['daily_logs', 'dhikr_sessions', 'profiles', 'user_states']
  );
  assert.equal(lsData['iq_cloud_last_sync_u-123'], undefined);
  assert.ok(calls.warns.some((w) => w.includes('auth.users')), 'must warn when auth.users is retained');
});

test('HIGH-10: deleteAllUserData aborts local wipe and shows error toast if cloud delete fails', async () => {
  let signOutCalled = false;
  const env = createDataTransferEnv({
    cloudSync: {
      getCachedUser: () => ({ id: 'u-123', email: 'a@example.com' }),
      deleteCloudState: async () => ({ ok: false, error: 'HTTP 500' }),
      signOut: async () => { signOutCalled = true; return { ok: true }; }
    }
  });
  env.dt.deleteAllUserData();
  await env.runConfirm();
  assert.equal(signOutCalled, false, 'must not sign out on failed cloud delete');
  assert.equal(env.getState().xp, 100, 'must preserve in-memory state');
  assert.ok(env.lsData.iq9_user_default, 'must preserve localStorage worship state');
  assert.ok(env.lsData.iq_zakat_inputs, 'must preserve zakat inputs');
  assert.equal(env.getDestroyedUser(), null, 'must not destroy IndexedDB');
  assert.ok(env.toasts.some((t) => /HTTP 500|Could not delete/i.test(t)), 'must report failure toast honestly');
  assert.ok(!env.toasts.some((t) => /All personal worship data cleared/i.test(t)), 'must never claim cleared on failure');
});

test('HIGH-10: deleteAllUserData clears iq-cdn-v1, iq-cdn-v2, and iq-content-cache on success and works honestly when authRetained', async () => {
  const env = createDataTransferEnv({
    cloudSync: {
      getCachedUser: () => ({ id: 'u-123', email: 'a@example.com' }),
      deleteCloudState: async () => ({ ok: true, mode: 'tables_only', authRetained: true }),
      signOut: async () => ({ ok: true })
    }
  });
  env.dt.deleteAllUserData();
  await env.runConfirm();
  assert.equal(env.getState().xp, 0);
  assert.equal(env.lsData.iq_zakat_inputs, undefined);
  assert.equal(env.lsData.iq_guest_mode, undefined);
  assert.ok(env.deletedCaches.includes('iq-cdn-v1'));
  assert.ok(env.deletedCaches.includes('iq-cdn-v2'));
  assert.ok(env.deletedIdbs.includes('iq-content-cache'));
  assert.ok(env.toasts.some((t) => /login account|auth/i.test(t)), 'must disclose retained auth account honestly');
});

test('HIGH-10: deleteAllUserData works in Guest mode with no cached cloud user', async () => {
  let deleteCalled = false;
  const env = createDataTransferEnv({
    cloudSync: {
      getCachedUser: () => null,
      deleteCloudState: async () => { deleteCalled = true; return { ok: false }; },
      signOut: async () => ({ ok: true })
    }
  });
  env.dt.deleteAllUserData();
  await env.runConfirm();
  assert.equal(deleteCalled, false, 'must not call deleteCloudState in guest mode');
  assert.equal(env.getState().xp, 0);
  assert.ok(env.toasts.some((t) => /All personal worship data cleared/i.test(t)));
});

test('LOW-10: exportDataLS includes iq_content_error_reports when present', () => {
  const reports = [{ at: '2027-01-01T00:00:00Z', ref: 'Surah 9:1', detail: 'transliteration check' }];
  const env = createDataTransferEnv({
    lsData: { iq_content_error_reports: JSON.stringify(reports) }
  });
  env.dt.exportDataLS();
  const exported = env.getDownloaded();
  assert.ok(exported, 'backup export must be generated');
  assert.deepEqual(JSON.parse(JSON.stringify(exported.iq_content_error_reports)), reports);
});

test('HIGH-09: CloudSync clamps normalized mirror text lengths and normalizes theme allowlist', async () => {
  const { CloudSync, calls } = createCloudSyncWithMock();
  await CloudSync.init();
  await CloudSync.pushState({
    name: 'A'.repeat(250),
    avatar: 'X'.repeat(200),
    theme: 'invalid-theme',
    xp: 10,
    lv: 1,
    log: {},
    dhikrSessions: [{ id: 'I'.repeat(200), phrase: 'P'.repeat(300), count: 33, target: 33, ts: 1798812494130 }],
    schemaVersion: 2
  });
  assert.equal(calls.upserts.profiles.display_name.length, 120);
  assert.equal(calls.upserts.profiles.avatar.length, 128);
  assert.equal(calls.upserts.profiles.theme, 'light');
  assert.equal(calls.upserts.dhikr_sessions[0].id.length, 128);
  assert.equal(calls.upserts.dhikr_sessions[0].phrase.length, 200);
});

test('HIGH-09 & LOW-10: migration 004 defines REVOKE, CHECK constraints, row-cap triggers, delete_my_account RPC, and rollback notes', () => {
  const migPath = path.join(__dirname, '..', 'supabase', 'migrations', '004_hardening_and_delete_account.sql');
  assert.equal(fs.existsSync(migPath), true, '004_hardening_and_delete_account.sql must exist');
  const sql = fs.readFileSync(migPath, 'utf8');
  assert.match(sql, /revoke all on table[\s\S]*from anon,\s*public/i);
  assert.match(sql, /pg_column_size\(state\)\s*<=\s*524288/i);
  assert.match(sql, /pg_column_size\(prayers\)\s*<=\s*16384/i);
  assert.match(sql, /length\(id\)\s+between\s+1\s+and\s+128/i);
  assert.match(sql, /length\(phrase\)\s*<=\s*200/i);
  assert.match(sql, /theme\s+in\s*\('light',\s*'dark',\s*'night',\s*'system'\)/i);
  assert.match(sql, /xp\s*>=\s*0/i);
  assert.match(sql, /enforce_daily_logs_row_cap/i);
  assert.match(sql, /enforce_dhikr_sessions_row_cap/i);
  assert.match(sql, /pg_advisory_xact_lock/i);
  assert.match(sql, /create or replace function public\.delete_my_account\(\)/i);
  assert.match(sql, /security definer/i);
  assert.match(sql, /set search_path\s*=\s*public,\s*auth/i);
  assert.match(sql, /delete from auth\.users where id = v_uid/i);
  assert.match(sql, /revoke all on function public\.delete_my_account\(\) from public,\s*anon/i);
  assert.match(sql, /grant execute on function public\.delete_my_account\(\) to authenticated/i);
  assert.match(sql, /rollback/i);
  assert.match(sql, /backup/i);
});
