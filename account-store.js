// Private database gateway. Only the Vercel server has ACCOUNT_SERVICE_KEY.
// Public requests never select SQL or supply a user id to the account API.
export async function storageOperation(db, op, p) {
  const query = (sql, args = []) => db.prepare(sql).bind(...args);
  switch (op) {
    case 'rate': {
      const results = await db.batch([
        query('DELETE FROM account_limits WHERE expires_at < ?', [p.now]),
        query('DELETE FROM account_sessions WHERE expires_at < ?', [p.now]),
        ...p.keys.map(key => query('INSERT INTO account_limits(key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count', [key, p.expires])),
      ]);
      return { allowed: results.slice(2).every(r => r.results[0].count <= p.limit) };
    }
    case 'find': return query('SELECT id,username,password_hash,recovery_hash,created_at FROM accounts WHERE username=?', [p.username]).first();
    case 'create': return query('INSERT INTO accounts(id,username,password_hash,recovery_hash,created_at) VALUES (?,?,?,?,?) ON CONFLICT(username) DO NOTHING RETURNING id,username,created_at', [p.id, p.username, p.passwordHash, p.recoveryHash, p.now]).first();
    case 'session-create': return query('INSERT INTO account_sessions(token_hash,user_id,expires_at) SELECT ?,id,? FROM accounts WHERE id=? AND password_hash=? RETURNING user_id', [p.tokenHash, p.expires, p.id, p.passwordHash]).first();
    case 'session': return query('SELECT a.id,a.username,a.created_at,a.state,a.revision FROM account_sessions s JOIN accounts a ON a.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?', [p.tokenHash, p.now]).first();
    case 'logout': await query('DELETE FROM account_sessions WHERE token_hash=?', [p.tokenHash]).run(); return { ok: true };
    case 'logout-all': await query('DELETE FROM account_sessions WHERE user_id=?', [p.id]).run(); return { ok: true };
    case 'state': return query('UPDATE accounts SET state=?,revision=revision+1 WHERE id=? AND revision=? RETURNING revision', [p.state, p.id, p.revision]).first();
    case 'credentials': {
      const guard = p.recovery ? 'recovery_hash' : 'password_hash';
      const results = await db.batch([
        query(`UPDATE accounts SET password_hash=?,recovery_hash=? WHERE id=? AND ${guard}=? RETURNING id`, [p.passwordHash, p.recoveryHash, p.id, p.previous]),
        query('DELETE FROM account_sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND recovery_hash=?)', [p.id, p.id, p.recoveryHash]),
      ]);
      return results[0].results[0] || null;
    }
    case 'delete': return query('DELETE FROM accounts WHERE id=? AND password_hash=? RETURNING id', [p.id, p.passwordHash]).first();
    default: throw new Error('Unknown storage operation');
  }
}

export async function accountStorage(request, env) {
  const headers = { 'Cache-Control': 'no-store', 'Content-Type': 'application/json', 'X-Robots-Tag': 'noindex' };
  const reply = (body, status) => new Response(JSON.stringify(body), { status, headers });
  if (!env.ACCOUNT_SERVICE_KEY || !env.ACCOUNTS) return reply({ error: 'Unavailable' }, 503);
  // Compare fixed-size digests so a prefix cannot be guessed through timing.
  const digest = value => crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  const [a, b] = await Promise.all([digest(request.headers.get('authorization') || ''), digest('Bearer ' + env.ACCOUNT_SERVICE_KEY)]);
  let mismatch = 0;
  new Uint8Array(a).forEach((v, i) => { mismatch |= v ^ new Uint8Array(b)[i]; });
  if (mismatch || request.method !== 'POST') return reply({ error: 'Not found' }, 404);
  try {
    if (Number(request.headers.get('content-length')) > 4000000) return reply({ error: 'Too large' }, 413);
    const raw = await request.text();
    if (raw.length > 4000000) return reply({ error: 'Too large' }, 413);
    const { op, params } = JSON.parse(raw);
    return reply({ result: await storageOperation(env.ACCOUNTS, op, params) }, 200);
  } catch { return reply({ error: 'Storage unavailable' }, 503); }
}
