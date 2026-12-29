'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadCloudAuthFactory() {
  const ctx = { window: {}, console, CustomEvent: function(type, init) { this.type = type; this.detail = init && init.detail; } };
  const code = fs.readFileSync(path.join(__dirname, '..', 'core', 'cloud-auth.js'), 'utf8');
  vm.runInNewContext(code, ctx, { filename: 'cloud-auth.js' });
  return ctx.window.createCloudAuth;
}

function makeFakeLs(initial) {
  const map = Object.assign({}, initial);
  return {
    map,
    getItem: (k) => (k in map ? map[k] : null),
    setItem: (k, v) => { map[k] = String(v); },
    removeItem: (k) => { delete map[k]; }
  };
}

test('CloudAuth.create: unconfigured client returns configured=false and preserves cached user', async () => {
  const createCloudAuth = loadCloudAuthFactory();
  const ls = makeFakeLs({ iq_cloud_user: JSON.stringify({ id: 'u1', email: 'a@b.com' }) });
  const auth = createCloudAuth({ supabase: null, localStorage: ls, window: {} });
  const res = await auth.init();
  assert.equal(res.configured, false);
  assert.deepEqual(JSON.parse(JSON.stringify(res.user)), { id: 'u1', email: 'a@b.com' });
  assert.deepEqual(JSON.parse(JSON.stringify(auth.getCachedUser())), { id: 'u1', email: 'a@b.com' });
});

test('CloudAuth.create: handles corrupt cached user JSON safely', () => {
  const createCloudAuth = loadCloudAuthFactory();
  const ls = makeFakeLs({ iq_cloud_user: '{not-valid-json' });
  const auth = createCloudAuth({ supabase: null, localStorage: ls, window: {} });
  assert.equal(auth.getCachedUser(), null);
});

test('CloudAuth.create: init binds auth state changes and emits password recovery event', async () => {
  const createCloudAuth = loadCloudAuthFactory();
  const ls = makeFakeLs({});
  const events = [];
  let authCallback = null;
  const fakeWin = {
    dispatchEvent: (ev) => { events.push(ev); return true; }
  };
  const fakeClient = {
    auth: {
      onAuthStateChange: (cb) => { authCallback = cb; },
      getSession: async () => ({ data: { session: { user: { id: 'u2', email: 'u2@test.com' } } } })
    }
  };
  const changes = [];
  const auth = createCloudAuth({
    client: fakeClient,
    localStorage: ls,
    window: fakeWin
  });

  const initRes = await auth.init({
    onAuthChange: (event, _session, user) => changes.push({ event, user })
  });
  assert.equal(initRes.configured, true);
  assert.equal(initRes.user.id, 'u2');

  authCallback('PASSWORD_RECOVERY', { user: { id: 'u2', email: 'u2@test.com' } });
  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'iq:password-recovery');
  assert.equal(changes.length, 1);
  assert.equal(changes[0].event, 'PASSWORD_RECOVERY');
});

test('CloudAuth.create: signUp validates input and handles email confirmation path', async () => {
  const createCloudAuth = loadCloudAuthFactory();
  const ls = makeFakeLs({});
  const fakeClient = {
    auth: {
      signUp: async ({ email }) => ({ data: { user: { id: 'u3', email }, session: null }, error: null })
    }
  };
  const auth = createCloudAuth({ client: fakeClient, localStorage: ls, window: {} });

  const bad = await auth.signUp('bad@test.com', '123');
  assert.equal(bad.ok, false);

  const ok = await auth.signUp('  NEW@Test.com ', 'secret123');
  assert.equal(ok.ok, true);
  assert.equal(ok.needsConfirmation, true);
  assert.equal(ok.user.email, 'new@test.com');
  assert.equal(auth.getCachedUser(), null);
});

test('CloudAuth.create: signInWithGoogle maps disabled provider error cleanly', async () => {
  const createCloudAuth = loadCloudAuthFactory();
  const fakeClient = {
    auth: {
      signInWithOAuth: async () => ({ error: { message: 'Unsupported provider: provider is not enabled' } })
    }
  };
  const auth = createCloudAuth({
    client: fakeClient,
    localStorage: makeFakeLs({}),
    window: { location: { protocol: 'https:', origin: 'https://example.com', pathname: '/app/' } }
  });

  const res = await auth.signInWithGoogle();
  assert.equal(res.ok, false);
  assert.match(res.error, /Google sign-in is not enabled on Supabase yet/);
});

test('CloudAuth.create: signOut clears cached user and session', async () => {
  const createCloudAuth = loadCloudAuthFactory();
  const ls = makeFakeLs({});
  let signedOut = false;
  const fakeClient = {
    auth: {
      signInWithPassword: async ({ email }) => ({
        data: { user: { id: 'u9', email }, session: { token: 'abc', user: { id: 'u9', email } } },
        error: null
      }),
      signOut: async () => { signedOut = true; return { error: null }; }
    }
  };
  const auth = createCloudAuth({ client: fakeClient, localStorage: ls, window: {} });
  await auth.signIn('u9@test.com', 'pass1234');
  assert.equal(auth.getCachedUser().id, 'u9');
  assert.ok(auth.getSession());

  const res = await auth.signOut();
  assert.equal(res.ok, true);
  assert.equal(signedOut, true);
  assert.equal(auth.getCachedUser(), null);
  assert.equal(auth.getSession(), null);
  assert.equal(ls.map.iq_cloud_user, undefined);
});
