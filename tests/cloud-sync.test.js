const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createCloudEnv(opts = {}) {
  const store = {};
  let fakeRow = opts.remoteRow || null;
  let lastUpsert = null;
  const upsertsByTable = {};
  let deletedForUser = null;
  let currentSession = opts.session || null;
  let lastResetEmail = null;
  let lastUpdatedPassword = null;

  const mockLs = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };

  const mockSupabase = {
    createClient: () => ({
      auth: {
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
        getSession: async () => ({ data: { session: currentSession } }),
        signUp: async ({ email }) => {
          const user = { id: 'u-123', email };
          currentSession = { user };
          return { data: { user, session: currentSession }, error: null };
        },
        signInWithPassword: async ({ email }) => {
          const user = { id: 'u-123', email };
          currentSession = { user };
          return { data: { user, session: currentSession }, error: null };
        },
        resetPasswordForEmail: async (email) => {
          lastResetEmail = email;
          return { data: {}, error: null };
        },
        updateUser: async ({ password }) => {
          lastUpdatedPassword = password;
          return { data: { user: currentSession && currentSession.user }, error: null };
        },
        signOut: async () => { currentSession = null; return { error: null }; }
      },
      from: (table) => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: table === 'user_states' ? fakeRow : null, error: null })
          })
        }),
        upsert: async (payload) => {
          upsertsByTable[table] = payload;
          if (table === 'user_states') {
            lastUpsert = payload;
            fakeRow = { state: payload.state, schema_version: payload.schema_version, updated_at: payload.updated_at };
          }
          return { error: null };
        },
        delete: () => ({
          eq: async (_col, val) => { deletedForUser = val; if (table === 'user_states') fakeRow = null; return { error: null }; }
        })
      })
    })
  };

  const listeners = {};
  const ctx = {
    console,
    localStorage: mockLs,
    navigator: { onLine: opts.online !== false },
    supabase: mockSupabase,
    window: {},
    document: { addEventListener: () => {} },
    setTimeout: opts.stubTimers ? () => 1 : setTimeout,
    clearTimeout: opts.stubTimers ? () => {} : clearTimeout,
    lvFrom: (xp) => Math.max(1, Math.floor(Math.sqrt(xp / 100)) + 1)
  };
  ctx.window = ctx;
  ctx.window.addEventListener = (ev, fn) => { listeners[ev] = fn; };
  const code = fs.readFileSync(path.join(__dirname, '..', 'core', 'cloud-sync.js'), 'utf8');
  vm.runInNewContext(code, ctx);
  return {
    CloudSync: ctx.CloudSync,
    store,
    listeners,
    setOnline: (v) => { ctx.navigator.onLine = v; },
    getLastUpsert: () => lastUpsert,
    getUpsertsByTable: () => upsertsByTable,
    getDeletedForUser: () => deletedForUser,
    getLastResetEmail: () => lastResetEmail,
    getLastUpdatedPassword: () => lastUpdatedPassword
  };
}

test('CloudSync: signUp authenticates and caches user', async () => {
  const { CloudSync } = createCloudEnv();
  await CloudSync.init();
  const res = await CloudSync.signUp('test@example.com', 'secret123');
  assert.equal(res.ok, true);
  assert.equal(res.needsConfirmation, false);
  assert.equal(CloudSync.getCachedUser().email, 'test@example.com');
  assert.equal(CloudSync.getStatus().syncState, 'synced');
});

test('CloudSync: pullAndMerge auto-migrates meaningful local data on first cloud login', async () => {
  const { CloudSync, getLastUpsert } = createCloudEnv({
    session: { user: { id: 'u-123', email: 'test@example.com' } },
    remoteRow: null
  });
  await CloudSync.init();
  const local = { xp: 150, tp: 3, log: { '2026-12-11': { p: { fajr: true } } }, schemaVersion: 2 };
  const res = await CloudSync.pullAndMerge(local);
  assert.equal(res.ok, true);
  assert.equal(res.seeded, true);
  assert.equal(getLastUpsert().user_id, 'u-123');
  assert.equal(getLastUpsert().state.xp, 150);
});

test('CloudSync: healthCheck verifies auth and database connectivity', async () => {
  const { CloudSync } = createCloudEnv({
    session: { user: { id: 'u-123', email: 'test@example.com' } }
  });
  await CloudSync.init();
  const res = await CloudSync.healthCheck();
  assert.equal(res.ok, true);
  assert.equal(res.online, true);
  assert.equal(res.authOk, true);
  assert.equal(res.dbOk, true);
});

test('CloudSync: pullState treats remote Supabase state as authoritative when present', async () => {
  const { CloudSync } = createCloudEnv({
    session: { user: { id: 'u-123', email: 'test@example.com' } },
    remoteRow: {
      state: { xp: 420, tp: 12, schemaVersion: 2 },
      schema_version: 2,
      updated_at: '2026-12-11T12:00:00.000Z'
    }
  });
  await CloudSync.init();
  const local = { xp: 100, tp: 2, schemaVersion: 2 };
  const res = await CloudSync.pullState(local);
  assert.equal(res.ok, true);
  assert.equal(res.remote, true);
  assert.equal(res.state.xp, 420);
  assert.equal(res.state.tp, 12);
  assert.equal(CloudSync.getStatus().onlineOnly, true);
});

test('CloudSync: pushState queues retry when offline without local dirty key', async () => {
  const { CloudSync, store } = createCloudEnv({
    online: false,
    stubTimers: true,
    session: { user: { id: 'u-123', email: 'test@example.com' } }
  });
  await CloudSync.init();
  const res = await CloudSync.pushState({ xp: 50, schemaVersion: 2 });
  assert.equal(res.ok, false);
  assert.equal(res.offline, true);
  assert.equal(res.queued, true);
  assert.equal(store['iq_cloud_dirty_u-123'], undefined);
  assert.equal(CloudSync.getStatus().syncState, 'offline');
  assert.equal(CloudSync.getStatus().retryPending, true);
});

test('CloudSync: guest mode activates and clears upon sign-up', async () => {
  const { CloudSync } = createCloudEnv();
  await CloudSync.init();
  CloudSync.enterGuestMode();
  assert.equal(CloudSync.isGuestMode(), true);
  assert.equal(CloudSync.getStatus().syncState, 'guest');
  const res = await CloudSync.signUp('guest-upgrade@example.com', 'secret123');
  assert.equal(res.ok, true);
  assert.equal(CloudSync.isGuestMode(), false);
});

test('CloudSync: resetPassword and updatePassword call Supabase auth', async () => {
  const { CloudSync, getLastResetEmail, getLastUpdatedPassword } = createCloudEnv({
    session: { user: { id: 'u-123', email: 'test@example.com' } }
  });
  await CloudSync.init();
  const r1 = await CloudSync.resetPassword('user@example.com');
  assert.equal(r1.ok, true);
  assert.equal(getLastResetEmail(), 'user@example.com');
  const r2 = await CloudSync.updatePassword('newpass123');
  assert.equal(r2.ok, true);
  assert.equal(getLastUpdatedPassword(), 'newpass123');
});

test('CloudSync: pushState mirrors normalized profiles and daily_logs', async () => {
  const { CloudSync, getUpsertsByTable } = createCloudEnv({
    session: { user: { id: 'u-123', email: 'test@example.com' } }
  });
  await CloudSync.init();
  const res = await CloudSync.pushState({
    xp: 300,
    lv: 2,
    cs: 3,
    bs: 5,
    pd: 2,
    tp: 15,
    log: { '2026-12-11': { p: { fajr: true }, d: {}, v: {} } },
    dhikrSessions: [{ id: 'subhanallah', count: 33, target: 33, ts: 1796976000000 }],
    schemaVersion: 2
  });
  assert.equal(res.ok, true);
  const tables = getUpsertsByTable();
  assert.equal(tables.profiles.xp, 300);
  assert.equal(tables.daily_logs[0].log_date, '2026-12-11');
  assert.equal(tables.dhikr_sessions[0].count, 33);
});

test('CloudSync: deleteCloudState removes user row and clears dirty flag', async () => {
  const { CloudSync, getDeletedForUser } = createCloudEnv({
    session: { user: { id: 'u-123', email: 'test@example.com' } }
  });
  await CloudSync.init();
  const res = await CloudSync.deleteCloudState();
  assert.equal(res.ok, true);
  assert.equal(getDeletedForUser(), 'u-123');
});
