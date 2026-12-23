import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createAccountHandler, hashPassword, verifyPassword } from '../server/account-service.mjs';
import { storageOperation, accountStorage } from '../account-store.js';

const password = 'correct horse battery staple #2026';
const state = { ft: [{ name: 'NAVI', game: 'csgo' }], fav: [], bk: [], game: 'all', th: 'dark', hideScores: true, orig: false, compact: false };
async function setup(t) {
  const sql = new DatabaseSync(':memory:'); sql.exec(readFileSync(new URL('../migrations/0001_accounts.sql', import.meta.url), 'utf8'));
  const db = {
    prepare(text) { return { bind(...args) { const statement = sql.prepare(text); return { first: async () => statement.get(...args) || null, run: async () => statement.run(...args), all: () => ({ results: statement.all(...args) }) }; } }; },
    async batch(statements) { sql.exec('BEGIN'); try { const result = statements.map(s => s.all()); sql.exec('COMMIT'); return result; } catch (error) { sql.exec('ROLLBACK'); throw error; } },
  };
  const server = createServer(createAccountHandler({ env: { VERCEL: '1', ACCOUNT_SERVICE_KEY: 'test-only-service-key' }, storage: (op, p) => storageOperation(db, op, p) }));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { await new Promise(resolve => server.close(resolve)); sql.close(); });
  const url = `http://127.0.0.1:${server.address().port}`;
  async function call(action, data = {}, auth = {}, extra = {}) {
    const response = await fetch(url, { method: action ? 'POST' : 'GET', headers: { Origin: 'https://esports-pulse-news.vercel.app', 'Content-Type': 'application/json', Cookie: auth.cookie || '', 'X-CSRF-Token': auth.csrf || '', ...extra }, body: action ? JSON.stringify({ action, ...data }) : undefined });
    return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie'), headers: response.headers };
  }
  const register = async username => { const r = await call('register', { username, password }); assert.equal(r.status, 201, JSON.stringify(r.body)); return { ...r.body, cookie: r.cookie.split(';')[0] }; };
  return { call, register, sql, db };
}

test('passwords have unique salts and strong scrypt parameters', async () => {
  const a = await hashPassword(password), b = await hashPassword(password);
  assert.notEqual(a, b); assert.match(a, /^scrypt:131072:8:1:/); assert.ok(!a.includes(password));
  assert.equal(await verifyPassword(password, a), true); assert.equal(await verifyPassword('wrong password', a), false); assert.equal(await verifyPassword(password, null), false);
});
test('account lifecycle: cookies, private state, CAS, logout and deletion', async t => {
  const { call, register, sql } = await setup(t);
  assert.deepEqual((await call()).body, { user: null });
  const a = await register('qa_alpha'), b = await register('qa_beta');
  assert.match(a.cookie, /^__Host-ep_session=[a-f0-9]{64}$/);
  const login = await call('login', { username: 'QA_ALPHA', password });
  assert.equal(login.status, 200); assert.match(login.cookie, /HttpOnly/); assert.match(login.cookie, /Secure/); assert.match(login.cookie, /SameSite=Lax/); assert.match(login.cookie, /Path=\//);
  assert.equal(login.headers.get('cache-control'), 'private, no-store, max-age=0');
  assert.equal((await call('save', { state, revision: 0 }, a)).status, 200);
  assert.equal((await call('save', { state, revision: 0 }, a)).status, 409);
  const cloud = await call(null, {}, a); assert.equal(cloud.body.state.th, 'dark'); assert.equal(cloud.body.revision, 1);
  assert.equal((await call(null, {}, b)).body.state, null);
  assert.equal((await call('save', { state: { ...state, bk: [{ title: 'unsafe', link: 'javascript:alert(1)' }] }, revision: 1 }, a)).status, 200);
  assert.deepEqual((await call(null, {}, a)).body.state.bk, []);
  assert.equal((await call('logout', {}, a)).status, 200); assert.equal((await call(null, {}, a)).body.user, null);
  const active = { cookie: login.cookie.split(';')[0], csrf: login.body.csrf };
  assert.equal((await call('delete', { password }, active)).status, 200);
  assert.equal((await call(null, {}, active)).body.user, null);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM accounts').get().n, 1);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM account_sessions WHERE user_id=?').get(a.user.id).n, 0);
});
test('rejects CSRF, unauthenticated changes, invalid input and duplicate accounts', async t => {
  const { call, register } = await setup(t); const a = await register('qa_csrf');
  assert.equal((await call('register', { username: 'qa_csrf', password })).status, 409);
  assert.equal((await call('register', { username: "x'; drop table accounts;--", password })).status, 400);
  assert.equal((await call('register', { username: 'valid_name', password: 'short' })).status, 400);
  assert.equal((await call('login', { username: 'qa_csrf', password }, {}, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await call('logout', {}, a, { 'X-CSRF-Token': '' })).status, 403);
  assert.equal((await call('save', { state, revision: 0 })).status, 401);
  assert.equal((await call('login', { username: 'qa_csrf', password: 'a wrong long password' })).status, 401);
  assert.equal((await call('save', { state, revision: -1 }, a)).status, 400);
  assert.equal((await call('save', { state: { ...state, ft: new Array(101).fill({ name: 'a' }) }, revision: 0 }, a)).status, 400);
});
test('recovery is single use and revokes all sessions; password change rotates recovery', async t => {
  const { call, register } = await setup(t); const a = await register('qa_recovery');
  const nextPassword = 'another strong password #2026';
  assert.equal((await call('recover', { username: 'qa_recovery', password: nextPassword, recoveryCode: 'wrong' })).status, 401);
  const reset = await call('recover', { username: 'qa_recovery', password: nextPassword, recoveryCode: a.recoveryCode });
  assert.equal(reset.status, 200); assert.notEqual(reset.body.recoveryCode, a.recoveryCode);
  assert.equal((await call(null, {}, a)).body.user, null);
  assert.equal((await call('recover', { username: 'qa_recovery', password, recoveryCode: a.recoveryCode })).status, 401);
  assert.equal((await call('login', { username: 'qa_recovery', password })).status, 401);
  const login = await call('login', { username: 'qa_recovery', password: nextPassword });
  const active = { cookie: login.cookie.split(';')[0], csrf: login.body.csrf };
  const changed = await call('password', { password: nextPassword, newPassword: password }, active); assert.equal(changed.status, 200);
  assert.equal((await call(null, {}, active)).body.user, null);
  const updated = { cookie: changed.cookie.split(';')[0], csrf: changed.body.csrf };
  assert.equal((await call('logout-all', {}, updated)).status, 200); assert.equal((await call(null, {}, updated)).body.user, null);
});
test('rate limits are shared and atomic in the database', async t => {
  const { call } = await setup(t);
  for (let i = 0; i < 5; i++) assert.equal((await call('register', { username: 'qa_rate', password: 'short' })).status, 400);
  const limited = await call('register', { username: 'qa_rate', password }); assert.equal(limited.status, 429); assert.ok(Number(limited.headers.get('retry-after')) > 0);
});
test('storage gateway fails closed without credentials and never exposes CORS', async () => {
  const request = new Request('https://worker.example/account-storage', { method: 'POST', body: '{}' });
  assert.equal((await accountStorage(request, {})).status, 503);
  const denied = await accountStorage(request, { ACCOUNT_SERVICE_KEY: 'secret', ACCOUNTS: {} });
  assert.equal(denied.status, 404); assert.equal(denied.headers.has('Access-Control-Allow-Origin'), false);
});
