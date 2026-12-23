// api/[[...route]].js
import { createHash, createHmac, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
function safeURL(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password ? u.href : "";
  } catch {
    return "";
  }
}
function normalizeTeams(value) {
  if (!Array.isArray(value)) return [];
  const entries = value.map((t) => typeof t === "string" ? { name: t, game: "" } : t).filter((t) => t && typeof t.name === "string" && t.name.trim()).map((t) => ({ name: t.name.trim(), game: typeof t.game === "string" ? t.game : "" }));
  return [...new Map(entries.map((t) => [`${t.game}|${t.name.toLowerCase()}`, t])).values()];
}
var GAMES;
var init_app_core = __esm({
  "app-core.js"() {
    GAMES = [["all", "\u0412\u0441\u0435 \u0438\u0433\u0440\u044B"], ["csgo", "CS2"], ["dota2", "Dota 2"], ["valorant", "Valorant"], ["lol", "LoL"], ["r6siege", "R6 Siege"], ["ow", "Overwatch"], ["rl", "Rocket League"], ["codmw", "Call of Duty"]];
  }
});
function validateBackup(input) {
  if (!input || input.app !== "esports-pulse" || input.version !== 1 || !input.data || typeof input.data !== "object") throw new Error("\u042D\u0442\u043E \u043D\u0435 \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u0430\u044F \u043A\u043E\u043F\u0438\u044F Esports Pulse");
  const d = input.data;
  if (![d.ft, d.fav, d.bk].every(Array.isArray) || d.ft.length > 100 || d.fav.length > 100 || d.bk.length > 500) throw new Error("\u041F\u043E\u0432\u0440\u0435\u0436\u0434\u0451\u043D\u043D\u044B\u0439 \u0444\u0430\u0439\u043B \u0438\u043B\u0438 \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u043D\u043E\u0433\u043E \u0437\u0430\u043F\u0438\u0441\u0435\u0439");
  const ft = normalizeTeams(d.ft).map((t) => ({ name: text(t.name, 80), game: games.has(t.game) ? t.game : "" }));
  const fav = d.fav.filter((p) => p && typeof p.n === "string" && games.has(p.g)).map((p) => ({ n: text(p.n, 80), g: p.g }));
  const bk = d.bk.filter((n) => n && safeURL(n.link) && typeof n.title === "string").map((n) => ({ title: text(n.title), link: safeURL(n.link), src: text(n.src, 80), sum: text(n.sum, 2e3), tt: text(n.tt), ts: text(n.ts, 2e3), img: safeURL(n.img), date: Number.isFinite(new Date(n.date).getTime()) ? new Date(n.date).toISOString() : null }));
  return { ft, fav, bk, game: games.has(d.game) ? d.game : "all", th: ["light", "dark"].includes(d.th) ? d.th : null, hideScores: d.hideScores === true, orig: d.orig === true, compact: d.compact === true };
}
var games;
var text;
var init_experience_core = __esm({
  "experience-core.js"() {
    init_app_core();
    games = new Set(GAMES.map(([key]) => key));
    text = (value, limit = 300) => typeof value === "string" ? value.slice(0, limit) : "";
  }
});
function checkPassword(value) {
  if (typeof value !== "string" || value.length < 12 || value.length > 128) throw failure(400, "\u041F\u0430\u0440\u043E\u043B\u044C \u0434\u043E\u043B\u0436\u0435\u043D \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u043E\u0442 12 \u0434\u043E 128 \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432.");
}
async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = await scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
  return `scrypt:131072:8:1:${salt}:${hash.toString("hex")}`;
}
async function verifyPassword(password, stored) {
  const parts = (stored || "").split(":");
  const salt = parts.length === 6 ? parts[4] : "00000000000000000000000000000000";
  const hash = await scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
  return parts.length === 6 && equal(hash.toString("hex"), parts[5]);
}
function remoteStorage(env = process.env) {
  return async (op, params) => {
    if (!env.ACCOUNT_SERVICE_KEY) throw failure(503, "\u0412\u0445\u043E\u0434 \u0432\u0440\u0435\u043C\u0435\u043D\u043D\u043E \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u043F\u043E\u0437\u0436\u0435.");
    const response = await fetch("https://esports-pulse-api.sdtwg.workers.dev/account-storage", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(12e3),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.ACCOUNT_SERVICE_KEY}` },
      body: JSON.stringify({ op, params })
    });
    if (!response.ok) throw failure(503, "\u0425\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0435 \u0430\u043A\u043A\u0430\u0443\u043D\u0442\u043E\u0432 \u0432\u0440\u0435\u043C\u0435\u043D\u043D\u043E \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u043E.");
    return (await response.json()).result;
  };
}
function createAccountHandler({ env = process.env, storage = remoteStorage(env), now = () => Date.now() } = {}) {
  const local = !env.VERCEL && env.NODE_ENV !== "production";
  const cookieName = local ? "ep_session" : "__Host-ep_session";
  const origins = /* @__PURE__ */ new Set(["https://esports-pulse-news.vercel.app", ...(env.ACCOUNT_ORIGINS || "").split(",").filter(Boolean)]);
  if (env.VERCEL_URL) origins.add("https://" + env.VERCEL_URL);
  if (local) {
    origins.add("http://127.0.0.1:4173");
    origins.add("http://localhost:4173");
  }
  const csrf = (token) => createHmac("sha256", env.ACCOUNT_SERVICE_KEY || "local-tests").update("csrf:" + token).digest("hex");
  const cookie = (token = "") => `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? SESSION_SECONDS : 0}${local ? "" : "; Secure"}`;
  const publicAccount = (user, token) => ({ user: { id: user.id, username: user.username, createdAt: user.created_at }, csrf: csrf(token), state: user.state ? JSON.parse(user.state) : null, revision: user.revision || 0 });
  return async function accountHandler(request, response) {
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader("Cache-Control", "private, no-store, max-age=0");
    response.setHeader("Vary", "Cookie");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Robots-Tag", "noindex");
    const send2 = (status, body) => {
      response.statusCode = status;
      response.end(JSON.stringify(body));
    };
    try {
      if (!["GET", "POST"].includes(request.method)) {
        response.setHeader("Allow", "GET, POST");
        throw failure(405, "\u041C\u0435\u0442\u043E\u0434 \u043D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442\u0441\u044F.");
      }
      const rawCookie = (request.headers.cookie || "").split(";").map((s) => s.trim()).find((s) => s.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
      const token = /^[a-f0-9]{64}$/.test(rawCookie || "") ? rawCookie : "";
      const tokenHash = digest(token), time = Math.floor(now() / 1e3);
      if (request.method === "GET") {
        if (!token) return send2(200, { user: null });
        const user2 = await storage("session", { tokenHash, now: time });
        if (!user2) {
          response.setHeader("Set-Cookie", cookie());
          return send2(200, { user: null });
        }
        return send2(200, publicAccount(user2, token));
      }
      if (!origins.has(request.headers.origin)) throw failure(403, "\u0417\u0430\u043F\u0440\u043E\u0441 \u043E\u0442\u043A\u043B\u043E\u043D\u0451\u043D. \u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u0444\u043E\u0440\u043C\u0443 \u043D\u0430 \u0441\u0430\u0439\u0442\u0435 Esports Pulse.");
      if (!(request.headers["content-type"] || "").toLowerCase().startsWith("application/json")) throw failure(415, "\u041E\u0436\u0438\u0434\u0430\u0435\u0442\u0441\u044F JSON.");
      if (Number(request.headers["content-length"]) > MAX_BODY) throw failure(413, "\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0439 \u0437\u0430\u043F\u0440\u043E\u0441.");
      let data;
      if (request.body !== void 0) {
        if (Buffer.byteLength(typeof request.body === "string" ? request.body : JSON.stringify(request.body)) > MAX_BODY) throw failure(413, "\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0439 \u0437\u0430\u043F\u0440\u043E\u0441.");
        try {
          data = typeof request.body === "string" ? JSON.parse(request.body) : request.body;
        } catch {
          throw failure(400, "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u0437\u0430\u043F\u0440\u043E\u0441.");
        }
      } else {
        let size = 0;
        const chunks = [];
        for await (const chunk of request) {
          size += chunk.length;
          if (size > MAX_BODY) throw failure(413, "\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0439 \u0437\u0430\u043F\u0440\u043E\u0441.");
          chunks.push(chunk);
        }
        try {
          data = JSON.parse(Buffer.concat(chunks).toString());
        } catch {
          throw failure(400, "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u0437\u0430\u043F\u0440\u043E\u0441.");
        }
      }
      if (!data || typeof data !== "object" || Array.isArray(data)) throw failure(400, "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 \u0437\u0430\u043F\u0440\u043E\u0441.");
      const { action } = data;
      const publicActions = ["register", "login", "recover"];
      const privateActions = ["save", "logout", "logout-all", "password", "delete"];
      if (![...publicActions, ...privateActions].includes(action)) throw failure(400, "\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u043E\u0435 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0435.");
      let user;
      if (privateActions.includes(action)) {
        user = token && await storage("session", { tokenHash, now: time });
        if (!user) throw failure(401, "\u0412\u043E\u0439\u0434\u0438\u0442\u0435 \u0432 \u0430\u043A\u043A\u0430\u0443\u043D\u0442 \u0435\u0449\u0451 \u0440\u0430\u0437.");
        if (!equal(request.headers["x-csrf-token"], csrf(token))) throw failure(403, "\u041E\u0431\u043D\u043E\u0432\u0438\u0442\u0435 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u0443 \u0438 \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0435.");
      }
      const username = usernameOf(data.username);
      if (publicActions.includes(action) || ["password", "delete"].includes(action)) {
        const window = action === "login" ? 900 : 3600;
        const ip = env.VERCEL ? (request.headers["x-vercel-forwarded-for"] || request.headers["x-forwarded-for"] || "unknown").split(",")[0].trim() : request.socket?.remoteAddress || "local";
        const bucket = Math.floor(time / window);
        const limit = action === "login" ? 15 : 5;
        const keys = [`${action}:ip:${digest(ip)}:${bucket}`, `${action}:user:${digest(user?.id || username)}:${bucket}`];
        if (!(await storage("rate", { keys, limit, now: time, expires: (bucket + 1) * window })).allowed) {
          response.setHeader("Retry-After", String((bucket + 1) * window - time));
          throw failure(429, "\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u043D\u043E\u0433\u043E \u043F\u043E\u043F\u044B\u0442\u043E\u043A. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u043F\u043E\u0437\u0436\u0435.");
        }
      }
      const openSession = async (account2) => {
        const next = randomBytes(32).toString("hex");
        if (!await storage("session-create", { tokenHash: digest(next), id: account2.id, passwordHash: account2.password_hash, expires: time + SESSION_SECONDS })) throw failure(409, "\u0414\u0430\u043D\u043D\u044B\u0435 \u0430\u043A\u043A\u0430\u0443\u043D\u0442\u0430 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0438\u0441\u044C. \u0412\u043E\u0439\u0434\u0438\u0442\u0435 \u0435\u0449\u0451 \u0440\u0430\u0437.");
        if (token) await storage("logout", { tokenHash });
        response.setHeader("Set-Cookie", cookie(next));
        const full = await storage("session", { tokenHash: digest(next), now: time });
        return publicAccount(full, next);
      };
      if (publicActions.includes(action)) {
        if (!/^[a-z0-9_]{3,24}$/.test(username)) throw failure(400, "\u041B\u043E\u0433\u0438\u043D: \u043E\u0442 3 \u0434\u043E 24 \u043B\u0430\u0442\u0438\u043D\u0441\u043A\u0438\u0445 \u0431\u0443\u043A\u0432, \u0446\u0438\u0444\u0440 \u0438\u043B\u0438 \u0437\u043D\u0430\u043A\u043E\u0432 _.");
        checkPassword(data.password);
        if (action === "register") {
          const passwordHash3 = await hashPassword(data.password), recoveryCode3 = newRecovery();
          const account3 = await storage("create", { id: randomUUID(), username, passwordHash: passwordHash3, recoveryHash: recoveryHash(recoveryCode3), now: time });
          if (!account3) throw failure(409, "\u042D\u0442\u043E\u0442 \u043B\u043E\u0433\u0438\u043D \u0443\u0436\u0435 \u0437\u0430\u043D\u044F\u0442. \u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0434\u0440\u0443\u0433\u043E\u0439 \u0438\u043B\u0438 \u0432\u043E\u0439\u0434\u0438\u0442\u0435.");
          return send2(201, { ...await openSession({ ...account3, password_hash: passwordHash3 }), recoveryCode: recoveryCode3 });
        }
        const account2 = await storage("find", { username });
        if (action === "login") {
          if (!await verifyPassword(data.password, account2?.password_hash)) throw failure(401, "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u043B\u043E\u0433\u0438\u043D \u0438\u043B\u0438 \u043F\u0430\u0440\u043E\u043B\u044C.");
          return send2(200, await openSession(account2));
        }
        if (typeof data.recoveryCode !== "string" || data.recoveryCode.length > 100 || !account2 || !equal(recoveryHash(data.recoveryCode), account2.recovery_hash)) throw failure(401, "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u043B\u043E\u0433\u0438\u043D \u0438\u043B\u0438 \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u044B\u0439 \u043A\u043E\u0434.");
        const recoveryCode2 = newRecovery(), passwordHash2 = await hashPassword(data.password);
        if (!await storage("credentials", { id: account2.id, recovery: true, previous: account2.recovery_hash, passwordHash: passwordHash2, recoveryHash: recoveryHash(recoveryCode2) })) throw failure(409, "\u041A\u043E\u0434 \u0443\u0436\u0435 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D.");
        response.setHeader("Set-Cookie", cookie());
        return send2(200, { ok: true, recoveryCode: recoveryCode2 });
      }
      if (action === "save") {
        const bucket = Math.floor(time / 60);
        if (!(await storage("rate", { keys: [`save:${user.id}:${bucket}`], limit: 60, now: time, expires: (bucket + 1) * 60 })).allowed) {
          response.setHeader("Retry-After", "60");
          throw failure(429, "\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u043D\u043E\u0433\u043E \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0439. \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u0447\u0435\u0440\u0435\u0437 \u043C\u0438\u043D\u0443\u0442\u0443.");
        }
        if (!Number.isSafeInteger(data.revision) || data.revision < 0) throw failure(400, "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u0430\u044F \u0432\u0435\u0440\u0441\u0438\u044F \u0434\u0430\u043D\u043D\u044B\u0445.");
        let state;
        try {
          state = validateBackup({ app: "esports-pulse", version: 1, data: data.state });
        } catch {
          throw failure(400, "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F.");
        }
        const updated = await storage("state", { id: user.id, state: JSON.stringify(state), revision: data.revision });
        if (!updated) throw failure(409, "\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0438\u0441\u044C \u043D\u0430 \u0434\u0440\u0443\u0433\u043E\u043C \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u0435. \u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043D\u0443\u0436\u043D\u0443\u044E \u0432\u0435\u0440\u0441\u0438\u044E \u0432 \u0430\u043A\u043A\u0430\u0443\u043D\u0442\u0435.");
        return send2(200, updated);
      }
      if (action === "logout" || action === "logout-all") {
        await storage(action, { tokenHash, id: user.id });
        response.setHeader("Set-Cookie", cookie());
        return send2(200, { ok: true });
      }
      checkPassword(data.password);
      const account = await storage("find", { username: user.username });
      if (!await verifyPassword(data.password, account?.password_hash)) throw failure(401, "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0442\u0435\u043A\u0443\u0449\u0438\u0439 \u043F\u0430\u0440\u043E\u043B\u044C.");
      if (action === "delete") {
        if (!await storage("delete", { id: user.id, passwordHash: account.password_hash })) throw failure(409, "\u0414\u0430\u043D\u043D\u044B\u0435 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0438\u0441\u044C. \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u0432\u0445\u043E\u0434.");
        response.setHeader("Set-Cookie", cookie());
        return send2(200, { ok: true });
      }
      checkPassword(data.newPassword);
      const recoveryCode = newRecovery(), passwordHash = await hashPassword(data.newPassword);
      if (!await storage("credentials", { id: user.id, previous: account.password_hash, passwordHash, recoveryHash: recoveryHash(recoveryCode) })) throw failure(409, "\u041F\u0430\u0440\u043E\u043B\u044C \u0443\u0436\u0435 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0441\u044F.");
      return send2(200, { ...await openSession({ ...account, password_hash: passwordHash }), recoveryCode });
    } catch (error) {
      send2(error.status || 503, { error: error.status ? error.message : "\u0421\u0435\u0440\u0432\u0438\u0441 \u0430\u043A\u043A\u0430\u0443\u043D\u0442\u043E\u0432 \u0432\u0440\u0435\u043C\u0435\u043D\u043D\u043E \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D. \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u043F\u043E\u0437\u0436\u0435." });
    }
  };
}
var scrypt;
var SESSION_SECONDS;
var MAX_BODY;
var digest;
var equal;
var failure;
var usernameOf;
var recoveryHash;
var newRecovery;
var init_account_service = __esm({
  "server/account-service.mjs"() {
    init_experience_core();
    scrypt = promisify(scryptCallback);
    SESSION_SECONDS = 30 * 24 * 60 * 60;
    MAX_BODY = 35e5;
    digest = (value) => createHash("sha256").update(value).digest("hex");
    equal = (a, b) => typeof a === "string" && typeof b === "string" && Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
    failure = (status, message) => Object.assign(new Error(message), { status });
    usernameOf = (value) => typeof value === "string" ? value.trim().toLowerCase() : "";
    recoveryHash = (value) => digest(typeof value === "string" ? value.replace(/[-\s]/g, "").toLowerCase() : "");
    newRecovery = () => randomBytes(24).toString("hex").match(/.{1,8}/g).join("-");
  }
});
var account_exports = {};
__export(account_exports, {
  default: () => account_default
});
var account_default;
var init_account = __esm({
  "api/account.js"() {
    init_account_service();
    account_default = createAccountHandler();
  }
});
async function storageOperation(db, op, p) {
  const query = (sql, args = []) => db.prepare(sql).bind(...args);
  switch (op) {
    case "rate": {
      const results = await db.batch([
        query("DELETE FROM account_limits WHERE expires_at < ?", [p.now]),
        query("DELETE FROM account_sessions WHERE expires_at < ?", [p.now]),
        ...p.keys.map((key) => query("INSERT INTO account_limits(key,count,expires_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count", [key, p.expires]))
      ]);
      return { allowed: results.slice(2).every((r) => r.results[0].count <= p.limit) };
    }
    case "find":
      return query("SELECT id,username,password_hash,recovery_hash,created_at FROM accounts WHERE username=?", [p.username]).first();
    case "create":
      return query("INSERT INTO accounts(id,username,password_hash,recovery_hash,created_at) VALUES (?,?,?,?,?) ON CONFLICT(username) DO NOTHING RETURNING id,username,created_at", [p.id, p.username, p.passwordHash, p.recoveryHash, p.now]).first();
    case "session-create":
      return query("INSERT INTO account_sessions(token_hash,user_id,expires_at) SELECT ?,id,? FROM accounts WHERE id=? AND password_hash=? RETURNING user_id", [p.tokenHash, p.expires, p.id, p.passwordHash]).first();
    case "session":
      return query("SELECT a.id,a.username,a.created_at,a.state,a.revision FROM account_sessions s JOIN accounts a ON a.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?", [p.tokenHash, p.now]).first();
    case "logout":
      await query("DELETE FROM account_sessions WHERE token_hash=?", [p.tokenHash]).run();
      return { ok: true };
    case "logout-all":
      await query("DELETE FROM account_sessions WHERE user_id=?", [p.id]).run();
      return { ok: true };
    case "state":
      return query("UPDATE accounts SET state=?,revision=revision+1 WHERE id=? AND revision=? RETURNING revision", [p.state, p.id, p.revision]).first();
    case "credentials": {
      const guard = p.recovery ? "recovery_hash" : "password_hash";
      const results = await db.batch([
        query(`UPDATE accounts SET password_hash=?,recovery_hash=? WHERE id=? AND ${guard}=? RETURNING id`, [p.passwordHash, p.recoveryHash, p.id, p.previous]),
        query("DELETE FROM account_sessions WHERE user_id=? AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND recovery_hash=?)", [p.id, p.id, p.recoveryHash])
      ]);
      return results[0].results[0] || null;
    }
    case "delete":
      return query("DELETE FROM accounts WHERE id=? AND password_hash=? RETURNING id", [p.id, p.passwordHash]).first();
    default:
      throw new Error("Unknown storage operation");
  }
}
async function accountStorage(request, env) {
  const headers = { "Cache-Control": "no-store", "Content-Type": "application/json", "X-Robots-Tag": "noindex" };
  const reply = (body, status) => new Response(JSON.stringify(body), { status, headers });
  if (!env.ACCOUNT_SERVICE_KEY || !env.ACCOUNTS) return reply({ error: "Unavailable" }, 503);
  const digest2 = (value) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const [a, b] = await Promise.all([digest2(request.headers.get("authorization") || ""), digest2("Bearer " + env.ACCOUNT_SERVICE_KEY)]);
  let mismatch = 0;
  new Uint8Array(a).forEach((v, i) => {
    mismatch |= v ^ new Uint8Array(b)[i];
  });
  if (mismatch || request.method !== "POST") return reply({ error: "Not found" }, 404);
  try {
    if (Number(request.headers.get("content-length")) > 4e6) return reply({ error: "Too large" }, 413);
    const raw = await request.text();
    if (raw.length > 4e6) return reply({ error: "Too large" }, 413);
    const { op, params } = JSON.parse(raw);
    return reply({ result: await storageOperation(env.ACCOUNTS, op, params) }, 200);
  } catch {
    return reply({ error: "Storage unavailable" }, 503);
  }
}
var HOUR = 60 * 60 * 1e3;
var isDate = (value) => typeof value === "string" && Number.isFinite(Date.parse(value));
function tournamentStatus({ b, e, s, runningMatchAt }, now = Date.now()) {
  const begin = Date.parse(b), end = Date.parse(e), match = Date.parse(runningMatchAt);
  if (Number.isFinite(begin) && Number.isFinite(end) && end < begin) return "unknown";
  if (end <= now) return "past";
  if (begin > now) return "up";
  if (match <= now && now - match < 18 * HOUR) return "run";
  if (s === "run" && begin <= now && end > now) return "run";
  return "unknown";
}
function tournamentMatchDates(matches, now = Date.now()) {
  const dates = { lastMatchAt: null, runningMatchAt: null };
  for (const match of Array.isArray(matches) ? matches : []) {
    if (!match) continue;
    const key = match.status === "finished" ? "lastMatchAt" : match.status === "running" ? "runningMatchAt" : null;
    const date = match.status === "finished" ? match.end_at || match.begin_at : match.begin_at;
    if (key && isDate(date) && Date.parse(date) <= now && (!dates[key] || Date.parse(date) > Date.parse(dates[key]))) dates[key] = date;
  }
  return dates;
}
var excludedSections = /^\/(?:anime|gta|roblox|lego|entertainment|tv-movies|gaming-tech|tech)(?:\/|$)/i;
var excludedTitles = /\b(?:GTA\s*(?:VI|6)|Grand Theft Auto|One Piece|Roblox|LEGO|PS5\s*Pro|redeem(?:able)? codes?|promo codes?|chapter \d+ spoilers?)\b|промокод|код[ыа]? активации|ван пис|спойлер[ыа]? главы/iu;
var competition = /\b(?:esports?|tournaments?|qualifiers?|playoffs?|majors?|grand finals?|semi[- ]?finals?|championships?|rosters?|standings|scrims?|matchups?|bo[1357]|RLCS|LCK|LPL|LEC|LCS|VCT|IEM|BLAST Premier|PGL|ESL Pro League|ESL One|The International|DreamLeague|Riot Games Arena|LTA|CDL|FISSURE Universe)\b|киберспорт|квалифик|турнир|плей[ -]?офф|гранд[ -]?финал|чемпионат|матч(?:е|и|а|у|ей|ем|\b)|ростер|состав[аеуы]?\s+(?:команд|по CS|по Dota)|мажор|мейджор|подписал[аи]?\s+игрок|покинул[аи]?\s+состав/iu;
var competitiveSection = /(?:^|[/:\s-])(?:esports|competitive gaming|pro scene|counter-strike esports|valorant esports|rlcs|киберспорт)(?=$|[/:\s-])/iu;
var utilityTitle = /^\s*(?:how to (?:unlock|get|redeem|download)|best (?:settings|loadouts)|all (?:active )?codes)|промокод|патчноут|системные требования/iu;
function isEsportsArticle(item) {
  if (!item?.title) return false;
  let url;
  try {
    url = new URL(String(item.link).replaceAll("&amp;", "&"));
  } catch {
    return false;
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return false;
  const host = url.hostname.replace(/^www\./, "");
  if (host === "dexerto.com" && excludedSections.test(url.pathname)) return false;
  if (excludedTitles.test(item.title) || utilityTitle.test(item.title)) return false;
  if (host === "hltv.org" && url.pathname.startsWith("/news/")) return true;
  const categories = Array.isArray(item.categories) ? item.categories : [];
  return categories.some((category) => competitiveSection.test(category)) || competitiveSection.test(url.pathname.split("/").slice(0, -1).join("/")) || competition.test(item.title) || competition.test(item.sum || "");
}
var PS = "https://api.pandascore.co";
var G = { csgo: ["CS2", "counterstrike"], dota2: ["Dota 2", "dota2"], valorant: ["Valorant", "valorant"], lol: ["League of Legends", "leagueoflegends"], r6siege: ["Rainbow Six Siege", "rainbowsix"], ow: ["Overwatch", "overwatch"], rl: ["Rocket League", "rocketleague"], codmw: ["Call of Duty", "callofduty"] };
var vs = (s) => ({ "cs-go": "csgo", "dota-2": "dota2", "league-of-legends": "lol", "r6-siege": "r6siege", "cod-mw": "codmw" })[s] || s || "";
var TG = [["csgo", "Counter-Strike"], ["dota2", "Dota 2"], ["valorant", "Valorant"], ["lol", "League of Legends"], ["r6siege", "Rainbow Six Siege"], ["ow", "Overwatch"], ["rl", "Rocket League"], ["codmw", "Call of Duty"], ["mlbb", "Mobile Legends: Bang Bang"], ["kog", "King of Glory"], ["starcraft-2", "StarCraft 2"], ["pubg", "PUBG"], ["fifa", "EA Sports FC"]];
var GAME_SLUGS = new Set(TG.map(([slug]) => slug));
var UPSTREAM_TIMEOUT_MS = 1e4;
var MAX_LIVE_PAGES = 5;
var FEEDS = [
  ["Dexerto", "https://www.dexerto.com/feed/category/esports/", "en"],
  ["Esports Insider", "https://esportsinsider.com/feed", "en"],
  ["HLTV", "https://www.hltv.org/rss/news", "en"],
  ["\u0427\u0435\u043C\u043F.Play", "https://www.championat.com/rss/news/cybersport/esports/", "ru"]
];
var memo = /* @__PURE__ */ new Map();
var inflight = /* @__PURE__ */ new Map();
async function cached(k, ttl, fn, shouldCache = () => true) {
  const h = memo.get(k);
  if (h && h.t > Date.now()) return h.v;
  if (inflight.has(k)) return inflight.get(k);
  const job = Promise.resolve().then(fn).then((v) => {
    if (shouldCache(v)) memo.set(k, { v, t: Date.now() + ttl * 1e3 });
    else memo.delete(k);
    if (memo.size > 300) memo.delete(memo.keys().next().value);
    return v;
  }).finally(() => inflight.delete(k));
  inflight.set(k, job);
  return job;
}
var coalesced = (k, fn) => cached(k, 0, fn, () => false);
async function upstream(url, options, label, format = "json", timeout = UPSTREAM_TIMEOUT_MS) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeout);
  try {
    const r = await fetch(url, { ...options, signal: controller.signal });
    if (!r.ok) throw new Error(label + " " + r.status);
    return { data: await r[format](), headers: r.headers };
  } catch (e) {
    if (controller.signal.aborted) throw new Error(label + ": timeout");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
var psResponse = (path, env) => upstream(PS + path, { headers: { Authorization: "Bearer " + env.PANDASCORE_TOKEN } }, "PandaScore");
var ps = async (path, env) => (await psResponse(path, env)).data;
function hasNextPage(headers, page, size, length) {
  const total = headers.get("X-Total"), link = headers.get("Link");
  return total !== null && /^\d+$/.test(total) ? page * size < Number(total) : link !== null ? /rel="?next"?/.test(link) : length === size;
}
var badRequest = (message) => Object.assign(new Error(message), { status: 400 });
function selectedGames(value, multiple = false) {
  if (!value || value === "all") return [];
  const games2 = [...new Set(value.split(",").map((s) => vs(s.trim())))];
  if (!multiple && games2.length !== 1 || games2.some((g) => !GAME_SLUGS.has(g))) throw badRequest("Unknown game");
  return games2;
}
function scheduleParams(q) {
  const game = selectedGames(q("game"))[0] || "", rawPage = q("page"), page = rawPage ? Number(rawPage) : 1;
  if (!Number.isSafeInteger(page) || page < 1) throw badRequest("page must be an integer >= 1");
  const from = q("from"), to = q("to");
  if (!!from !== !!to) throw badRequest("from and to must be provided together");
  const iso = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value) || !Number.isFinite(Date.parse(value)))
      throw badRequest("from and to must be ISO dates");
    if ((/* @__PURE__ */ new Date(value.slice(0, 10) + "T00:00:00.000Z")).toISOString().slice(0, 10) !== value.slice(0, 10))
      throw badRequest("from and to must be valid calendar dates");
    return new Date(value).toISOString();
  };
  const range = from ? [iso(from), iso(to)] : [];
  if (range.length && range[0] > range[1]) throw badRequest("from must not be after to");
  const kind = q("kind");
  if (kind && !["up", "past"].includes(kind)) throw badRequest("Unknown schedule kind");
  return { game, page, range, kind };
}
async function schedule({ game, page, range, kind }, env) {
  const query = new URLSearchParams({ per_page: "24", page: String(page) });
  if (range.length) query.set("range[begin_at]", range.join(","));
  const get = async (endpoint, sort) => {
    const params = new URLSearchParams(query);
    params.set("sort", sort);
    const { data, headers } = await psResponse(`${game ? "/" + game : ""}/matches/${endpoint}?${params}`, env);
    if (!Array.isArray(data)) throw new Error("PandaScore: invalid matches response");
    return { items: data.map(mm), more: hasNextPage(headers, page, 24, data.length) };
  };
  const empty = { items: [], more: false };
  const [up, past] = await Promise.all([kind === "past" ? empty : get("upcoming", "begin_at"), kind === "up" ? empty : get("past", "-begin_at")]);
  return { up: up.items, past: past.items, more: { up: up.more, past: past.more }, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
}
async function tournaments(games2, env) {
  const selected = games2.length ? TG.filter(([slug]) => games2.includes(slug)) : TG;
  const jobs = selected.flatMap(([slug, game]) => [["running", "run", "per_page=12&sort=-begin_at"], ["upcoming", "up", "per_page=8&sort=begin_at"]].map(([ep, s, qs]) => cached(`trb:${slug}:${ep}`, 600, async () => {
    const data = await ps(`/${slug}/tournaments/${ep}?${qs}`, env);
    if (!Array.isArray(data)) throw new Error("PandaScore: invalid tournaments response");
    return { items: data.map((t) => ({ id: t.id, name: [t.league?.name, t.serie?.full_name, t.name].filter(Boolean).join(", "), game, slug, b: t.begin_at, e: t.end_at, pp: t.prizepool || null, s, ...tournamentMatchDates(t.matches) })), updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  })));
  const results = await Promise.allSettled(jobs), successes = results.filter((r) => r.status === "fulfilled");
  if (!successes.length) throw new Error("PandaScore: tournaments unavailable");
  const items = /* @__PURE__ */ new Map();
  for (const { value } of successes) for (const item of value.items) {
    if (!items.has(item.id)) items.set(item.id, { ...item, s: tournamentStatus(item) });
  }
  return {
    items: [...items.values()],
    partial: successes.length !== results.length,
    updatedAt: successes.map((r) => r.value.updatedAt).sort()[0]
  };
}
var tm = (m, i) => m.opponents?.[i]?.opponent;
var sc = (m, t) => {
  const r = m.results?.find((r2) => r2.team_id === t?.id) ?? m.results?.[m.opponents?.findIndex((o) => o.opponent?.id === t?.id)];
  return r?.score > 0 ? r.score : m.games?.filter((g) => g.winner?.id === t?.id).length || 0;
};
var ev = (m) => [m.league?.name, m.serie?.full_name].filter(Boolean).join(" ");
var mm = (m) => ({
  id: m.id,
  game: m.videogame?.name || "",
  slug: vs(m.videogame?.slug),
  event: ev(m),
  bo: m.number_of_games,
  status: m.status || null,
  a: tm(m, 0)?.name || "TBD",
  b: tm(m, 1)?.name || "TBD",
  x: sc(m, tm(m, 0)),
  y: sc(m, tm(m, 1)),
  aId: tm(m, 0)?.id ?? null,
  bId: tm(m, 1)?.id ?? null,
  aImg: tm(m, 0)?.image_url || null,
  bImg: tm(m, 1)?.image_url || null,
  t: m.begin_at || m.scheduled_at,
  end: m.end_at || null,
  win: m.winner?.name || null,
  stream: (m.streams_list?.find((s) => s.main) || m.streams_list?.[0])?.raw_url || null
});
async function matchDetail(id, game, env) {
  const pre = game ? "/" + game : "";
  const m = await cached(`mdata:${pre}:${id}`, 60, async () => {
    const data = await ps(`${pre}/matches/${id}`, env);
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("PandaScore: invalid match response");
    return data;
  });
  const series = (Array.isArray(m.games) ? m.games : []).map((gm, i) => ({ n: i + 1, type: gm.map?.name || gm.name || null, winner: gm.winner?.name || null }));
  const ids = [...new Set((m.opponents || []).map((o) => o.opponent?.id).filter((tid) => Number.isInteger(tid)))];
  const teams = await Promise.all(ids.map((tid) => cached(`tmr:${tid}`, 300, () => ps(`/teams/${tid}`, env)).catch(() => null)));
  const rosters = teams.filter(Boolean).map((t) => ({ team: t.name || "", players: (t.players || []).map((p) => ({ name: p.name, role: p.role || "", img: p.image_url || null })) }));
  return { match: mm(m), series, rosters, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
}
async function wiki(name, g, env) {
  const wk = (G[g] || G.csgo)[1];
  const { data } = await upstream(`https://liquipedia.net/${wk}/api.php?action=parse&page=${encodeURIComponent(name)}&prop=wikitext&format=json&redirects=1`, { headers: { "User-Agent": env.LP_USER_AGENT || "EsportsPulse/1.0 (contact: you@example.com)" } }, "Liquipedia");
  const t = (data.parse?.wikitext?.["*"] || "").replace(/<!--[\s\S]*?-->/g, "");
  const clean = (v) => v.replace(/\{\{[^}|]*\|?([^}]*)\}\}/g, "$1").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/['{}]/g, "").trim();
  const g1 = (...ks) => {
    for (const k of ks) {
      const m = t.match(new RegExp("^\\s*\\|\\s*" + k + "\\s*=([^\\n]*)", "im"));
      const v = m && clean(m[1]);
      if (v) return v;
    }
    return "";
  };
  return { team: g1("team"), role: g1("roles", "role", "role1", "position", "class"), real: g1("romanized_name", "name"), page: `https://liquipedia.net/${wk}/${encodeURIComponent(name)}`, raw: t };
}
var f = (v, d = 2) => v == null || isNaN(v) ? "\u2014" : (+v).toFixed(d);
async function player(name, game, team2, env) {
  const list = await ps(`${game ? "/" + game : ""}/players?search[name]=${encodeURIComponent(name)}&per_page=30`, env);
  const same = list.filter((x) => x.name.toLowerCase() === name.toLowerCase());
  const p = same.find((x) => team2 && x.current_team?.name === team2) || same[0] || list[0];
  if (!p) throw new Error("player not found");
  const g = game || vs(p.current_videogame?.slug) || "csgo";
  const [st, ms, w] = await Promise.all([
    ps(`/${g}/players/${p.id}/stats`, env).catch(() => null),
    ps(`/players/${p.id}/matches?filter[status]=finished&sort=-begin_at&per_page=10`, env).catch(() => []),
    wiki(p.name, g, env).catch(() => ({}))
  ]);
  const av = st?.averages || st?.stats?.averages, cn = st?.counts || st?.stats?.counts || {};
  let rows = null;
  if (av && g === "csgo") rows = [["\u0420\u0435\u0439\u0442\u0438\u043D\u0433", f(av.hltv_game_rating)], ["K/D", f(av.deaths ? av.kills / av.deaths : null)], ["ADR", f(av.adr, 1)], ["\u0425\u0435\u0434\u0448\u043E\u0442\u044B, %", f(av.kills ? av.headshots / av.kills * 100 : null, 0)], ["KAST, %", f(av.kast <= 1 ? av.kast * 100 : av.kast, 0)], ["\u041A\u0430\u0440\u0442", cn.games_played ?? "\u2014"]];
  else if (av) rows = Object.entries(av).filter(([, v]) => typeof v === "number").slice(0, 6).map(([k, v]) => [k.replace(/_/g, " "), f(v, 1)]);
  const tid = p.current_team?.id;
  const played = ms.filter((m) => m.winner_id);
  const wins = played.filter((m) => m.winner_id === tid).length;
  const form = tid && played.length ? `${wins}\u2013${played.length - wins}` : null;
  const faceit = await faceitProfile(p, env);
  return {
    name: p.name,
    game: g,
    gameName: (G[g] || [g])[0],
    nat: p.nationality || "",
    img: p.image_url || null,
    lp: w.page,
    real: w.real || [p.first_name, p.last_name].filter(Boolean).join(" "),
    team: p.current_team?.name || w.team || "",
    role: w.role || p.role || "",
    stats: rows && rows.length ? rows : null,
    form,
    weapons: topWeapons(st),
    faceit,
    history: ms.map((m) => {
      const i = m.opponents?.findIndex((o) => o.opponent?.id === tid) ?? -1, a = tm(m, 0), b = tm(m, 1);
      return i < 0 ? { d: m.begin_at, o: `${a?.name || "TBD"} vs ${b?.name || "TBD"}`, e: ev(m), sc: `${sc(m, a)}:${sc(m, b)}`, w: null } : { d: m.begin_at, o: tm(m, 1 - i)?.name || "TBD", e: ev(m), sc: `${sc(m, tm(m, i))}:${sc(m, tm(m, 1 - i))}`, w: m.winner_id === tid };
    })
  };
}
function topWeapons(st) {
  const src = st?.weapon_stats || st?.weapons;
  if (!src) return null;
  const arr = Array.isArray(src) ? src.map((x) => ({ name: x.weapon || x.name, pct: Number(x.percent ?? x.usage ?? x.rounds) })) : Object.entries(src).map(([name, v]) => ({ name, pct: Number(typeof v === "object" ? v.percent ?? v.rounds : v) }));
  const items = arr.filter((x) => x.name && Number.isFinite(x.pct) && x.pct > 0);
  if (!items.length) return null;
  const max = Math.max(...items.map((x) => x.pct));
  return items.sort((a, b) => b.pct - a.pct).slice(0, 5).map((x) => ({ name: String(x.name), pct: Math.max(4, Math.round(x.pct / max * 100)) }));
}
async function faceitProfile(p, env) {
  const nick = p.gamer_tag || p.name || "";
  const search2 = `https://www.faceit.com/ru/players?q=${encodeURIComponent(nick)}`;
  if (!nick || !env.FACEIT_CLIENT_ID || !env.FACEIT_CLIENT_SECRET) return { nick, url: search2, ok: false };
  try {
    const tok = await cached("faceit:token", 900, async () => {
      const r2 = await fetch("https://open.faceit.com/data/v4/token", {
        method: "POST",
        headers: { "Authorization": "Basic " + btoa(`${env.FACEIT_CLIENT_ID}:${env.FACEIT_CLIENT_SECRET}`), "Content-Type": "application/x-www-form-urlencoded" },
        body: "grant_type=client_credentials"
      });
      if (!r2.ok) throw new Error("faceit token " + r2.status);
      return (await r2.json()).access_token;
    });
    const r = await fetch(`https://open.faceit.com/data/v4/players?nickname=${encodeURIComponent(nick)}`, { headers: { Authorization: `Bearer ${tok}` } });
    if (!r.ok) return { nick, url: search2, ok: false };
    const pl = await r.json();
    const cs = pl.games?.[g2faceit(p)] || null;
    return { nick: pl.nickname || nick, url: `https://www.faceit.com/ru/players/${encodeURIComponent(pl.nickname || nick)}`, ok: true, level: cs?.skill_level || null, elo: cs?.faceit_elo || null };
  } catch {
    return { nick, url: search2, ok: false };
  }
}
function g2faceit(p) {
  const s = (p.current_videogame?.slug || "").toLowerCase();
  return s === "csgo" || s === "cs2" ? "cs2" : s;
}
async function roster(g, page, team2, env) {
  const t = await ps(`${g ? "/" + g : ""}/teams?per_page=50&page=${page}&sort=name${team2 ? "&search[name]=" + encodeURIComponent(team2) : ""}`, env);
  return { more: t.length === 50, items: t.flatMap((x) => (x.players || []).map((p) => ({ name: p.name, team: x.name, role: p.role || "", img: p.image_url || null, game: vs(x.current_videogame?.slug) || g }))) };
}
async function team(name, game, env) {
  const t = await cached(`ti:${game}:${name.toLowerCase()}`, 300, async () => {
    const list = await ps(`${game ? "/" + game : ""}/teams?search[name]=${encodeURIComponent(name)}&per_page=10`, env);
    if (!Array.isArray(list)) throw new Error("PandaScore: invalid teams response");
    const found = list.find((x) => x.name.toLowerCase() === name.toLowerCase()) || list[0];
    if (!found) throw new Error("team not found");
    return found;
  });
  const sections = [["live", "running", "begin_at", 6, 30], ["up", "not_started", "begin_at", 6, 300], ["past", "finished", "-begin_at", 8, 300]];
  const results = await Promise.allSettled(sections.map(([key, status, sort, size, ttl]) => cached(`tms:${t.id}:${key}`, ttl, async () => {
    const data = await ps(`/teams/${t.id}/matches?filter[status]=${status}&sort=${sort}&per_page=${size}`, env);
    if (!Array.isArray(data)) throw new Error("PandaScore: invalid team matches response");
    return { items: data.map(mm), updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  })));
  const unavailable = sections.filter((_, i) => results[i].status === "rejected").map(([key]) => key);
  if (unavailable.length === sections.length) throw new Error("PandaScore: team matches unavailable");
  const matches = Object.fromEntries(sections.map(([key], i) => [key, results[i].status === "fulfilled" ? results[i].value.items : []]));
  const updatedAt = results.filter((r) => r.status === "fulfilled").map((r) => r.value.updatedAt).sort()[0];
  return {
    id: t.id,
    name: t.name,
    game: vs(t.current_videogame?.slug) || game,
    gameName: t.current_videogame?.name || "",
    img: t.image_url || null,
    players: (t.players || []).map((p) => ({ name: p.name, role: p.role || "", img: p.image_url || null })),
    ...matches,
    partial: unavailable.length > 0,
    unavailable,
    updatedAt
  };
}
var STOP = /* @__PURE__ */ new Set(["team", "esports", "gaming", "club", "fc"]);
var lev = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};
async function search(text2, game, env) {
  const all = text2.toLowerCase().split(/[\s,]+/).filter((t) => t.length > 1);
  const toks = [...new Set(all.some((t) => !STOP.has(t)) ? all.filter((t) => !STOP.has(t)) : all)].slice(0, 3);
  if (!toks.length) return [];
  let fails = 0;
  const pre = game ? "/" + game : "";
  const get = (p) => ps(p, env).catch(() => (fails++, [])), e = encodeURIComponent, tq = toks.length > 1 ? [...toks, text2.toLowerCase()] : toks;
  const [pl, tm2] = await Promise.all([
    Promise.all(toks.map((t) => get(`${pre}/players?search[name]=${e(t)}&per_page=30`))),
    Promise.all(tq.map((t) => get(`${pre}/teams?search[name]=${e(t)}&per_page=10`)))
  ]);
  if (fails === toks.length + tq.length) throw new Error("PandaScore \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D");
  const seen = /* @__PURE__ */ new Map();
  const add = (p, team2, vg) => {
    const gm = vs(vg?.slug) || game, k = `${gm}|${p.name}|${team2}`.toLowerCase();
    if (!seen.has(k)) seen.set(k, { name: p.name, team: team2, role: p.role || "", img: p.image_url || null, game: gm, gn: vg?.name || "" });
  };
  pl.flat().forEach((p) => add(p, p.current_team?.name || "", p.current_videogame));
  tm2.flat().forEach((t) => (t.players || []).forEach((p) => add(p, t.name, t.current_videogame)));
  const sc2 = (c) => {
    const n = c.name.toLowerCase(), t = c.team.toLowerCase();
    let s = 0, hit = 0, byN = 0, byT = 0;
    for (const k of toks) {
      const a = n === k ? 3 : n.startsWith(k) ? 2 : n.includes(k) ? 1.5 : lev(n, k) <= (k.length >= 6 ? 2 : k.length >= 4 ? 1 : 0) ? 1.2 : 0, b = t.includes(k) ? 1 : 0;
      if (a || b) hit++;
      if (a) byN++;
      else if (b) byT++;
      s += Math.max(a, b);
    }
    return { all: hit === toks.length, s: s + (byN && byT ? 2 : 0) };
  };
  return [...seen.values()].map((c) => ({ c, r: sc2(c) })).filter((x) => x.r.s > 0 && (!game || !x.c.game || x.c.game === game)).sort((a, b) => b.r.all - a.r.all || b.r.s - a.r.s || a.c.name.localeCompare(b.c.name)).slice(0, 40).map((x) => x.c);
}
async function searchTeams(text2, game, env) {
  const all = text2.toLowerCase().split(/[\s,]+/).filter((t) => t.length > 1);
  const toks = [...new Set(all.some((t) => !STOP.has(t)) ? all.filter((t) => !STOP.has(t)) : all)].slice(0, 3);
  if (!toks.length) return [];
  let fails = 0;
  const pre = game ? "/" + game : "", e = encodeURIComponent;
  const lists = await Promise.all(toks.map((t) => ps(`${pre}/teams?search[name]=${e(t)}&per_page=15`, env).catch(() => (fails++, []))));
  if (fails === toks.length) throw new Error("PandaScore \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D");
  const seen = /* @__PURE__ */ new Map();
  lists.flat().forEach((t) => {
    if (!t || !t.name) return;
    const gm = vs(t.current_videogame?.slug) || game, k = `${gm}|${t.name}`.toLowerCase();
    if (!seen.has(k)) seen.set(k, { name: t.name, game: gm, gn: t.current_videogame?.name || "", img: t.image_url || null });
  });
  const sc2 = (c) => {
    const n = c.name.toLowerCase();
    let s = 0, hit = 0;
    for (const k of toks) {
      const a = n === k ? 3 : n.startsWith(k) ? 2 : n.includes(k) ? 1.5 : lev(n, k) <= (k.length >= 6 ? 2 : k.length >= 4 ? 1 : 0) ? 1.2 : 0;
      if (a) {
        s += a;
        hit++;
      }
    }
    return { all: hit === toks.length, s };
  };
  return [...seen.values()].map((c) => ({ c, r: sc2(c) })).filter((x) => x.r.s > 0 && (!game || !x.c.game || x.c.game === game)).sort((a, b) => b.r.all - a.r.all || b.r.s - a.r.s || a.c.name.localeCompare(b.c.name)).slice(0, 40).map((x) => x.c);
}
async function popular(game, env) {
  const pre = game ? "/" + game : "";
  const lists = await Promise.allSettled([
    cached(`popup:${pre}`, 900, () => ps(`${pre}/matches/upcoming?per_page=100&sort=begin_at`, env)),
    cached(`poplive:${pre}`, 300, () => ps(`${pre}/matches/running?per_page=50`, env))
  ]);
  if (lists.every((r) => r.status === "rejected")) throw new Error("PandaScore \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D");
  const count = /* @__PURE__ */ new Map();
  for (const res of lists) {
    if (res.status !== "fulfilled" || !Array.isArray(res.value)) continue;
    for (const m of res.value) {
      const gm = vs(m.videogame?.slug) || game;
      for (const op of m.opponents || []) {
        const t = op.opponent;
        if (!t || !t.name || t.name === "TBD") continue;
        const k = `${gm}|${t.name}`.toLowerCase();
        const cur = count.get(k) || { name: t.name, game: gm, gn: m.videogame?.name || "", img: t.image_url || null, id: t.id ?? null, n: 0 };
        cur.n += 1;
        if (!cur.img && t.image_url) cur.img = t.image_url;
        count.set(k, cur);
      }
    }
  }
  const teams = [...count.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 10);
  const rosterIds = teams.filter((t) => t.id).slice(0, 5).map((t) => t.id);
  const rosters = await Promise.all(rosterIds.map((id) => cached(`popr:${id}`, 900, () => ps(`/teams/${id}`, env)).catch(() => null)));
  const seen = /* @__PURE__ */ new Set(), players = [];
  for (const r of rosters) {
    if (!r || !Array.isArray(r.players)) continue;
    for (const p of r.players) {
      if (!p || !p.name || seen.has(p.name.toLowerCase())) continue;
      seen.add(p.name.toLowerCase());
      players.push({ name: p.name, team: r.name || "", role: p.role || "", img: p.image_url || null, game: vs(r.current_videogame?.slug) || game, gn: r.current_videogame?.name || "" });
      if (players.length >= 10) break;
    }
    if (players.length >= 10) break;
  }
  return { teams: teams.map(({ n, ...t }) => t), players, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
}
var dec = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&#8217;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
async function feed([src, url, lang]) {
  const { data: x } = await upstream(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; EsportsPulse/1.0)", Accept: "application/rss+xml, application/xml, text/xml" } }, src, "text", 4500);
  if (!/<(?:rss|rdf:RDF)[\s>]/i.test(x)) throw new Error(src + ": invalid RSS");
  const clean = (value) => value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
  const tag = (s, t) => {
    const m = s.match(new RegExp("<" + t + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + t + ">", "i"));
    return m ? clean(m[1]) : "";
  };
  return [...x.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].slice(0, 40).map(([it]) => {
    const d = dec(tag(it, "description") || tag(it, "content:encoded"));
    const img = (it.match(/<(?:media:content|media:thumbnail|enclosure)[^>]*url=["']([^"']+)/i) || d.match(/<img[^>]*src=["']([^"']+)/i) || [])[1] || null;
    const categories = [...it.matchAll(/<category(?:\s[^>]*)?>([\s\S]*?)<\/category>/gi)].map(([, value]) => dec(clean(value)));
    return { src, lang, title: dec(tag(it, "title")), link: dec(tag(it, "link")), date: new Date(tag(it, "pubDate") || tag(it, "dc:date")).getTime() || 0, sum: d.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 220), img, categories };
  }).filter(isEsportsArticle).slice(0, 18);
}
async function news(env, ctx) {
  const res = await Promise.allSettled(FEEDS.map((source) => cached("feed:" + source[0], 600, () => feed(source))));
  if (res.every((r) => r.status === "rejected")) throw new Error("RSS feeds unavailable");
  const seen = /* @__PURE__ */ new Set();
  const items = res.flatMap((r) => r.value || []).sort((a, b) => b.date - a.date).filter((item) => {
    if (seen.has(item.link)) return false;
    seen.add(item.link);
    return true;
  }).slice(0, 80).map((item) => ({ ...item }));
  await translate(items, env, ctx).catch(() => {
  });
  return { items, partial: res.some((r) => r.status === "rejected"), updatedAt: (/* @__PURE__ */ new Date()).toISOString(), status: FEEDS.map(([s], i) => ({ src: s, ok: res[i].status === "fulfilled", n: res[i].value?.length ?? 0 })) };
}
var TRM = {};
var liveMatchResult = (env, game = "") => coalesced("live:" + game, async () => {
  const items = /* @__PURE__ */ new Map(), timestamps = [];
  let partial = false;
  for (let page = 1; page <= MAX_LIVE_PAGES; page++) {
    try {
      const result = await cached(`live-page:${game}:${page}`, 30, async () => {
        const { data, headers } = await psResponse(`${game ? "/" + game : ""}/matches/running?per_page=100&page=${page}&sort=id`, env);
        if (!Array.isArray(data)) throw new Error("PandaScore: invalid live matches response");
        return { items: data.map(mm), more: hasNextPage(headers, page, 100, data.length), updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
      });
      result.items.forEach((match) => items.set(match.id, match));
      timestamps.push(result.updatedAt);
      if (!result.more) break;
      if (page === MAX_LIVE_PAGES) partial = true;
    } catch (e) {
      if (page === 1) throw e;
      partial = true;
      break;
    }
  }
  return { items: [...items.values()], partial, updatedAt: timestamps.sort()[0] };
});
var liveMatches = async (env) => (await liveMatchResult(env)).items;
async function tr(env, text2) {
  if (!text2) return "";
  try {
    return (await env.AI.run("@cf/meta/m2m100-1.2b", { text: text2, source_lang: "english", target_lang: "russian" })).translated_text || "";
  } catch (e) {
    return "";
  }
}
async function translate(items, env, ctx) {
  if (!env.AI) return;
  const map = (env.KV ? await env.KV.get("tr", "json").catch(() => null) : null) || TRM;
  items.forEach((x) => {
    const m = map[x.link];
    if (m) {
      x.tt = m.t;
      x.ts = m.s || "";
    }
  });
  const job = (async () => {
    let dirty = false;
    await Promise.all(items.filter((x) => x.lang === "en" && !map[x.link]).slice(0, 15).map(async (x) => {
      const t = await tr(env, x.title);
      if (t) {
        map[x.link] = { t, s: await tr(env, x.sum) };
        dirty = true;
      }
    }));
    if (!dirty) return;
    const ks = Object.keys(map);
    if (ks.length > 600) ks.slice(0, ks.length - 600).forEach((k) => delete map[k]);
    TRM = map;
    if (env.KV) await env.KV.put("tr", JSON.stringify(map)).catch(() => {
    });
  })().catch(() => {
  });
  if (ctx) ctx.waitUntil(job);
  else await job;
}
var COMMANDS = [["follow", "\u0421\u043B\u0435\u0434\u0438\u0442\u044C \u0437\u0430 \u043A\u043E\u043C\u0430\u043D\u0434\u043E\u0439"], ["unfollow", "\u041F\u0435\u0440\u0435\u0441\u0442\u0430\u0442\u044C \u0441\u043B\u0435\u0434\u0438\u0442\u044C"], ["list", "\u041C\u043E\u0438 \u043A\u043E\u043C\u0430\u043D\u0434\u044B"], ["live", "\u041C\u0430\u0442\u0447\u0438 \u0432 \u044D\u0444\u0438\u0440\u0435"], ["news", "\u0421\u0432\u0435\u0436\u0438\u0435 \u043D\u043E\u0432\u043E\u0441\u0442\u0438"], ["digest", "\u0423\u0442\u0440\u0435\u043D\u043D\u0438\u0439 \u0434\u0430\u0439\u0434\u0436\u0435\u0441\u0442 \u0432\u043A\u043B/\u0432\u044B\u043A\u043B"]].map(([command, description]) => ({ command, description }));
var HELP = "\u042F \u0441\u043B\u0435\u0436\u0443 \u0437\u0430 \u043A\u0438\u0431\u0435\u0440\u0441\u043F\u043E\u0440\u0442\u043E\u043C.\n/follow Team Spirit: \u0441\u043B\u0435\u0434\u0438\u0442\u044C \u0437\u0430 \u043A\u043E\u043C\u0430\u043D\u0434\u043E\u0439, \u043D\u0430\u043F\u043E\u043C\u043D\u044E \u043E \u043C\u0430\u0442\u0447\u0435 \u0437\u0430 10-15 \u043C\u0438\u043D\u0443\u0442\n/unfollow Team Spirit: \u043F\u0435\u0440\u0435\u0441\u0442\u0430\u0442\u044C \u0441\u043B\u0435\u0434\u0438\u0442\u044C\n/list: \u043C\u043E\u0438 \u043A\u043E\u043C\u0430\u043D\u0434\u044B\n/live: \u043C\u0430\u0442\u0447\u0438 \u0432 \u044D\u0444\u0438\u0440\u0435\n/news: \u0441\u0432\u0435\u0436\u0438\u0435 \u043D\u043E\u0432\u043E\u0441\u0442\u0438\n/digest: \u0443\u0442\u0440\u0435\u043D\u043D\u0438\u0439 \u0434\u0430\u0439\u0434\u0436\u0435\u0441\u0442 \u0432 11:00 \u043F\u043E \u041A\u0430\u0437\u0430\u0445\u0441\u0442\u0430\u043D\u0443 (\u0432\u043A\u043B/\u0432\u044B\u043A\u043B)";
var tgApi = async (env, method, body) => (await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null))?.json().catch(() => null);
var send = (env, chat, text2) => tgApi(env, "sendMessage", { chat_id: chat, text: text2.slice(0, 4e3), link_preview_options: { is_disabled: true } });
var headline = (x) => `\u2022 ${x.tt || x.title}
${x.link}`;
async function tg(req, env) {
  const ok = new Response("ok");
  if (!env.TG_SECRET || req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.TG_SECRET) return new Response("forbidden", { status: 403 });
  const m = (await req.json().catch(() => ({}))).message;
  if (!m?.text || !env.KV) return ok;
  const chat = String(m.chat.id), [cmd, ...rest] = m.text.trim().split(/\s+/), arg = rest.join(" ").trim(), c = cmd.split("@")[0].toLowerCase();
  const subs = await env.KV.get("subs", "json") || {}, me = subs[chat] || { teams: [], digest: false };
  const save = () => {
    subs[chat] = me;
    return env.KV.put("subs", JSON.stringify(subs));
  };
  let r;
  try {
    if (!subs[chat] && Object.keys(subs).length >= 500) r = "\u0421\u0435\u0439\u0447\u0430\u0441 \u0431\u043E\u0442 \u043F\u0435\u0440\u0435\u043F\u043E\u043B\u043D\u0435\u043D, \u043F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u043F\u043E\u0437\u0436\u0435.";
    else if (c === "/start" || c === "/help") r = HELP;
    else if (c === "/follow") {
      if (!arg) r = "\u041D\u0430\u043F\u0438\u0448\u0438\u0442\u0435 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u043A\u043E\u043C\u0430\u043D\u0434\u044B, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440: /follow Team Spirit";
      else {
        const t = await ps(`/teams?search[name]=${encodeURIComponent(arg.slice(0, 40))}&per_page=5`, env), x = t.find((y) => y.name.toLowerCase() === arg.toLowerCase()) || t[0];
        if (!x) r = "\u0422\u0430\u043A\u0443\u044E \u043A\u043E\u043C\u0430\u043D\u0434\u0443 \u043D\u0435 \u043D\u0430\u0448\u0451\u043B.";
        else if (me.teams.length >= 15 && !me.teams.includes(x.name)) r = "\u041C\u043E\u0436\u043D\u043E \u0441\u043B\u0435\u0434\u0438\u0442\u044C \u043C\u0430\u043A\u0441\u0438\u043C\u0443\u043C \u0437\u0430 15 \u043A\u043E\u043C\u0430\u043D\u0434\u0430\u043C\u0438.";
        else {
          if (!me.teams.includes(x.name)) me.teams.push(x.name);
          await save();
          r = `\u0421\u043B\u0435\u0436\u0443 \u0437\u0430 \u043A\u043E\u043C\u0430\u043D\u0434\u043E\u0439 ${x.name}. \u041D\u0430\u043F\u043E\u043C\u043D\u044E \u043E \u0435\u0451 \u043C\u0430\u0442\u0447\u0430\u0445 \u0437\u0430 10-15 \u043C\u0438\u043D\u0443\u0442 \u0434\u043E \u043D\u0430\u0447\u0430\u043B\u0430.`;
        }
      }
    } else if (c === "/unfollow") {
      const n = me.teams.length;
      me.teams = me.teams.filter((x) => x.toLowerCase() !== arg.toLowerCase());
      if (me.teams.length < n) {
        await save();
        r = "\u0411\u043E\u043B\u044C\u0448\u0435 \u043D\u0435 \u0441\u043B\u0435\u0436\u0443 \u0437\u0430 \u044D\u0442\u043E\u0439 \u043A\u043E\u043C\u0430\u043D\u0434\u043E\u0439.";
      } else r = "\u0422\u0430\u043A\u043E\u0439 \u043A\u043E\u043C\u0430\u043D\u0434\u044B \u043D\u0435\u0442 \u0432 \u0432\u0430\u0448\u0435\u043C \u0441\u043F\u0438\u0441\u043A\u0435. \u041F\u043E\u0441\u043C\u043E\u0442\u0440\u0438\u0442\u0435 /list.";
    } else if (c === "/list") r = (me.teams.length ? "\u0412\u0430\u0448\u0438 \u043A\u043E\u043C\u0430\u043D\u0434\u044B: " + me.teams.join(", ") : "\u0412\u044B \u043F\u043E\u043A\u0430 \u043D\u0438 \u0437\u0430 \u043A\u0435\u043C \u043D\u0435 \u0441\u043B\u0435\u0434\u0438\u0442\u0435. \u041F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 /follow Team Spirit.") + "\n\u0423\u0442\u0440\u0435\u043D\u043D\u0438\u0439 \u0434\u0430\u0439\u0434\u0436\u0435\u0441\u0442: " + (me.digest ? "\u0432\u043A\u043B\u044E\u0447\u0451\u043D" : "\u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D");
    else if (c === "/digest") {
      me.digest = !me.digest;
      await save();
      r = me.digest ? "\u0423\u0442\u0440\u0435\u043D\u043D\u0438\u0439 \u0434\u0430\u0439\u0434\u0436\u0435\u0441\u0442 \u0432\u043A\u043B\u044E\u0447\u0451\u043D: \u043A\u0430\u0436\u0434\u044B\u0439 \u0434\u0435\u043D\u044C \u0432 11:00 \u043F\u043E \u041A\u0430\u0437\u0430\u0445\u0441\u0442\u0430\u043D\u0443." : "\u0423\u0442\u0440\u0435\u043D\u043D\u0438\u0439 \u0434\u0430\u0439\u0434\u0436\u0435\u0441\u0442 \u0432\u044B\u043A\u043B\u044E\u0447\u0435\u043D.";
    } else if (c === "/live") {
      const l = (await liveMatches(env)).slice(0, 10);
      r = l.length ? "\u0421\u0435\u0439\u0447\u0430\u0441 \u0432 \u044D\u0444\u0438\u0440\u0435:\n" + l.map((x) => `${x.game}: ${x.a} ${x.x}:${x.y} ${x.b}${x.stream ? "\n" + x.stream : ""}`).join("\n\n") : "\u0421\u0435\u0439\u0447\u0430\u0441 \u043D\u0435\u0442 \u043C\u0430\u0442\u0447\u0435\u0439 \u0432 \u044D\u0444\u0438\u0440\u0435.";
    } else if (c === "/news") r = "\u0421\u0432\u0435\u0436\u0438\u0435 \u043D\u043E\u0432\u043E\u0441\u0442\u0438:\n\n" + (await cached("news", 600, () => news(env))).items.slice(0, 5).map(headline).join("\n\n");
    else r = "\u041D\u0435 \u043F\u043E\u043D\u044F\u043B \u043A\u043E\u043C\u0430\u043D\u0434\u0443.\n\n" + HELP;
  } catch (e) {
    r = "\u041D\u0435 \u043F\u043E\u043B\u0443\u0447\u0438\u043B\u043E\u0441\u044C, \u043F\u043E\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u043F\u043E\u0437\u0436\u0435 (" + (e.message || e) + ").";
  }
  await send(env, chat, r);
  return ok;
}
async function cron(c, env) {
  if (!env.KV || !env.TG_TOKEN) return;
  const subs = await env.KV.get("subs", "json") || {}, ids = Object.keys(subs);
  if (!ids.length) return;
  if (c === "0 6 * * *") {
    const d = ids.filter((i) => subs[i].digest);
    if (!d.length) return;
    const text2 = "\u041D\u043E\u0432\u043E\u0441\u0442\u0438 \u043A\u0438\u0431\u0435\u0440\u0441\u043F\u043E\u0440\u0442\u0430:\n\n" + (await cached("news", 600, () => news(env))).items.slice(0, 5).map(headline).join("\n\n");
    for (const i of d.slice(0, 40)) await send(env, i, text2);
    return;
  }
  const now = Date.now(), up = (await cached("upc", 240, () => ps("/matches/upcoming?per_page=50&sort=begin_at", env))).map(mm);
  let sent = 0;
  for (const m of up.filter((x) => {
    const t = new Date(x.t).getTime();
    return t > now + 10 * 6e4 && t <= now + 15 * 6e4;
  })) {
    for (const i of ids) {
      const f2 = subs[i].teams.map((x) => x.toLowerCase());
      if ((f2.includes(m.a.toLowerCase()) || f2.includes(m.b.toLowerCase())) && sent++ < 40)
        await send(env, i, `${m.game}: ${m.a} vs ${m.b}
\u041D\u0430\u0447\u0430\u043B\u043E \u043F\u0440\u0438\u043C\u0435\u0440\u043D\u043E \u0447\u0435\u0440\u0435\u0437 ${Math.round((new Date(m.t) - now) / 6e4)} \u043C\u0438\u043D.
${m.event}${m.stream ? "\n" + m.stream : ""}`);
    }
  }
}
var worker_default = {
  scheduled(event, env, ctx) {
    ctx.waitUntil(cron(event.cron, env));
  },
  async fetch(req, env, ctx) {
    if (new URL(req.url).pathname === "/account-storage") return accountStorage(req, env);
    const u = new URL(req.url), q = (k) => (u.searchParams.get(k) || "").trim();
    const allow = (env.ALLOWED_ORIGIN || "*").split(",").map((x) => x.trim().replace(/\/$/, "")).filter(Boolean), org = req.headers.get("Origin");
    const h = { "Access-Control-Allow-Origin": allow.includes("*") ? "*" : allow.includes(org) ? org : allow[0], Vary: "Origin", "Content-Type": "application/json; charset=utf-8", "Access-Control-Expose-Headers": "X-Data-Partial, X-Data-Updated-At" };
    const out = (d, s = 200) => new Response(JSON.stringify(d === void 0 ? null : d), { status: s, headers: h });
    if (req.method === "OPTIONS") return new Response(null, { headers: h });
    try {
      const g = G[q("game")] ? q("game") : "";
      switch (u.pathname) {
        case "/live": {
          const game = selectedGames(q("game"))[0] || "", result = await liveMatchResult(env, game);
          h["X-Data-Partial"] = String(result.partial);
          h["X-Data-Updated-At"] = result.updatedAt;
          return out(q("meta") === "1" ? result : result.items);
        }
        case "/schedule": {
          const params = scheduleParams(q);
          return out(await cached("sch:" + JSON.stringify(params), 300, () => schedule(params, env)));
        }
        case "/match": {
          const id = +q("id");
          if (!Number.isInteger(id) || id <= 0) return out({ error: "id is required" }, 400);
          return out(await coalesced(`md:${g}:${id}`, () => matchDetail(id, g, env)));
        }
        case "/players": {
          const pg = Math.max(1, +q("page") || 1), gg = q("game") === "all" ? "" : g || "csgo", tq = q("team").slice(0, 40);
          return out(await cached(`r:${gg}:${pg}:${tq.toLowerCase()}`, 600, () => roster(gg, pg, tq, env)));
        }
        case "/player": {
          const n = q("name").slice(0, 40);
          if (!n) return out({ error: "name is required" }, 400);
          return out(await cached(`p:${g}:${n.toLowerCase()}:${q("team")}`, 900, () => player(n, g, q("team").slice(0, 40), env)));
        }
        case "/wiki":
          return out({ raw: (await wiki(q("name").slice(0, 40), g || "csgo", env)).raw.slice(0, 2500) });
        // отладка ролей
        case "/team": {
          const n = q("name").slice(0, 40), game = selectedGames(q("game"))[0] || "";
          if (!n) return out({ error: "name is required" }, 400);
          return out(await coalesced(`t:${game}:${n.toLowerCase()}`, () => team(n, game, env)));
        }
        case "/tournaments": {
          const games2 = selectedGames(q("game"), true).sort();
          const result = await coalesced("tr:" + games2.join(","), () => tournaments(games2, env));
          return out(q("meta") === "1" ? result : result.items);
        }
        case "/tournament": {
          const id = +q("id");
          if (!id) return out({ error: "id is required" }, 400);
          return out(await cached("tm:" + id, 300, async () => (await ps(`/tournaments/${id}/matches?sort=begin_at&per_page=40`, env)).map(mm)));
        }
        case "/telegram":
          return req.method === "POST" ? tg(req, env) : out({ error: "POST only" }, 405);
        case "/tg-setup": {
          if (!env.TG_SECRET || !env.TG_TOKEN || q("key") !== env.TG_SECRET) return out({ error: "forbidden" }, 403);
          const hook = await tgApi(env, "setWebhook", { url: u.origin + "/telegram", secret_token: env.TG_SECRET, allowed_updates: ["message"] });
          const cmds = await tgApi(env, "setMyCommands", { commands: COMMANDS });
          return out({ webhook: hook, commands: cmds });
        }
        case "/search": {
          const t = q("q").slice(0, 60), sg = /^[a-z0-9-]{2,20}$/.test(q("game")) && q("game") !== "all" ? q("game") : "", tm2 = q("type") === "team";
          if (t.length < 2) return out({ items: [] });
          return out({ items: await cached(`s:${tm2 ? "team" : "player"}:${sg}:${t.toLowerCase()}`, 600, () => tm2 ? searchTeams(t, sg, env) : search(t, sg, env)) });
        }
        case "/popular": {
          const g2 = /^[a-z0-9-]{2,20}$/.test(q("game")) && q("game") !== "all" ? q("game") : "";
          return out(await cached(`pop:${g2}`, 900, () => popular(g2, env)));
        }
        case "/news":
          return out(await cached("news", 600, () => news(env, ctx)));
        default:
          return out({ error: "not found" }, 404);
      }
    } catch (e) {
      return out({ error: String(e.message || e) }, e.status === 400 ? 400 : 502);
    }
  }
};
var LEGACY_ORIGIN = "https://esports-pulse-api.sdtwg.workers.dev";
var PUBLIC_ROUTES = /* @__PURE__ */ new Set(["live", "schedule", "news", "players", "player", "team", "tournaments", "tournament", "match", "search", "popular"]);
async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return chunks.length ? Buffer.concat(chunks) : void 0;
}
function plainHeaders(req) {
  const out = {};
  for (const [key, value] of Object.entries(req.headers || {})) {
    if (value == null || Array.isArray(value)) continue;
    out[key] = String(value);
  }
  return out;
}
function writeResponse(res, response) {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower === "content-encoding" || lower === "content-length" || lower === "transfer-encoding") return;
    res.setHeader(key, value);
  });
  return response.arrayBuffer().then((buf) => res.end(Buffer.from(buf)));
}
async function proxyToLegacy(req, res, route) {
  const url = new URL(req.url, "https://legacy.invalid");
  const method = req.method === "GET" || req.method === "HEAD" ? "GET" : req.method || "GET";
  const body = method === "GET" ? void 0 : await readBody(req);
  const request = new Request(LEGACY_ORIGIN + "/" + route + url.search, {
    method,
    headers: plainHeaders(req),
    body,
    signal: AbortSignal.timeout(15e3),
    redirect: "error"
  });
  const result = await fetch(request);
  await writeResponse(res, result);
}
async function handler(req, res) {
  try {
    const url = new URL(req.url, "http://vercel.internal");
    const route = decodeURIComponent(url.pathname.replace(/^\/api\/?/, ""));
    const top = route.split("/")[0];
    if (top === "account") {
      const accountHandler = (await Promise.resolve().then(() => (init_account(), account_exports))).default;
      await accountHandler(req, res);
      return;
    }
    if (!process.env.PANDASCORE_TOKEN) {
      if (!PUBLIC_ROUTES.has(top)) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: "Not found" }));
        return;
      }
      await proxyToLegacy(req, res, route);
      return;
    }
    const method = req.method || "GET";
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers || {})) {
      if (value == null) continue;
      if (Array.isArray(value)) {
        for (const item of value) headers.append(key, item);
      } else headers.set(key, String(value));
    }
    const body = method === "GET" || method === "HEAD" ? void 0 : await readBody(req);
    const request = new Request(new URL("/" + route + url.search, "https://worker.internal"), { method, headers, body });
    const response = await worker_default.fetch(request, process.env, { waitUntil() {
    } });
    await writeResponse(res, response);
  } catch (err) {
    if (!res.headersSent) res.statusCode = 502;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Upstream unavailable" }));
  }
}
export {
  handler as default
};
