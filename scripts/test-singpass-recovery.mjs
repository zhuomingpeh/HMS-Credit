import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { randomBytes } from 'node:crypto';
import ts from 'typescript';

// Isolated module loader: no environment files, DB, network, or real OAuth calls.
const require = createRequire(import.meta.url);
const root = new URL('../', import.meta.url);
const env = { MYINFO_DRAFT_KEY: randomBytes(32).toString('hex'), NODE_ENV: 'production' };
function load(file, imports = {}) {
  const source = readFileSync(new URL(file, root), 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const loaded = { exports: {} };
  runInNewContext(js, { module: loaded, exports: loaded.exports, require: id => {
    if (id === 'server-only') return {};
    if (id in imports) return imports[id];
    if (id.startsWith('node:')) return require(id);
    throw new Error(`Unexpected import: ${id}`);
  }, Buffer, URL, URLSearchParams, process: { env }, console: { error() {} } });
  return loaded.exports;
}
const context = load('src/lib/applicationContext.ts', { './loans': load('src/lib/loans.ts') });
const recovery = load('src/lib/singpass/recovery.ts', { '../applicationContext': context });
const clean = value => JSON.parse(JSON.stringify(value));
const good = { loanAmount: 25000, loanType: 'Personal Loan', placement: 'calculator' };
const binding = randomBytes(32).toString('base64url');
const otherBinding = randomBytes(32).toString('base64url');
const now = Date.now();
const token = recovery.createRecoveryToken(good, binding, now);
assert.deepEqual(clean(recovery.readRecoveryToken(token, binding, now)), good);
for (const [value, browser, at] of [
  [token, binding, now + 600000], [token, binding, now - 1],
  [token, otherBinding, now], [token, undefined, now], [undefined, binding, now],
  [`A${token.slice(1)}`, binding, now], [token.slice(0, -2) + 'XX', binding, now],
  ['x'.repeat(3000), binding, now], ['malformed', binding, now],
]) assert.deepEqual(clean(recovery.readRecoveryToken(value, browser, at)), {});
const savedKey = env.MYINFO_DRAFT_KEY;
env.MYINFO_DRAFT_KEY = randomBytes(32).toString('hex');
assert.deepEqual(clean(recovery.readRecoveryToken(token, binding, now)), {});
delete env.MYINFO_DRAFT_KEY;
assert.deepEqual(clean(recovery.readRecoveryToken(token, binding, now)), {});
assert.throws(() => recovery.createRecoveryToken(good, binding));
env.MYINFO_DRAFT_KEY = savedKey;
for (const loanAmount of [499, 1000001, 500.5, Infinity, '1e3', '0x200', '-500', '500<script>', ['500']]) {
  assert.equal(context.parseApplicationContext({ loanAmount }).loanAmount, undefined);
}
for (const loanAmount of [500, 1000000, '500', '1000000']) {
  assert.equal(context.parseApplicationContext({ loanAmount }).loanAmount, Number(loanAmount));
}
assert.deepEqual(clean(context.parseApplicationContext(new URLSearchParams('loanAmount=500&loanAmount=600'))), {});
for (const attack of ['//evil.test', 'javascript:alert(1)', '<script>alert(1)</script>', 'Personal Loan&next=https://evil.test', '\r\nLocation: https://evil.test']) {
  const path = context.buildApplyUrl({ loanAmount: attack, loanType: attack, placement: attack, next: attack }, { singpassError: true });
  assert.equal(path, '/apply?singpassError=1');
  assert.equal(new URL(path, 'https://hms.test').origin, 'https://hms.test');
}
assert.deepEqual(clean(context.parseApplicationContext(new URL(context.buildApplyUrl(good), 'https://hms.test').searchParams)), good);
assert.deepEqual(clean(recovery.recoveryCookieOptions()), { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/auth/singpass', maxAge: 600 });
env.NODE_ENV = 'development';
assert.equal(recovery.recoveryCookieOptions().secure, false);
env.NODE_ENV = 'production';

let available = true, limited = false, startThrows = false, callbackThrows = false;
let completed = { error: 'upstream private detail' }, started, calls = 0;
const metrics = [];
const cookieJar = { get: name => name === recovery.RECOVERY_BROWSER_COOKIE ? { value: binding } : undefined };
const common = {
  '@/lib/applicationContext': context, '@/lib/singpass/recovery': recovery,
  '@/lib/intakeMetrics': { recordIntakeMetric: async data => metrics.push(data) },
  'next/server': { NextResponse: { redirect: url => ({ url: String(url), headers: new Map(), cookies: { values: new Map(), set(name, value, options) { this.values.set(name, { value, ...options }); } } }) } },
  '@/lib/singpass/client': {
    startSingpassAuth: async value => { calls++; started = value; if (startThrows) throw Error('upstream'); return { redirectUrl: 'https://singpass.test/auth' }; },
    completeSingpassAuth: async () => { calls++; if (callbackThrows) throw Error('upstream'); return completed; },
  },
};
const start = load('src/app/api/auth/singpass/start/route.ts', { ...common,
  'next/headers': { cookies: async () => cookieJar },
  '@/lib/singpass/config': { singpassRedirectUri: () => 'https://hms.test/api/auth/singpass/callback' },
  '@/lib/singpass/errors': { safeSingpassError: () => 'unclassified' },
  '@/lib/singpass/availability': { singpassAvailable: () => available },
  '@/lib/rateLimit': { takeRateLimit: async () => !limited, requestIp: async () => 'test' },
});
const callback = load('src/app/api/auth/singpass/callback/route.ts', { ...common,
  '@/lib/singpass/drafts': { DRAFT_COOKIE: 'draft', DRAFT_SECONDS: 600 },
});
function request(path, cookieValues = {}) {
  const url = new URL(path, 'https://hms.test');
  return { url: url.href, nextUrl: url, cookies: { get: name => cookieValues[name] ? { value: cookieValues[name] } : undefined } };
}
const query = new URLSearchParams(good).toString();
let response = await start.GET(request(`/api/auth/singpass/start?${query}`));
assert.equal(response.url, 'https://singpass.test/auth');
assert.deepEqual(clean(started), good);
const issued = response.cookies.values.get(recovery.RECOVERY_COOKIE);
assert.equal(issued.maxAge, 600);
assert.deepEqual(clean(recovery.readRecoveryToken(issued.value, binding)), good);
assert.equal(metrics.length, 0);
for (const mode of ['unavailable', 'rate', 'throw', 'invalid']) {
  available = mode !== 'unavailable'; limited = mode === 'rate'; startThrows = mode === 'throw';
  const before = metrics.length;
  response = await start.GET(request(`/api/auth/singpass/start?${query}${mode === 'invalid' ? '&loanAmount=1' : ''}`));
  assert.equal(new URL(response.url).pathname, '/apply');
  assert.equal(new URL(response.url).searchParams.get('placement'), good.placement);
  assert.equal(response.cookies.values.get(recovery.RECOVERY_COOKIE).maxAge, 0);
  assert.equal(metrics.length, before + 1);
  assert.equal(metrics.at(-1).event, 'start_failed');
}
const browserCookies = { [recovery.RECOVERY_COOKIE]: issued.value, [recovery.RECOVERY_BROWSER_COOKIE]: binding };
for (const path of ['?error=access_denied', '', '?code=x&state=bad', `?code=x&state=${otherBinding}`]) {
  const before = metrics.length;
  response = await callback.GET(request(`/api/auth/singpass/callback${path}`, browserCookies));
  assert.deepEqual(clean(context.parseApplicationContext(new URL(response.url).searchParams)), good);
  assert.equal(response.cookies.values.get(recovery.RECOVERY_COOKIE).maxAge, 0);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(metrics.length, before + 1);
  assert.equal(metrics.at(-1).event, 'callback_failed');
}
callbackThrows = true;
response = await callback.GET(request(`/api/auth/singpass/callback?code=x&state=${binding}`, browserCookies));
assert.deepEqual(clean(context.parseApplicationContext(new URL(response.url).searchParams)), good);
callbackThrows = false;
response = await callback.GET(request(`/api/auth/singpass/callback?error=access_denied&state=${binding}&${query}`));
assert.equal(response.url, 'https://hms.test/apply?singpassError=1');
const before = metrics.length;
completed = { reviewToken: 'review-test' };
response = await callback.GET(request(`/api/auth/singpass/callback?code=x&state=${binding}`, browserCookies));
assert.equal(response.url, 'https://hms.test/apply/review');
assert.equal(response.cookies.values.get('draft').value, 'review-test');
assert.equal(response.cookies.values.get(recovery.RECOVERY_COOKIE).maxAge, 0);
assert.equal(metrics.length, before);
assert.ok(calls > 0);
console.log('PASS: validated context; safe URLs; signed, expiring browser-bound cookies; start failure recovery; callback cancellation/failure/success cleanup; one metric per failure; no recovery from query state.');
