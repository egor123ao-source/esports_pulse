import test from 'node:test';
import assert from 'node:assert/strict';

function makeReq(path, method = 'GET') {
  const req = { method, url: path, headers: { accept: 'application/json' } };
  req[Symbol.asyncIterator] = () => ({ next: async () => ({ done: true }) });
  return req;
}

const urlOf = (input) => (input instanceof Request ? input.url : String(input));

function makeRes() {
  return {
    statusCode: 0, headers: {}, body: '', headersSent: false,
    status(code) { this.statusCode = code; return this; },
    setHeader(key, value) { this.headers[String(key).toLowerCase()] = value; return this; },
    send(body) { this.body = body == null ? '' : Buffer.from(body).toString('utf8'); this.headersSent = true; return this; },
    end(body) { this.body = body == null ? '' : Buffer.from(body).toString('utf8'); this.headersSent = true; return this; },
  };
}

test('adapter falls back to the legacy worker origin without PANDASCORE_TOKEN', async (t) => {
  delete process.env.PANDASCORE_TOKEN;
  const seen = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input) => { seen.push(urlOf(input)); return Response.json({ ok: true, source: 'legacy' }); };
  t.after(() => { globalThis.fetch = realFetch; });
  const handler = (await import('../api/[[...route]].js')).default;
  const res = makeRes();
  await handler(makeReq('/api/live'), res);
  assert.equal(res.statusCode, 200);
  assert.ok(seen[0].startsWith('https://esports-pulse-api.sdtwg.workers.dev/live'), 'legacy fallback: ' + seen[0]);
  assert.match(res.body, /"ok"/);
});

test('adapter serves unknown routes as 404 while the token is missing', async (t) => {
  delete process.env.PANDASCORE_TOKEN;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('must not be called'); };
  t.after(() => { globalThis.fetch = realFetch; });
  const handler = (await import('../api/[[...route]].js')).default;
  const res = makeRes();
  await handler(makeReq('/api/account-storage'), res);
  assert.equal(res.statusCode, 404);
});

test('adapter runs the worker inline when PANDASCORE_TOKEN is set', async (t) => {
  process.env.PANDASCORE_TOKEN = 'test-token';
  process.env.ALLOWED_ORIGIN = '*';
  const seen = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input) => { seen.push(urlOf(input)); return Response.json([]); };
  t.after(() => { globalThis.fetch = realFetch; delete process.env.PANDASCORE_TOKEN; });
  const handler = (await import('../api/[[...route]].js')).default;
  const res = makeRes();
  await handler(makeReq('/api/live'), res);
  assert.ok(seen.some((u) => u.includes('api.pandascore.co')), 'worker should call PandaScore upstream');
});
