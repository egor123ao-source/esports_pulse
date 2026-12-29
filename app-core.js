// Pure helpers shared by the interface and the regression tests.
export const GAMES = [['all', 'Все игры'], ['csgo', 'CS2'], ['dota2', 'Dota 2'], ['valorant', 'Valorant'], ['lol', 'LoL'], ['r6siege', 'R6 Siege'], ['ow', 'Overwatch'], ['rl', 'Rocket League'], ['codmw', 'Call of Duty']];
export const COLORS = { csgo: '#c17a14', dota2: '#c74747', valorant: '#ce485c', lol: '#397bc5', r6siege: '#7e8ba2', ow: '#ca7428', rl: '#1586ad', codmw: '#668b28' };
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/*
SVG icon paths adapted from https://lucide.dev (ISC; Feather-derived icons MIT).
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
// One size and stroke for all interface actions.
export function icon(name, filled = false) {
  const paths = {
    settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="var(--bg)"/><circle cx="15" cy="17" r="3" fill="var(--bg)"/>',
    share: '<path d="M12 16V3m-4 4 4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9Z"/>',
    bookmark: '<path d="M19 21 12 17 5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    external: '<path d="M15 3h6v6m0-6L10 14m-1-9H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    play: '<path d="m8 5 11 7-11 7Z"/>',
    pause: '<path d="M9 5v14M15 5v14"/>',
  };
  const path = Object.hasOwn(paths, name) ? paths[name] : paths.right;
  return `<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}
export function safeURL(value) {
  try { const u = new URL(value); return u.protocol === 'https:' && !u.username && !u.password ? u.href : ''; } catch { return ''; }
}
/*
* Stream embed helpers. Twitch only accepts a bare location.hostname (no scheme,
* no port) as its parent parameter, so tests can pass the hostname explicitly.
* Anything that cannot be embedded safely returns an empty string and the UI
* falls back to a plain external link instead of drawing a broken iframe.
*/
const parseStreamURL = raw => {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const u = new URL(raw.replaceAll('&amp;', '&'));
    return u.protocol === 'https:' && !u.username && !u.password ? u : null;
  } catch { return null; }
};
export function streamPlatform(value) {
  const u = parseStreamURL(value);
  if (!u) return '';
  const host = u.hostname.replace(/^(www|m)\./, '');
  if (host === 'twitch.tv' || host.endsWith('.twitch.tv')) return 'twitch';
  if (host.endsWith('youtube.com') || host.endsWith('youtu.be') || host.endsWith('youtube-nocookie.com')) return 'youtube';
  if (host === 'kick.com' || host.endsWith('.kick.com')) return 'kick';
  return '';
}
const cleanParentHost = value => String(value || '').replace(/^https?:\/\//i, '').split('/')[0].split('?')[0].split('#')[0].split(':')[0].trim().toLowerCase();
const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,20}$/;
const KICK_CHANNEL = /^[A-Za-z0-9_-]{2,30}$/;
const TWITCH_RESERVED = new Set(['videos', 'clips', 'collect', 'embed', 'directory', 'p', 'settings', 'downloads', 'popout', 'messages', 'friends', 'search', 'jobs', 'guild', 'provisions', 'leaderboard', 'drops', 'inventory', 'subscriptions', 'wallet', 'friends', 'manage', 'studio', 'dashboard']);
export function streamEmbedURL(raw, hostname = '') {
  const platform = streamPlatform(raw);
  if (!platform) return '';
  const u = parseStreamURL(raw);
  const parent = cleanParentHost(hostname);
  if (!u || !parent) return '';
  const segments = u.pathname.split('/').filter(Boolean);
  if (platform === 'twitch') {
    if (segments[0] === 'videos' && segments[1] && /^[A-Za-z0-9_-]{2,20}$/.test(segments[1])) return `https://player.twitch.tv/?video=${encodeURIComponent(segments[1])}&parent=${encodeURIComponent(parent)}&muted=true&autoplay=true`;
    if (!segments[0] || TWITCH_RESERVED.has(segments[0].toLowerCase())) return '';
    return `https://player.twitch.tv/?channel=${encodeURIComponent(segments[0])}&parent=${encodeURIComponent(parent)}&muted=true&autoplay=true`;
  }
  if (platform === 'youtube') {
    const isShort = u.hostname.replace(/^www\./, '') === 'youtu.be';
    let id = u.searchParams.get('v') || (isShort ? segments[0] : '');
    if (!id && (segments[0] === 'live' || segments[0] === 'embed')) id = segments[1] || '';
    if (!YOUTUBE_ID.test(id || '')) return '';
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
  }
  if (segments[0] === 'clips') return '';
  const channel = segments[0] || '';
  if (!KICK_CHANNEL.test(channel)) return '';
  return `https://player.kick.com/${encodeURIComponent(channel)}`;
}
export const gameName = game => GAMES.find(([slug]) => slug === game)?.[1] || game || 'Все игры';
export function matchKind(match, fallback = 'up') {
  const statuses = { running: 'live', finished: 'past', not_started: 'up', canceled: 'canceled', postponed: 'postponed' };
  return statuses[match.status] || (match.win ? 'past' : fallback);
}
// Соседние матчи того же турнира для страницы матча: сначала ближайшие будущие,
// при preferRecent — сначала недавние. Текущий матч, чужие лиги и битые даты отсеиваются.
export function tournamentPeers(items, leagueId, matchId, preferRecent = false, now = Date.now()) {
  const same = (items || []).filter(x => String(x.league ?? '') === String(leagueId) && String(x.id) !== String(matchId));
  const valid = same.filter(x => Number.isFinite(Date.parse(x.t)));
  const upcoming = valid.filter(x => Date.parse(x.t) >= now).sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const recent = valid.filter(x => Date.parse(x.t) < now).sort((a, b) => Date.parse(b.t) - Date.parse(a.t));
  return (preferRecent ? [...recent, ...upcoming] : [...upcoming, ...recent]).slice(0, 4);
}
// Форма команд и личные встречи: по общему массиву матчей считаем последние N игр
// каждой стороны (W/L + соперник + счёт) и историю очных матчей A против B.
// Итог — данные для блока на странице матча; текущий матч (matchId) в выборки не попадает.
export function teamFormH2H(items, teamA, teamB, { matchId = null, formLimit = 5, h2hLimit = 5, now = Date.now() } = {}) {
  const key = value => String(value ?? '').trim().toLowerCase();
  const played = (items || []).filter(m => m && m.win && Number.isFinite(Date.parse(m.t)) && Date.parse(m.t) <= now
    && String(m.id) !== String(matchId));
  const formFor = team => {
    const name = key(team);
    if (!name) return { name: String(team ?? ''), results: [], wins: 0, losses: 0 };
    const results = played
      .filter(m => key(m.a) === name || key(m.b) === name)
      .sort((x, y) => Date.parse(y.t) - Date.parse(x.t))
      .slice(0, Math.max(0, formLimit))
      .map(m => {
        const own = key(m.a) === name;
        const scoreFor = own ? m.x : m.y;
        const scoreAgainst = own ? m.y : m.x;
        return {
          id: m.id, won: key(m.win) === name,
          opponent: own ? m.b : m.a,
          scoreFor: Number.isFinite(Number(scoreFor)) ? Number(scoreFor) : null,
          scoreAgainst: Number.isFinite(Number(scoreAgainst)) ? Number(scoreAgainst) : null,
          event: m.event || '', t: m.t, slug: m.slug || ''
        };
      });
    return { name: String(team ?? ''), results, wins: results.filter(r => r.won).length, losses: results.length - results.filter(r => r.won).length };
  };
  const nameA = key(teamA), nameB = key(teamB);
  const games = (nameA && nameB) ? played
    .filter(m => (key(m.a) === nameA && key(m.b) === nameB) || (key(m.a) === nameB && key(m.b) === nameA))
    .sort((x, y) => Date.parse(y.t) - Date.parse(x.t))
    .slice(0, Math.max(0, h2hLimit)) : [];
  const h2h = { played: games.length, winsA: 0, winsB: 0, draws: 0, games: games.map(m => ({
    id: m.id, t: m.t, event: m.event || '', slug: m.slug || '', a: m.a, b: m.b, win: m.win,
    x: m.x, y: m.y, bo: m.bo ?? null
  })) };
  games.forEach(m => {
    const winner = key(m.win);
    if (winner && winner === nameA) h2h.winsA += 1;
    else if (winner && winner === nameB) h2h.winsB += 1;
    else h2h.draws += 1;
  });
  return { a: formFor(teamA), b: formFor(teamB), h2h };
}
// Топ-10 команд дисциплины: учитываются только завершённые матчи (win задан)
// за окно windowDays дней от now (0 — без ограничения по времени).
// Рейтинг: винрейт, затем число побед, затем сыгранность, затем алфавит.
export function topTeams(items, { game = 'all', limit = 10, minGames = 1, windowDays = 30, now = Date.now() } = {}) {
  const list = Array.isArray(items) ? items
    : Object.values(items || {}).flatMap(value => (Array.isArray(value) ? value : (Array.isArray(value?.items) ? value.items : [])));
  const window = Number(windowDays);
  const from = window > 0 ? now - window * 86400000 : -Infinity;
  const norm = value => String(value ?? '').trim().toLowerCase();
  const teams = new Map();
  for (const match of list) {
    if (!match || matchKind(match, 'up') !== 'past') continue;
    if (game !== 'all' && match.slug !== game) continue;
    const time = Date.parse(match.t);
    if (!Number.isFinite(time) || time < from) continue;
    const winner = norm(match.win);
    if (!winner) continue;
    for (const side of ['a', 'b']) {
      const raw = String(match[side] ?? '').trim();
      if (!raw || raw === 'TBD') continue;
      const key = norm(raw);
      const entry = teams.get(key) || { name: raw, variants: new Map([[raw, 1]]), slug: match.slug || '', played: 0, wins: 0, losses: 0 };
      entry.variants.set(raw, (entry.variants.get(raw) || 0) + 1);
      entry.played += 1;
      if (winner === key) entry.wins += 1; else entry.losses += 1;
      if (!entry.slug && match.slug) entry.slug = match.slug;
      teams.set(key, entry);
    }
  }
  return [...teams.values()]
    .map(({ variants, played, wins, losses, slug, name }) => {
      const display = [...variants].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0][0];
      return { name: display, slug, played, wins, losses, winRate: played ? wins / played : 0, count: played };
    })
    .filter(team => team.played >= Math.max(0, Number(minGames) || 0))
    .sort((x, y) => y.winRate - x.winRate || y.wins - x.wins || y.played - x.played || x.name.localeCompare(y.name))
    .slice(0, Math.max(0, Number(limit) || 10));
}
export function dateRange(period, tab = 'up', now = new Date()) {
  if (period === 'all') return {};
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start);
  if (period === 'tomorrow') start.setDate(start.getDate() + 1);
  if (period === 'yesterday') start.setDate(start.getDate() - 1);
  if (period === 'week' && tab === 'past') start.setDate(start.getDate() - 6);
  end.setTime(start.getTime());
  end.setDate(end.getDate() + (period === 'week' ? 7 : 1));
  return { from: start.toISOString(), to: new Date(end.getTime() - 1).toISOString() };
}
export function filterMatches(matches, { game = 'all', query = '', from, to, onlyStream = false } = {}) {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return matches.filter(m => {
    if (game !== 'all' && m.slug !== game) return false;
    if (onlyStream && !safeURL(m.stream)) return false;
    const text = `${m.a} ${m.b} ${m.event} ${m.game}`.toLocaleLowerCase();
    if (!terms.every(term => text.includes(term))) return false;
    if (from || to) {
      const time = new Date(m.t).getTime();
      if (!Number.isFinite(time) || (from && time < Date.parse(from)) || (to && time > Date.parse(to))) return false;
    }
    return true;
  });
}
export function uniqueMatches(matches) {
  return [...new Map(matches.map(m => [String(m.id), m])).values()];
}
export function normalizeTeams(value) {
  if (!Array.isArray(value)) return [];
  const entries = value.map(t => typeof t === 'string' ? { name: t, game: '' } : t)
    .filter(t => t && typeof t.name === 'string' && t.name.trim())
    .map(t => ({ name: t.name.trim(), game: typeof t.game === 'string' ? t.game : '' }));
  return [...new Map(entries.map(t => [`${t.game}|${t.name.toLowerCase()}`, t])).values()];
}
export function isFollowed(teams, name, game) {
  return teams.some(t => t.name.toLowerCase() === name.toLowerCase() && (!t.game || t.game === game));
}
export function toggleTeam(teams, name, game) {
  if (isFollowed(teams, name, game)) return teams.filter(t => !(t.name.toLowerCase() === name.toLowerCase() && (!t.game || t.game === game)));
  return [...teams, { name, game }];
}
const newsPatterns = {
  csgo: /\b(?:cs\s*2|cs:go|counter[ -]?strike|hltv)\b/i,
  dota2: /\bdota\b|дот[аыуе]/i,
  valorant: /\bvalorant\b|валорант/i,
  lol: /\bleague of legends\b|\blol\b|лига легенд/i,
  r6siege: /\brainbow six\b|\br6(?:siege)?\b/i,
  ow: /\boverwatch\b|оверво[тч]/i,
  rl: /\b(?:rocket league|rlcs)\b/i,
  codmw: /\bcall of duty\b|\bwarzone\b|\bCDL\b/i,
};
export function newsMatchesGame(item, game) {
  if (game === 'all') return true;
  if (item.game === game || item.games?.includes(game)) return true;
  const categories = Array.isArray(item.categories) ? item.categories : [];
  return newsPatterns[game]?.test([item.src, item.title, item.sum, item.tt, item.ts, ...categories].filter(Boolean).join(' ')) || false;
}
// Дисциплина для бейджа новости: сначала явные поля, затем ключевые слова ленты.
export function newsGameOf(item) {
  if (!item || typeof item !== 'object') return '';
  const explicit = typeof item.game === 'string' && item.game ? item.game
    : Array.isArray(item.games) ? item.games.find(Boolean) : '';
  if (explicit) return explicit;
  const categories = Array.isArray(item.categories) ? item.categories : [];
  const text = [item.src, item.title, item.sum, item.tt, item.ts, ...categories].filter(Boolean).join(' ');
  return Object.keys(newsPatterns).find(key => newsPatterns[key].test(text)) || '';
}
// Ключевые слова трансферной ленты: подписания, замены, ростеры (EN/RU).
const transferKeywords = /\b(?:join|joins|joined|sign|signs|signed|bench|benches|benched|depart|departs|departed|roster|transfer|transfers|traded|trade|stand-?in|substitute|squad|swap|swaps)\b|переш[ёе]|покинул[аи]?|подписал[аи]?|состав|замен|расстался|вернул/i;
export function transferNewsFilter(items, { game = 'all', limit = 5, sinceDays = 30, now = Date.now() } = {}) {
  const window = Number(sinceDays);
  const from = window > 0 ? now - window * 86400000 : -Infinity;
  return (Array.isArray(items) ? items : []).filter(item => {
    if (!item || !newsMatchesGame(item, game)) return false;
    const categories = Array.isArray(item.categories) ? item.categories : [];
    const text = [item.title, item.tt, item.sum, item.ts, ...categories].filter(Boolean).join(' ');
    if (!transferKeywords.test(text)) return false;
    const time = Date.parse(item.date);
    return Number.isFinite(time) && time >= from;
  }).sort((x, y) => Date.parse(y.date) - Date.parse(x.date)).slice(0, Math.max(0, Number(limit) || 5));
}
// «Скоро» — ближайшие матчи (upcoming), сгруппированные по датам для календаря.
export function upcomingByDay(matches, { game = 'all', limit = 30 } = {}) {
  const list = filterMatches(Array.isArray(matches) ? matches : [], { game, onlyStream: false })
    .filter(m => matchKind(m, 'up') === 'up' && m.t)
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const byDay = new Map();
  for (const match of list) {
    const day = String(match.t).slice(0, 10);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(match);
  }
  return [...byDay.entries()].slice(0, Math.max(0, Number(limit) || 30)).map(([day, items]) => ({ day, items }));
}

export function createRequestGate() {
  const active = new Map();
  return {
    begin(key) {
      active.get(key)?.abort();
      const controller = new AbortController();
      active.set(key, controller);
      return { signal: controller.signal, current: () => active.get(key) === controller && !controller.signal.aborted };
    },
    cancel(key) { active.get(key)?.abort(); active.delete(key); },
  };
}
const calendarEscape = value => String(value ?? '').replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[,;]/g, '\\$&');
const calendarTime = value => new Date(value).toISOString().replace(/[-:]|\.\d+/g, '');
export function calendarEvent(match, now = new Date()) {
  if (!match.t || !Number.isFinite(Date.parse(match.t))) throw new Error('Match start is unknown');
  const end = Date.parse(match.t) + 3600000 * (match.bo > 1 ? 3 : 1.5);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EsportsPulse//RU', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${calendarEscape(match.id)}@esportspulse`, `DTSTAMP:${calendarTime(now)}`, `DTSTART:${calendarTime(match.t)}`, `DTEND:${calendarTime(end)}`,
    `SUMMARY:${calendarEscape(`${match.a} vs ${match.b} (${match.game})`)}`, `DESCRIPTION:${calendarEscape(match.event)}`, 'END:VEVENT', 'END:VCALENDAR'];
  // Fold by UTF-8 octets without splitting a Unicode code point (RFC 5545).
  return lines.map(line => {
    const parts = []; let part = '', size = 0;
    for (const char of line) {
      const bytes = new TextEncoder().encode(char).length;
      if (size + bytes > 75) { parts.push(part); part = ' '; size = 1; }
      part += char; size += bytes;
    }
    return [...parts, part].join('\r\n');
  }).join('\r\n') + '\r\n';
}

// Основные дисциплины в UI-списках. R6, Overwatch и COD не ломаются:
// их slug остаётся в GAMES и в worker'е, просто чипы не мешаются.
export const MAIN_GAMES = GAMES.filter(([slug]) => slug === 'all' || ['csgo', 'dota2', 'valorant', 'lol', 'rl'].includes(slug));

/* ============ DATA SOURCES REGISTRY (minimum 5 per game) ============ */
export const DATA_SOURCES = {
  csgo: [
    { id: 'hltv', name: 'HLTV.org', url: 'https://www.hltv.org/', desc: 'Мировой лидер по статистике CS2: матчи, новости, rankings команд и игроков', api: false },
    { id: 'liquipedia-cs', name: 'Liquipedia Counter-Strike', url: 'https://liquipedia.net/counterstrike/Main_Page', desc: 'Вики-энциклопедия по CS2: турниры, команды, игроки', api: true },
    { id: 'faceit', name: 'FACEIT', url: 'https://www.faceit.com/en/cs2', desc: 'Платформа для рейтинговых матчей CS2 с системой ELO', api: false },
    { id: 'steam-api', name: 'Steam Web API', url: 'https://developer.valvesoftware.com/wiki/Steam_Web_API', desc: 'Официальный API Valve для статистики и достижений', api: true },
    { id: 'csstats', name: 'CSStats', url: 'https://csstats.gg/', desc: 'Агрегатор статистики игроков CS2', api: false },
    { id: 'leetify', name: 'Leetify', url: 'https://leetify.com/', desc: 'AI-аналитика матчей CS2, обзор скилла и проблем', api: false },
    { id: 'pandascore-cs', name: 'PandaScore CS2', url: 'https://api.pandascore.co/csgo', desc: 'API по матчам, командам, игрокам и лигам CS2', api: true },
    { id: 'bo3-gg', name: 'Bo3.gg', url: 'https://bo3.gg/', desc: 'Прогнозы и аналитика матчей CS2', api: false },
  ],
  dota2: [
    { id: 'opendota', name: 'OpenDota', url: 'https://www.opendota.com/', desc: 'Открытый REST API: MMR, ранги, статистика игроков и матчей — фундамент калькулятора рейтинга Dota 2', api: true },
    { id: 'stratz', name: 'Stratz API', url: 'https://www.stratz.com/', desc: 'Расширенная аналитика Dota 2: тренды, мета, профессионалы', api: true },
    { id: 'liquipedia-dota', name: 'Liquipedia Dota 2', url: 'https://liquipedia.net/dota2/Main_Page', desc: 'Вики по Dota 2: турниры, команды, патчи', api: true },
    { id: 'valve-dota-api', name: 'Valve Dota 2 WebAPI', url: 'https://developer.valvesoftware.com/wiki/Dota_2_Workshop_Tools/Web_API', desc: 'Официальный API Valve для матчей и игроков', api: true },
    { id: 'dotabuff', name: 'Dotabuff', url: 'https://www.dotabuff.com/', desc: 'Статистика матчей, рейтинг игроков и героев', api: false },
    { id: 'pandascore-dota', name: 'PandaScore Dota 2', url: 'https://api.pandascore.co/dota2', desc: 'API по матчам и командам Dota 2', api: true },
  ],
  valorant: [
    { id: 'vlr', name: 'VLR.gg', url: 'https://www.vlr.gg/', desc: 'Главный ресурс по Valorant Esports: матчи, новости, результаты', api: false },
    { id: 'liquipedia-val', name: 'Liquipedia Valorant', url: 'https://liquipedia.net/valorant/Main_Page', desc: 'Вики по Valorant: турниры, команды, карты', api: true },
    { id: 'riot-val-api', name: 'Riot Games Valorant API', url: 'https://developer.riotgames.com/', desc: 'Официальный API для аккаунтов, матчей и ранкед', api: true },
    { id: 'rib-gg', name: 'Rib.gg', url: 'https://www.rib.gg/', desc: 'Статистика игроков и команд Valorant Esports', api: false },
    { id: 'tracker-gg-val', name: 'Tracker.gg Valorant', url: 'https://tracker.gg/valorant', desc: 'Трекинг матчей и персональной статистики', api: false },
    { id: 'pandascore-val', name: 'PandaScore Valorant', url: 'https://api.pandascore.co/valorant', desc: 'API по матчам и лигам Valorant', api: true },
  ],
  lol: [
    { id: 'riot-lol-api', name: 'Riot Games LoL API', url: 'https://developer.riotgames.com/', desc: 'Официальный API: матчи, ранкед, Champions, предметы', api: true },
    { id: 'leaguepedia', name: 'Leaguepedia', url: 'https://lol.fandom.com/', desc: 'Вики-энциклопедия по LoL: команды, игроки, патчи', api: true },
    { id: 'gol-gg', name: 'Gol.gg', url: 'https://gol.gg/', desc: 'Статистика матчей LoL Esports, draft и performance', api: false },
    { id: 'oracles-elixir', name: "Oracle's Elixir", url: 'https://oracleselixir.com/', desc: 'Детальная статистика киберспортивных матчей LoL', api: true },
    { id: 'lol-esports-api', name: 'LoL Esports API', url: 'https://lolesports.com/', desc: 'Официальные данные по LoL Esports', api: false },
    { id: 'pandascore-lol', name: 'PandaScore LoL', url: 'https://api.pandascore.co/lol', desc: 'API по матчам и лигам LoL', api: true },
  ],
  rl: [
    { id: 'liquipedia-rl', name: 'Liquipedia Rocket League', url: 'https://liquipedia.net/rocketleague/Main_Page', desc: 'Вики по Rocket League Esports: турниры, RLCS, команды', api: true },
    { id: 'ballchasing', name: 'Ballchasing.com', url: 'https://ballchasing.com/', desc: 'Хранилище и анализ replays Rocket League', api: true },
    { id: 'octane-gg', name: 'Octane.gg', url: 'https://octane.gg/', desc: 'Статистика и рейтинги Rocket League Esports', api: false },
    { id: 'shift-rle', name: 'Shift RLE', url: 'https://www.shiftrle.gg/', desc: 'Новости и интел по Rocket League Esports', api: false },
    { id: 'tracker-gg-rl', name: 'Rocket League Tracker', url: 'https://rocketleague.tracker.network/', desc: 'Трекинг ранга и статистики игроков', api: false },
    { id: 'pandascore-rl', name: 'PandaScore Rocket League', url: 'https://api.pandascore.co/rl', desc: 'API по матчам Rocket League', api: true },
  ],
};

export function sourcesForGame(gameId) {
  return DATA_SOURCES[gameId] || [];
}

// Топ игроков по выбранной дисциплине — из базы игроков (rating-core) по рейтингу
export function topPlayers(players = [], { game = 'all', limit = 5 } = {}) {
  const list = Array.isArray(players) ? players.filter(Boolean) : [];
  const filtered = game && game !== 'all'
    ? list.filter((p) => p.game === game)
    : list;
  const sorted = [...filtered].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
  return sorted.slice(0, Math.max(1, Number(limit) || 5));
}

// Приводит к нормальному виду «сломанные» названия команд из APIs:
// null/пусто, '???', '^_^', '<empty>', 'TBD' и прочий мусор → «Без команды».
export function cleanTeamName(name) {
  const value = String(name ?? '').trim();
  if (!value || value.toUpperCase() === 'TBD' || /^(?:<[^>]*>|[?*.\-^~_\s]+)$/u.test(value) || !/[\p{L}\p{N}]/u.test(value)) return 'Без команды';
  return value;
}

// Запасной список «популярных команд» из уже загруженных матчей
// (live + расписание), когда /popular недоступен. Игроки не выводятся.
export function popularFromMatches(lists, { game, limit = 10 } = {}) {
  const groups = Array.isArray(lists) ? lists : Object.values(lists || {});
  const items = groups.flat().filter(m => m && (m.a || m.b) && (!game || game === 'all' || (m.slug || 'all') === game));
  const count = new Map();
  for (const m of items) {
    for (const [raw, img] of [[m.a, m.aImg], [m.b, m.bImg]]) {
      const name = cleanTeamName(raw);
      if (name === 'Без команды') continue;
      const slug = m.slug || 'all';
      const key = slug + '|' + name.toLowerCase();
      const cur = count.get(key) || { name, game: slug, gn: m.gn || gameName(slug), img: img || null, n: 0 };
      cur.n += 1; if (!cur.img && img) cur.img = img;
      count.set(key, cur);
    }
  }
  const teams = [...count.values()]
    .sort((x, y) => y.n - x.n || x.name.localeCompare(y.name, 'ru'))
    .slice(0, Math.max(1, Number(limit) || 10))
    .map(({ n, ...team }) => ({ ...team, count: n }));
  return { teams, players: [], fallback: true, updatedAt: new Date().toISOString() };
}
