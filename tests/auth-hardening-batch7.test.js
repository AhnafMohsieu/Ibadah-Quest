'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function makeCloudHarness(opts = {}) {
  let capturedClientOpts = null;
  const authCalls = [];
  const warns = [];
  const store = {};
  const ls = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
  const client = {
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      getSession: async () => ({ data: { session: null } }),
      signUp: async (args) => {
        authCalls.push({ method: 'signUp', args });
        if (opts.signUpRes) return opts.signUpRes;
        return { data: { user: { id: 'u-1', email: args.email }, session: { user: { id: 'u-1', email: args.email } } }, error: null };
      },
      signInWithPassword: async (args) => {
        authCalls.push({ method: 'signIn', args });
        if (opts.signInRes) return opts.signInRes;
        return { data: { user: { id: 'u-1', email: args.email }, session: { user: { id: 'u-1', email: args.email } } }, error: null };
      },
      resetPasswordForEmail: async (email, options) => {
        authCalls.push({ method: 'resetPassword', email, options });
        if (opts.resetRes) return opts.resetRes;
        return { data: {}, error: null };
      },
      updateUser: async (args) => {
        authCalls.push({ method: 'updateUser', args });
        return { data: { user: { id: 'u-1' } }, error: null };
      },
      signOut: async () => ({ error: null })
    }
  };
  const ctx = {
    console: { log: () => {}, warn: (...a) => warns.push(a.join(' ')), error: () => {} },
    localStorage: ls,
    navigator: { onLine: true },
    supabase: {
      createClient: (_url, _key, clientOpts) => {
        capturedClientOpts = clientOpts;
        return client;
      }
    },
    window: {},
    document: { addEventListener: () => {} },
    setTimeout: () => 1,
    clearTimeout: () => {}
  };
  ctx.window = ctx;
  ctx.window.addEventListener = () => {};
  for (const file of ['cloud-auth.js', 'sync-queue.js', 'cloud-sync.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'core', file), 'utf8'), ctx, { filename: file });
  }
  return {
    CloudAuth: ctx.CloudAuth,
    CloudSync: ctx.CloudSync,
    authCalls,
    warns,
    getClientOpts: () => capturedClientOpts
  };
}

test('MED-17: Supabase client is configured with flowType pkce', async () => {
  const h = makeCloudHarness();
  await h.CloudSync.init();
  assert.equal(h.getClientOpts().auth.flowType, 'pkce');
});

test('HIGH-08: CloudSync forwards captchaToken on signUp, signIn, and resetPassword', async () => {
  const h = makeCloudHarness();
  await h.CloudSync.init();
  await h.CloudSync.signUp('a@example.com', 'strongpass1', 'tok-up');
  await h.CloudSync.signIn('a@example.com', 'strongpass1', 'tok-in');
  await h.CloudSync.resetPassword('a@example.com', 'tok-reset');

  assert.equal(h.authCalls[0].args.options.captchaToken, 'tok-up');
  assert.equal(h.authCalls[1].args.options.captchaToken, 'tok-in');
  assert.equal(h.authCalls[2].options.captchaToken, 'tok-reset');
});

test('HIGH-08: CloudSync omits captchaToken when not provided', async () => {
  const h = makeCloudHarness();
  await h.CloudSync.init();
  await h.CloudSync.signUp('a@example.com', 'strongpass1');
  await h.CloudSync.signIn('a@example.com', 'strongpass1');
  await h.CloudSync.resetPassword('a@example.com');

  assert.equal('captchaToken' in h.authCalls[0].args.options, false);
  assert.equal(h.authCalls[1].args.options, undefined);
  assert.equal('captchaToken' in h.authCalls[2].options, false);
});

test('MED-15: signUp and updatePassword reject passwords shorter than 8 characters', async () => {
  const h = makeCloudHarness();
  await h.CloudSync.init();
  const s1 = await h.CloudSync.signUp('a@example.com', '1234567');
  assert.equal(s1.ok, false);
  assert.match(s1.error, /8 characters/i);
  const s2 = await h.CloudSync.signUp('a@example.com', '12345678');
  assert.equal(s2.ok, true);

  const u1 = await h.CloudSync.updatePassword('1234567');
  assert.equal(u1.ok, false);
  assert.match(u1.error, /8 characters/i);
  const u2 = await h.CloudSync.updatePassword('12345678');
  assert.equal(u2.ok, true);
});

test('MED-15: HTTP 429 rate-limit returns friendly UX and logs detection warning', async () => {
  const h = makeCloudHarness({
    signInRes: { error: { status: 429, message: 'Request rate limit reached' } },
    signUpRes: { error: { status: 429, message: 'over_email_send_rate_limit' } },
    resetRes: { error: { status: 429, message: 'Too many requests' } }
  });
  await h.CloudSync.init();
  const r1 = await h.CloudSync.signIn('a@example.com', 'strongpass1');
  const r2 = await h.CloudSync.signUp('a@example.com', 'strongpass1');
  const r3 = await h.CloudSync.resetPassword('a@example.com');
  for (const r of [r1, r2, r3]) {
    assert.equal(r.ok, false);
    assert.equal(r.rateLimited, true);
    assert.match(r.error, /too many attempts|wait/i);
  }
  assert.ok(h.warns.filter((w) => /429|rate limit/i.test(w)).length >= 3);
});

test('HIGH-08 & MED-15: auth UI uses minlength 8 and Turnstile widget/token hook, and SECURITY.md documents runbook', () => {
  const auth = fs.readFileSync(path.join(ROOT, 'features', 'auth.js'), 'utf8');
  assert.doesNotMatch(auth, /minlength="6"/);
  assert.match(auth, /minlength="8"/);
  assert.match(auth, /IQ_TURNSTILE_SITE_KEY/);
  assert.match(auth, /cf-turnstile-response/);

  const sec = fs.readFileSync(path.join(ROOT, 'SECURITY.md'), 'utf8');
  assert.match(sec, /Turnstile/i);
  assert.match(sec, /Minimum Password Length/i);
  assert.match(sec, /Leaked Password Protection/i);
  assert.match(sec, /ban/i);
  assert.match(sec, /rollback/i);
  assert.match(sec, /alert/i);
});
