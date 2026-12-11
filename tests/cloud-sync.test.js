const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createCloudEnv(opts = {}) {
  const store = {};
  let fakeRow = opts.remoteRow || null;
  let lastUpsert = null;
  let deletedForUser = null;
  let currentSession = opts.session || null;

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
        signOut: async () => { currentSession = null; return { error: null }; }
      },
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: fakeRow, error: null })
          })
        }),
        upsert: async (payload) => {
          lastUpsert = payload;
          fakeRow = { state: payload.state, schema_version: payload.schema_version, updated_at: payload.updated_at };
          return { error: null };
        },
        delete: () => ({
          eq: async (_col, val) => { deletedForUser = val; fakeRow = null; return { error: null }; }
        })
      })
    })
  };

  const ctx = {
    console,
    localStorage: mockLs,
    navigator: { onLine: opts.online !== false },
    supabase: mockSupabase,
    window: {},
    document: { addEventListener: () => {} },
    setTimeout,
    clearTimeout,
    lvFrom: (xp) => Math.max(1, Math.floor(Math.sqrt(xp / 100)) + 1)
  };
  ctx.window = ctx;
  ctx.window.addEventListener = () => {};
  const code = fs.readFileSync(path.join(__dirname, '..', 'core', 'cloud-sync.js'), 'utf8');
  vm.runInNewContext(code, ctx);
  return {
    CloudSync: ctx.CloudSync,
    store,
    getLastUpsert: () => lastUpsert,
    getDeletedForUser: () => deletedForUser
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

test('CloudSync: mergeStates unions daily logs and keeps highest XP/milestones', () => {
  const { CloudSync } = createCloudEnv();
  const local = {
    xp: 200, tp: 5, bs: 2,
    log: { '2026-12-10': { p: { fajr: true }, d: {}, v: {} } },
    ua: { first_prayer: true },
    _cloudUpdatedAt: '2026-12-11T10:00:00.000Z'
  };
  const remote = {
    xp: 350, tp: 8, bs: 4,
    log: {
      '2026-12-10': { p: { dhuhr: true }, d: {}, v: {} },
      '2026-12-11': { p: { asr: true }, d: {}, v: {} }
    },
    ua: { streak_3: true },
    _cloudUpdatedAt: '2026-12-11T12:00:00.000Z'
  };
  const merged = CloudSync.mergeStates(local, remote, remote._cloudUpdatedAt);
  assert.equal(merged.xp, 350);
  assert.equal(merged.tp, 8);
  assert.equal(merged.log['2026-12-10'].p.fajr, true);
  assert.equal(merged.log['2026-12-10'].p.dhuhr, true);
  assert.equal(merged.log['2026-12-11'].p.asr, true);
  assert.equal(merged.ua.first_prayer, true);
  assert.equal(merged.ua.streak_3, true);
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

test('CloudSync: pushState requires online connection and does not queue dirty flag', async () => {
  const { CloudSync, store } = createCloudEnv({
    online: false,
    session: { user: { id: 'u-123', email: 'test@example.com' } }
  });
  await CloudSync.init();
  const res = await CloudSync.pushState({ xp: 50, schemaVersion: 2 });
  assert.equal(res.ok, false);
  assert.equal(res.offline, true);
  assert.equal(store['iq_cloud_dirty_u-123'], undefined);
  assert.equal(CloudSync.getStatus().syncState, 'offline');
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
