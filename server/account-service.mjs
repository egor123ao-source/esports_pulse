import { createHash, createHmac, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { validateBackup } from '../experience-core.js';

const scrypt = promisify(scryptCallback);
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const MAX_BODY = 3500000;
const digest = value => createHash('sha256').update(value).digest('hex');
const equal = (a, b) => typeof a === 'string' && typeof b === 'string' && Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const failure = (status, message) => Object.assign(new Error(message), { status });
const usernameOf = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const recoveryHash = value => digest(typeof value === 'string' ? value.replace(/[-\s]/g, '').toLowerCase() : '');
const newRecovery = () => randomBytes(24).toString('hex').match(/.{1,8}/g).join('-');
function checkPassword(value) {
  if (typeof value !== 'string' || value.length < 12 || value.length > 128) throw failure(400, 'Пароль должен содержать от 12 до 128 символов.');
}
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
  return `scrypt:131072:8:1:${salt}:${hash.toString('hex')}`;
}
export async function verifyPassword(password, stored) {
  const parts = (stored || '').split(':');
  // Missing users still incur the same password derivation work.
  const salt = parts.length === 6 ? parts[4] : '00000000000000000000000000000000';
  const hash = await scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
  return parts.length === 6 && equal(hash.toString('hex'), parts[5]);
}

export function remoteStorage(env = process.env) {
  return async (op, params) => {
    if (!env.ACCOUNT_SERVICE_KEY) throw failure(503, 'Вход временно недоступен. Попробуйте позже.');
    const response = await fetch('https://esports-pulse-api.sdtwg.workers.dev/account-storage', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.ACCOUNT_SERVICE_KEY}` },
      body: JSON.stringify({ op, params }),
    });
    if (!response.ok) throw failure(503, 'Хранилище аккаунтов временно недоступно.');
    return (await response.json()).result;
  };
}

export function createAccountHandler({ env = process.env, storage = remoteStorage(env), now = () => Date.now() } = {}) {
  const local = !env.VERCEL && env.NODE_ENV !== 'production';
  const cookieName = local ? 'ep_session' : '__Host-ep_session';
  const origins = new Set(['https://esports-pulse-news.vercel.app', ...(env.ACCOUNT_ORIGINS || '').split(',').filter(Boolean)]);
  if (env.VERCEL_URL) origins.add('https://' + env.VERCEL_URL);
  if (local) { origins.add('http://127.0.0.1:4173'); origins.add('http://localhost:4173'); }
  const csrf = token => createHmac('sha256', env.ACCOUNT_SERVICE_KEY || 'local-tests').update('csrf:' + token).digest('hex');
  const cookie = (token = '') => `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? SESSION_SECONDS : 0}${local ? '' : '; Secure'}`;
  const publicAccount = (user, token) => ({ user: { id: user.id, username: user.username, createdAt: user.created_at }, csrf: csrf(token), state: user.state ? JSON.parse(user.state) : null, revision: user.revision || 0 });

  return async function accountHandler(request, response) {
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('Cache-Control', 'private, no-store, max-age=0');
    response.setHeader('Vary', 'Cookie');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Robots-Tag', 'noindex');
    const send = (status, body) => { response.statusCode = status; response.end(JSON.stringify(body)); };
    try {
      if (!['GET', 'POST'].includes(request.method)) { response.setHeader('Allow', 'GET, POST'); throw failure(405, 'Метод не поддерживается.'); }
      const rawCookie = (request.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
      const token = /^[a-f0-9]{64}$/.test(rawCookie || '') ? rawCookie : '';
      const tokenHash = digest(token), time = Math.floor(now() / 1000);
      if (request.method === 'GET') {
        if (!token) return send(200, { user: null });
        const user = await storage('session', { tokenHash, now: time });
        if (!user) { response.setHeader('Set-Cookie', cookie()); return send(200, { user: null }); }
        return send(200, publicAccount(user, token));
      }
      if (!origins.has(request.headers.origin)) throw failure(403, 'Запрос отклонён. Откройте форму на сайте Esports Pulse.');
      if (!(request.headers['content-type'] || '').toLowerCase().startsWith('application/json')) throw failure(415, 'Ожидается JSON.');
      if (Number(request.headers['content-length']) > MAX_BODY) throw failure(413, 'Слишком большой запрос.');
      let data;
      if (request.body !== undefined) {
        if (Buffer.byteLength(typeof request.body === 'string' ? request.body : JSON.stringify(request.body)) > MAX_BODY) throw failure(413, 'Слишком большой запрос.');
        try { data = typeof request.body === 'string' ? JSON.parse(request.body) : request.body; } catch { throw failure(400, 'Некорректный запрос.'); }
      } else {
        let size = 0; const chunks = [];
        for await (const chunk of request) { size += chunk.length; if (size > MAX_BODY) throw failure(413, 'Слишком большой запрос.'); chunks.push(chunk); }
        try { data = JSON.parse(Buffer.concat(chunks).toString()); } catch { throw failure(400, 'Некорректный запрос.'); }
      }
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw failure(400, 'Некорректный запрос.');
      const { action } = data;
      const publicActions = ['register', 'login', 'recover'];
      const privateActions = ['save', 'logout', 'logout-all', 'password', 'delete'];
      if (![...publicActions, ...privateActions].includes(action)) throw failure(400, 'Неизвестное действие.');
      let user;
      if (privateActions.includes(action)) {
        user = token && await storage('session', { tokenHash, now: time });
        if (!user) throw failure(401, 'Войдите в аккаунт ещё раз.');
        if (!equal(request.headers['x-csrf-token'], csrf(token))) throw failure(403, 'Обновите страницу и повторите действие.');
      }
      const username = usernameOf(data.username);
      if (publicActions.includes(action) || ['password', 'delete'].includes(action)) {
        const window = action === 'login' ? 900 : 3600;
        const ip = env.VERCEL ? (request.headers['x-vercel-forwarded-for'] || request.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim() : request.socket?.remoteAddress || 'local';
        const bucket = Math.floor(time / window);
        const limit = action === 'login' ? 15 : 5;
        const keys = [`${action}:ip:${digest(ip)}:${bucket}`, `${action}:user:${digest(user?.id || username)}:${bucket}`];
        if (!(await storage('rate', { keys, limit, now: time, expires: (bucket + 1) * window })).allowed) { response.setHeader('Retry-After', String((bucket + 1) * window - time)); throw failure(429, 'Слишком много попыток. Попробуйте позже.'); }
      }
      const openSession = async account => {
        const next = randomBytes(32).toString('hex');
        if (!await storage('session-create', { tokenHash: digest(next), id: account.id, passwordHash: account.password_hash, expires: time + SESSION_SECONDS })) throw failure(409, 'Данные аккаунта изменились. Войдите ещё раз.');
        if (token) await storage('logout', { tokenHash });
        response.setHeader('Set-Cookie', cookie(next));
        const full = await storage('session', { tokenHash: digest(next), now: time });
        return publicAccount(full, next);
      };
      if (publicActions.includes(action)) {
        if (!/^[a-z0-9_]{3,24}$/.test(username)) throw failure(400, 'Логин: от 3 до 24 латинских букв, цифр или знаков _.');
        checkPassword(data.password);
        if (action === 'register') {
          const passwordHash = await hashPassword(data.password), recoveryCode = newRecovery();
          const account = await storage('create', { id: randomUUID(), username, passwordHash, recoveryHash: recoveryHash(recoveryCode), now: time });
          if (!account) throw failure(409, 'Этот логин уже занят. Выберите другой или войдите.');
          return send(201, { ...await openSession({ ...account, password_hash: passwordHash }), recoveryCode });
        }
        const account = await storage('find', { username });
        if (action === 'login') {
          if (!await verifyPassword(data.password, account?.password_hash)) throw failure(401, 'Неверный логин или пароль.');
          return send(200, await openSession(account));
        }
        if (typeof data.recoveryCode !== 'string' || data.recoveryCode.length > 100 || !account || !equal(recoveryHash(data.recoveryCode), account.recovery_hash)) throw failure(401, 'Неверный логин или резервный код.');
        const recoveryCode = newRecovery(), passwordHash = await hashPassword(data.password);
        if (!await storage('credentials', { id: account.id, recovery: true, previous: account.recovery_hash, passwordHash, recoveryHash: recoveryHash(recoveryCode) })) throw failure(409, 'Код уже использован.');
        response.setHeader('Set-Cookie', cookie());
        return send(200, { ok: true, recoveryCode });
      }
      if (action === 'save') {
        const bucket = Math.floor(time / 60);
        if (!(await storage('rate', { keys: [`save:${user.id}:${bucket}`], limit: 60, now: time, expires: (bucket + 1) * 60 })).allowed) { response.setHeader('Retry-After', '60'); throw failure(429, 'Слишком много сохранений. Повторите через минуту.'); }
        if (!Number.isSafeInteger(data.revision) || data.revision < 0) throw failure(400, 'Некорректная версия данных.');
        let state;
        try { state = validateBackup({ app: 'esports-pulse', version: 1, data: data.state }); } catch { throw failure(400, 'Не удалось проверить сохранения.'); }
        const updated = await storage('state', { id: user.id, state: JSON.stringify(state), revision: data.revision });
        if (!updated) throw failure(409, 'Сохранения изменились на другом устройстве. Выберите нужную версию в аккаунте.');
        return send(200, updated);
      }
      if (action === 'logout' || action === 'logout-all') {
        await storage(action, { tokenHash, id: user.id }); response.setHeader('Set-Cookie', cookie()); return send(200, { ok: true });
      }
      checkPassword(data.password);
      const account = await storage('find', { username: user.username });
      if (!await verifyPassword(data.password, account?.password_hash)) throw failure(401, 'Неверный текущий пароль.');
      if (action === 'delete') {
        if (!await storage('delete', { id: user.id, passwordHash: account.password_hash })) throw failure(409, 'Данные изменились. Повторите вход.');
        response.setHeader('Set-Cookie', cookie()); return send(200, { ok: true });
      }
      checkPassword(data.newPassword);
      const recoveryCode = newRecovery(), passwordHash = await hashPassword(data.newPassword);
      if (!await storage('credentials', { id: user.id, previous: account.password_hash, passwordHash, recoveryHash: recoveryHash(recoveryCode) })) throw failure(409, 'Пароль уже изменился.');
      return send(200, { ...await openSession({ ...account, password_hash: passwordHash }), recoveryCode });
    } catch (error) {
      send(error.status || 503, { error: error.status ? error.message : 'Сервис аккаунтов временно недоступен. Повторите позже.' });
    }
  };
}
