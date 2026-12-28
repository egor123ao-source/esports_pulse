import { GAMES as GL, escapeHTML as esc, icon, safeURL, gameName, matchKind, dateRange, filterMatches, uniqueMatches, normalizeTeams, isFollowed, toggleTeam, newsMatchesGame, createRequestGate, calendarEvent, streamEmbedURL, streamPlatform, tournamentPeers, teamFormH2H, transferNewsFilter, topTeams, newsGameOf } from './app-core.js';
import { readFilters, filterSearch, validateBackup, mergeBackup } from './experience-core.js';
import { isEsportsArticle, tournamentStatus } from './editorial-data.js';

const API = '/api';
const $ = selector => document.querySelector(selector);
const hs = value => esc(safeURL(typeof value === 'string' ? value.replaceAll('&amp;', '&') : value));
const store = (key, value) => {
  try { if (value === undefined) return JSON.parse(localStorage.getItem(key)); localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return value === undefined ? null : false; }
};
const arrayStore = key => { const value = store(key); return Array.isArray(value) ? value : []; };
const gates = createRequestGate();
const qs = values => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(values)) if (v !== undefined && v !== '' && v !== null) p.set(k, v); return '?' + p; };
async function api(path, signal) {
  const controller = new AbortController(), abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) controller.abort();
  const timer = setTimeout(abort, 20000);
  try { const response = await fetch(API + path, { signal: controller.signal }); if (!response.ok) throw new Error('HTTP ' + response.status); return await response.json(); }
  finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}
const clockTime = value => new Date(value).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
const fmt = value => value && Number.isFinite(new Date(value).getTime()) ? new Date(value).toLocaleString('ru', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Время уточняется';
const calendarDate = value => new Date(value).toLocaleDateString('ru', { day: 'numeric', month: 'long', year: 'numeric' });
const ago = value => {
  const time = new Date(value).getTime(); if (!time || !Number.isFinite(time)) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
  return minutes < 1 ? 'только что' : minutes < 60 ? `${minutes} мин назад` : minutes < 1440 ? `${Math.floor(minutes / 60)} ч назад` : fmt(value);
};
const until = value => {
  if (!value || !Number.isFinite(Date.parse(value))) return 'время уточняется';
  const minutes = Math.ceil((Date.parse(value) - Date.now()) / 60000);
  return minutes <= 0 ? 'ожидаем начала' : minutes < 60 ? `через ${minutes} мин` : minutes < 1440 ? `через ${Math.floor(minutes / 60)} ч ${minutes % 60} мин` : fmt(value);
};
const RU = { awper: 'Снайпер (AWP)', awp: 'Снайпер (AWP)', rifler: 'Райфлер', igl: 'Капитан (IGL)', 'in-game leader': 'Капитан (IGL)', support: 'Саппорт', sup: 'Саппорт', lurker: 'Лёрк', entry: 'Энтри-фрагер', carry: 'Керри', mid: 'Мид', offlane: 'Оффлейн', top: 'Топ', jungle: 'Лесник', adc: 'Стрелок', bot: 'Стрелок', duelist: 'Дуэлянт', initiator: 'Инициатор', controller: 'Контроллер', sentinel: 'Страж', flex: 'Флекс', tank: 'Танк', dps: 'ДПС', damage: 'ДПС', coach: 'Тренер', sniper: 'Снайпер' };
const role = value => value ? String(value).split(/[,/;]|\band\b/i).map(x => x.trim()).filter(Boolean).map(x => RU[x.toLowerCase()] || x).join(', ') : 'не указана';
let toastTimer;
function toast(message) { $('#toast').textContent = message.replace(/[.!]+$/, ''); $('#toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 4500); }
function save(key, value) { if (!store(key, value)) toast('Не удалось сохранить настройки в этом браузере.'); dispatchEvent(new Event('ep:changed')); }
const stateBox = (title, text = '', action = '') => `<div class="state-box"><strong>${esc(title)}</strong>${text ? `<p>${esc(text)}</p>` : ''}${action}</div>`;
const retry = key => `<button class="mo" data-retry="${key}">Повторить</button>`;
const loading = (text = 'Загрузка…') => `<div class="load-placeholder" role="status">${esc(text)}</div>`;
const state = () => ({ loading: false, error: false, updated: null, partial: false });
function statusMarkup(s, key, extra = '') {
  const updated = s.updated ? new Date(s.updated) : null;
  const time = updated && Number.isFinite(updated.getTime()) ? (updated.toDateString() === new Date().toDateString() ? clockTime(updated) : fmt(updated)) : '';
  if (s.error) return `<span>Обновить не удалось${time ? ' · последние данные ' + time : ''}</span> ${retry(key)}`;
  if (s.loading) return `<span>Обновляем…${time ? ' · последние данные ' + time : ''}</span>`;
  return `<span>${time ? `Обновлено ${time}` : ''}${extra && time ? ' · ' : ''}${esc(extra.replace(/\.$/, ''))}</span>`;
}
function chips(selector, items, selected, onSelect) {
  const host = $(selector);
  const signature = JSON.stringify([items, selected]);
  if (host.dataset.chips === signature) return;
  const focused = document.activeElement?.parentElement === host ? document.activeElement.dataset.k : null;
  host.dataset.chips = signature;
  host.innerHTML = items.map(([key, label]) => `<button type="button" class="${key === selected ? 'on' : ''}" aria-pressed="${key === selected}" data-k="${esc(key)}">${esc(label)}</button>`).join('');
  host.querySelectorAll('button').forEach(button => {
    button.onclick = () => onSelect(button.dataset.k);
    if (focused === button.dataset.k) button.focus({ preventScroll: true });
  });
}
function replaceMarkup(element, html) {
  if (element.innerHTML === html) return;
  const focused = document.activeElement;
  const restore = focused && element.contains(focused) && Object.keys(focused.dataset || {}).length;
  const identity = restore ? { ...focused.dataset } : null;
  const matchId = restore ? focused.closest('[data-match]')?.dataset.match : null;
  element.innerHTML = html;
  if (identity) {
    const replacement = [...element.querySelectorAll('button,a,input')].find(node => Object.entries(identity).every(([key, value]) => node.dataset[key] === value) && (!matchId || node.closest('[data-match]')?.dataset.match === matchId));
    replacement?.focus({ preventScroll: true });
  }
}
const initialFilters = readFilters(location.search, document.body.dataset.game || store('game'));
const page = document.body.dataset.page;
const legacyPage = { '#favorites': 'favorites', '#news': 'news', '#tours': 'tournaments', '#players': 'players' }[location.hash];
const legacyRedirect = page === 'home' && legacyPage && !/^\/(player|team|tournament)\//.test(location.pathname);
if (legacyRedirect) {
  location.replace('/' + legacyPage + '.html' + qs({ game: initialFilters.game }));
}
let game = initialFilters.game;
let returnURL = /^\/(player|team|tournament)\//.test(location.pathname) ? '/' : location.pathname + location.search + location.hash;
let followed = normalizeTeams(store('ft')), hideScores = store('hideScores') === true, currentDetail = null;
const revealed = new Set(), revealedNews = new Set(), matches = new Map();
const D = document.documentElement;
if (['light', 'dark'].includes(store('th'))) D.dataset.theme = store('th');
function themeLabel() {
  const dark = D.dataset.theme ? D.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches;
  $('#tg').setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему'); $('#tg').setAttribute('aria-pressed', String(dark));
  $('#tg').innerHTML = icon(dark ? 'sun' : 'moon');
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => { meta.content = dark ? '#080e0b' : '#eef2ee'; });
}
$('#tg').onclick = () => { const dark = D.dataset.theme ? D.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; D.dataset.theme = dark ? 'light' : 'dark'; save('th', D.dataset.theme); themeLabel(); };
themeLabel();
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', themeLabel);
function renderGames() {
  const host = $('#global-games');
  if (!host) return;
  chips('#global-games', GL, game, selectGame);
  const selected = host.querySelector('.on');
  if (!selected || host.scrollWidth <= host.clientWidth) return;
  const bounds = host.getBoundingClientRect(), target = selected.getBoundingClientRect();
  if (target.left < bounds.left || target.right > bounds.right) {
    host.scrollLeft += target.left - bounds.left - (bounds.width - target.width) / 2;
  }
}
function setMenu(open) {
  $('#main-nav').dataset.open = String(open);
  $('#menu-toggle').setAttribute('aria-expanded', String(open));
  $('#menu-toggle').setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  $('#menu-toggle').innerHTML = icon(open ? 'close' : 'menu');
}
setMenu(false);
$('#menu-toggle').onclick = () => setMenu($('#menu-toggle').getAttribute('aria-expanded') !== 'true');
$('#dx').innerHTML = `${icon('close')}<span>Закрыть</span>`;
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('#main-nav').dataset.open === 'true') { setMenu(false); $('#menu-toggle').focus(); }
});
function selectGame(next) {
  if (game === next) return;
  game = next; save('game', game); updateGame();
}
function updateGame() {
  newsLimit = 6; matchLimit = 6; searchAll = false; syncFilters();
  clearTimeout(searchTimer); gates.cancel('search'); searchQuery = $('#q')?.value.trim() || ''; searchResult = null;
  renderGames(); linkGame(); renderNews(); renderFavorites();
  if ($('#mg')) {
    gates.cancel('schedule');
    schedulePage = 1; schedule = { up: [], past: [], more: {} }; Object.assign(scheduleState, state());
    if (tab !== 'live') loadSchedule(true);
    if (needsLive()) loadLive(true);
  if (page === 'match') loadMatchPage();
    else { gates.cancel('live'); live = []; Object.assign(liveState, state(), { partial: false }); }
  }
  if ($('#trg')) loadTournaments(true);
  if ($('#cal-root')) loadCalendar(true);
  if ($('#pg')) {
    loadPlayers(true);
    loadPopular();
    if (searchQuery.length > 1) searchPlayers(searchQuery);
  }
  if ($('#myw')) loadFavorites();
}
const offset = -new Date().getTimezoneOffset();
if ($('#timezone')) $('#timezone').textContent = `Ваше время · UTC${offset >= 0 ? '+' : '−'}${String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0')}:${String(Math.abs(offset) % 60).padStart(2, '0')}`;
function setScoresHidden(value) {
  hideScores = value; save('hideScores', value); revealed.clear(); revealedNews.clear();
  if ($('#hide-scores')) $('#hide-scores').checked = value;
  renderMatches(); renderFavorites(); renderDetail(); renderOverview(); renderNews();
}
if ($('#hide-scores')) {
  $('#hide-scores').checked = hideScores;
  $('#hide-scores').onchange = event => setScoresHidden(event.target.checked);
}
addEventListener('error', event => {
  const img = event.target; if (!img || img.tagName !== 'IMG' || img.dataset.fb) return;
  img.dataset.fb = '1';
  if (img.closest('.av, .player-avatar')) { img.replaceWith(document.createTextNode(img.dataset.initial || '?')); return; }
  if (img.classList.contains('team-logo')) { img.hidden = true; return; }
  if (img.closest('#spotlight, .reader')) { img.remove(); return; }
  const fallback = document.createElement('div'); fallback.className = 'fb'; fallback.textContent = 'Esports Pulse'; img.replaceWith(fallback);
}, true);

const cachedNews = store('newsCacheV2');
let news = Array.isArray(cachedNews?.items) ? cachedNews.items.filter(isEsportsArticle) : [];
const newsState = { ...state(), updated: cachedNews?.updated || null };
let newsSource = 'Все', newsLimit = 6, original = store('orig') === true;
const title = item => !original && item.tt ? item.tt : item.title;
const summary = item => !original && item.tt && item.ts ? item.ts : item.sum;
function newsList() {
  const source = newsSource === 'saved' ? arrayStore('bk') : news, query = $('#nq').value.trim().toLowerCase();
  return source.filter(item => newsMatchesGame(item, game) && (newsSource === 'Все' || newsSource === 'saved' || item.src === newsSource) && (!query || `${title(item)} ${item.title} ${summary(item)}`.toLowerCase().includes(query)));
}
const SPOILER_MARKERS = /(обыгра|побед|выби|вылет|разгром|уступ|чемпион)/i;
function spoilerTeamNames() {
  const names = new Set();
  const add = match => { if (match?.a) names.add(match.a); if (match?.b) names.add(match.b); };
  if (typeof live !== 'undefined') live.forEach(add);
  if (typeof schedule !== 'undefined' && schedule) {
    (schedule.up || []).forEach(add); (schedule.past || []).forEach(add);
    Object.values(schedule.more || {}).forEach(list => (list || []).forEach(add));
  }
  return names;
}
function newsSpoiler(item, teams) {
  if (typeof hideScores === 'undefined' || !hideScores || revealedNews.has(item.link)) return false;
  const stamp = Date.parse(item.date);
  if (!Number.isFinite(stamp) || stamp > Date.now() + 6e4 || Date.now() - stamp > 48 * 36e5) return false;
  const raw = `${title(item)} ${item.title}`;
  if (!SPOILER_MARKERS.test(raw)) return false;
  const lower = raw.toLowerCase();
  return [...teams].some(name => name && name !== 'TBD' && name.length > 2 && lower.includes(name.toLowerCase()));
}
function renderNews() {
  if (!$('#ng')) return;
  const saved = arrayStore('bk'), sources = [...new Set(news.map(n => n.src))];
  chips('#nf', [['Все', 'Все источники'], ...sources.map(x => [x, x]), ['saved', `Сохранённые (${saved.length})`]], newsSource, next => { newsSource = next; newsLimit = 6; renderNews(); });
  const filters = $('#nf');
  let language = filters.querySelector('[data-news-language]');
  if (!language) {
    language = document.createElement('button'); language.type = 'button'; language.className = 'mo';
    language.setAttribute('data-news-language', '');
    language.onclick = () => { original = !original; save('orig', original); renderNews(); };
    filters.append(language);
  }
  language.textContent = original ? 'Показать перевод' : 'Показать оригинал';
  language.setAttribute('aria-pressed', String(original));
  $('#news-status').innerHTML = statusMarkup(newsState, 'news', newsState.partial ? 'Часть источников недоступна' : '');
  const spoilerMode = typeof hideScores !== 'undefined' && hideScores;
  const spoilerTeams = spoilerMode ? spoilerTeamNames() : [];
  const all = newsList(), visible = all.slice(0, newsLimit);
  $('#ng').innerHTML = visible.length ? visible.map((n, i) => {
    const savedItem = saved.some(x => x.link === n.link);
    const sp = spoilerMode && newsSpoiler(n, spoilerTeams);
    const head = sp ? `<h3 class="sp-title"><span class="sp-text">${esc(title(n))}</span><button class="sp-btn" type="button" data-spoiler="${i}">Показать заголовок</button></h3>` : `<h3>${esc(title(n))}</h3>`;
    const body = `${hs(n.img) ? `<img src="${hs(n.img)}" loading="lazy" referrerpolicy="no-referrer" alt="" width="150" height="84">` : ''}<div class="nc-copy">${head}<span class="ds">${esc(n.src)} · ${esc(ago(n.date))}${!original && n.tt ? ' · перевод' : ''}</span></div>`;
    return `<article class="cd nc">${hs(n.link) ? `<a class="na" href="${hs(n.link)}" target="_blank" rel="noopener noreferrer">${body}</a>` : `<div class="na">${body}</div>`}<button class="text-link read-news" data-read-news="${i}">Кратко о новости ${icon('right')}</button><button class="fv bk" data-news="${i}" aria-pressed="${savedItem}" aria-label="${savedItem ? 'Убрать из сохранённого' : 'Сохранить новость'}">${icon('bookmark', savedItem)}</button></article>`;
  }).join('') : newsState.loading && !news.length ? loading('Загружаем новости…') : stateBox(newsState.error && !news.length && newsSource !== 'saved' ? 'Новости временно недоступны' : newsSource === 'saved' ? 'Сохранённых новостей пока нет' : 'По вашим фильтрам нет новостей', newsSource === 'saved' ? 'Нажмите на звезду у интересной публикации.' : 'Попробуйте другую игру, источник или поисковый запрос.');
  $('#ng').querySelectorAll('[data-news]').forEach(button => { button.onclick = () => { const n = visible[Number(button.dataset.news)], items = arrayStore('bk'); save('bk', items.some(x => x.link === n.link) ? items.filter(x => x.link !== n.link) : [...items, n]); renderNews(); }; });
  $('#ng').querySelectorAll('[data-spoiler]').forEach(button => { button.onclick = event => { event?.preventDefault?.(); event?.stopPropagation?.(); revealedNews.add(visible[Number(button.dataset.spoiler)].link); renderNews(); }; });
  $('#news-more').innerHTML = all.length > visible.length ? `<button class="mo" id="more-news">Ещё новости · осталось ${all.length - visible.length}</button>` : '';
  if ($('#more-news')) $('#more-news').onclick = () => { newsLimit += 6; renderNews(); };
}
async function loadNews() {
  const request = gates.begin('news'); newsState.loading = true; renderNews(); 
  try {
    const data = await api('/news', request.signal); if (!request.current()) return;
    if (!Array.isArray(data.items) || data.status?.every(source => !source.ok)) throw new Error('No feeds available');
    news = data.items.filter(isEsportsArticle);
    newsState.updated = data.updatedAt || new Date().toISOString(); newsState.error = false; newsState.partial = !!data.partial;
    store('newsCacheV2', { items: news.slice(0, 60), updated: newsState.updated });
  } catch { if (!request.current()) return; newsState.error = true; }
  newsState.loading = false; renderNews(); renderOverview(); renderTransfers();
}
if ($('#nq')) {
  $('#nq').oninput = () => { newsLimit = 6; renderNews(); };
}

// Match center: filters run on the API before pagination.
let live = [], schedule = { up: [], past: [], more: {} }, tab = initialFilters.tab, schedulePage = 1, matchLimit = 6;
const periods = { up: 'all', past: 'all', [initialFilters.tab]: initialFilters.period }, liveState = state(), scheduleState = state();
function followButton(name, slug) {
  if (!name || name === 'TBD') return '';
  const active = isFollowed(followed, name, slug);
  return `<button type="button" class="follow-team" data-follow="${esc(name)}" data-game="${esc(slug)}" aria-pressed="${active}" aria-label="${active ? 'Не следить за' : 'Следить за'} ${esc(name)}">${icon('star', active)}</button>`;
}
function matchRow(m, fallback = 'up') {
  matches.set(String(m.id), m);
  const kind = matchKind(m, fallback), playing = kind === 'live', finished = kind === 'past';
  const hidden = hideScores && !revealed.has(String(m.id)) && (playing || finished);
  const team = (name, image) => !name ? '<span class="ds">TBD</span>' : `<button class="tl${!hidden && finished && m.win === name ? ' is-winner' : ''}" data-team="${esc(name)}" data-game="${esc(m.slug)}">${hs(image) ? `<img class="team-logo" src="${hs(image)}" alt="" loading="lazy" width="22" height="22">` : ''}<span>${esc(name)}</span></button>${followButton(name, m.slug)}`;
  let channel = ''; try { const u = new URL(m.stream); if (/(^|\.)twitch\.tv$/.test(u.hostname)) channel = u.pathname.split('/').filter(Boolean)[0] || ''; } catch {}
  const watch = hs(m.stream) && playing ? `<a class="bt" href="${hs(m.stream)}" target="_blank" rel="noopener noreferrer">${icon('play')}Смотреть</a>` : '';
  const cal = !playing && !finished && kind !== 'canceled' ? `<button class="mo" data-calendar="${esc(m.id)}" aria-label="Добавить матч в календарь">${icon('calendar')}</button>` : '';
  const time = playing ? '<b class="live-flag">LIVE</b>' : `<span class="${finished ? 'fin' : ''}">${kind === 'canceled' ? 'Отменён' : kind === 'postponed' ? 'Перенесён' : esc(fmt(m.t))}</span>`;
  const score = hidden ? '<i>— : —</i>' : playing || finished ? `<b>${esc(m.x ?? '—')} : ${esc(m.y ?? '—')}</b>` : '<i>— : —</i>';
  return `<tr class="mrow${playing ? ' is-live' : ''}" data-match="${esc(m.id)}"><td class="m-time">${time}</td><td class="m-team a">${team(m.a, m.aImg)}</td><td class="m-score">${score}</td><td class="m-team rev">${team(m.b, m.bImg)}</td><td class="m-ev"><span class="ev" title="${esc(m.event || '')}">${esc(m.event || 'Турнир уточняется')}</span><span class="ds">${esc(m.game || gameName(m.slug))}${m.bo ? ' · Bo' + esc(m.bo) : ''}${channel ? ' · ' + esc(channel) : ''}</span></td><td class="m-act">${watch}${cal}<a class="m-link" href="/match.html?id=${encodeURIComponent(m.id)}&game=${encodeURIComponent(m.slug || '')}" aria-label="Открыть матч">${icon('right')}</a></td></tr>`;
}
function matchTable(items, fallback = 'up', dated = true) {
  if (!items.length) return '';
  const head = '<thead class="sr-only"><tr><th scope="col">Время</th><th scope="col">Команда 1</th><th scope="col">Счёт</th><th scope="col">Команда 2</th><th scope="col">Турнир</th><th scope="col">Действия</th></tr></thead>';
  const body = rows => rows.map(m => matchRow(m, fallback)).join('');
  if (!dated || fallback === 'live') return `<table class="mtab">${head}<tbody>${body(items)}</tbody></table>`;
  const groups = new Map();
  items.forEach(m => { const day = new Date(m.t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); if (!groups.has(day)) groups.set(day, []); groups.get(day).push(m); });
  return `<table class="mtab">${head}<tbody>${[...groups].map(([day, group]) => `<tr class="day-row"><th scope="colgroup" colspan="6">${esc(day)}</th></tr>${body(group)}`).join('')}</tbody></table>`;
}
function renderMatches() {
  if (!$('#mg')) return;
  chips('#mt', [['live', 'В эфире'], ['up', 'Ближайшие'], ['past', 'Результаты']], tab, next => {
    if (tab === next) return;
    tab = next; matchLimit = 6; syncFilters();
    if (tab !== 'live') loadSchedule(true);
    else if (!liveState.updated || Date.now() - Date.parse(liveState.updated) > 30000) loadLive();
    else renderMatches();
  });
  const periodOptions = tab === 'past' ? [['all', 'Последние'], ['today', 'Сегодня'], ['yesterday', 'Вчера'], ['week', '7 дней'], ['month', '30 дней']] : [['all', 'Все даты'], ['today', 'Сегодня'], ['tomorrow', 'Завтра'], ['week', '7 дней'], ['month', '30 дней']];
  $('#match-days').hidden = tab === 'live';
  chips('#match-days', periodOptions, periods[tab] || 'all', next => { periods[tab] = next; syncFilters(); loadSchedule(true); });
  const s = tab === 'live' ? liveState : scheduleState;
  $('#match-status').innerHTML = statusMarkup(s, tab === 'live' ? 'live' : 'schedule', s.partial ? 'Часть матчей не удалось загрузить.' : '') + (s.partial && !s.loading && !s.error ? retry(tab === 'live' ? 'live' : 'schedule') : '');
  const onlyStream = !!$('#only-stream')?.checked;
  const filtersOn = onlyStream || $('#match-search').value.trim().length > 0 || (tab !== 'live' && (periods[tab] || 'all') !== 'all');
  const items = filterMatches(tab === 'live' ? live : schedule[tab], { game, query: $('#match-search').value, onlyStream, ...(tab === 'live' ? {} : scheduleRange(periods[tab], tab)) });
  replaceMarkup($('#mg'), items.length ? matchTable(items.slice(0, matchLimit), tab) : s.loading ? loading('Загружаем матчи…') : s.error ? stateBox('Не удалось загрузить матчи', 'Попробуйте обновить данные ещё раз.') : stateBox(tab === 'live' ? 'Сейчас нет подходящих матчей в эфире' : 'Ничего не найдено', $('#match-search').value.trim() ? 'Поиск работает по загруженным матчам. Измените запрос или загрузите следующую страницу.' : filtersOn ? 'Под выбранные фильтры ничего не подошло. Сбросьте их или выберите другую дату.' : 'Выберите другую дату или игру.', tab === 'live' ? '<button class="mo" data-upcoming>Посмотреть ближайшие</button>' : filtersOn ? '<button class="mo" data-reset-filters>Сбросить фильтры</button>' : ''));
  $('#match-more').innerHTML = items.length > matchLimit ? `<button class="mo" data-expand-matches>Показать ещё · осталось ${items.length - matchLimit}</button>` : tab !== 'live' && schedule.more?.[tab] ? `<button class="mo" data-more-matches ${s.loading ? 'disabled' : ''}>${s.loading ? 'Загрузка…' : 'Загрузить следующую страницу'}</button>` : '';
  renderTopTeams();
}

function renderTopTeams() {
  const root = $('#top-teams-root'); if (!root) return;
  const pool = uniqueMatches([...live, ...schedule.up, ...schedule.past, ...Object.values(schedule.more || {}).flat()]);
  const teams = topTeams(pool, { game, limit: 10, windowDays: 90 });
  $('#tt-caption').textContent = teams.length ? `${teams.length} команд · 90 дней` : '';
  root.innerHTML = teams.length ? teams.map((t, i) => `<li><span class="tt-rank">${i + 1}</span><span class="tt-name">${esc(t.name)}</span><span class="tt-stats">${t.wins}W–${t.losses}L · ${Math.round(t.winRate * 100)}%</span>${followButton(t.name, t.slug)}</li>`).join('')
    : '<li class="tt-empty">Пока нет завершённых матчей в загруженных данных.</li>';
}

function renderTransfers() {
  const root = $('#transfers-root'); if (!root) return;
  const items = transferNewsFilter(cachedNews || [], { game, limit: 5 });
  $('#tf-caption').textContent = items.length ? `${items.length} обновлений составов` : '';
  root.innerHTML = items.length ? items.map(item => {
    const g = newsGameOf(item);
    const badge = g ? `<span class="tf-game" title="${esc(gameName(g))}">${esc(gameName(g))}</span>` : '';
    return `<li><a href="${hs(item.link)}" target="_blank" rel="noopener noreferrer"><span class="tf-date">${esc(ago(item.date))}</span>${badge}<span class="tf-title">${esc(title(item))}</span><span class="tf-src">${esc(item.src || '')}</span></a></li>`;
  }).join('') : '<li class="tf-empty">Трансферных новостей пока нет — загляните чуть позже.</li>';
}

async function loadLive(reset = false) {
  const request = gates.begin('live'); if (reset) { live = []; Object.assign(liveState, state(), { partial: false }); }
  liveState.loading = true; renderMatches(); renderOverview();
  try { const result = await api('/live' + qs({ game, meta: 1 }), request.signal); if (!request.current()) return; const items = Array.isArray(result) ? result : result.items; if (!Array.isArray(items)) throw new Error('Invalid matches'); live = items; liveState.updated = result.updatedAt || new Date().toISOString(); liveState.partial = !!result.partial; liveState.error = false; }
  catch { if (!request.current()) return; liveState.error = true; }
  liveState.loading = false; renderMatches(); renderFavorites(); renderOverview(); renderTicker();
}
// Extra schedule period '30 дней': the last 30 days (past tab) or the next 30 days (upcoming tab).
function scheduleRange(period, tab = 'up', now = new Date()) {
  if (period !== 'month') return dateRange(period, tab, now);
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (tab === 'past') from.setDate(from.getDate() - 29);
  const to = new Date(from); to.setDate(to.getDate() + 30);
  return { from: from.toISOString(), to: to.toISOString() };
}
async function loadSchedule(reset = false, append = false) {
  const request = gates.begin('schedule');
  if (reset) { schedulePage = 1; schedule = { up: [], past: [], more: {} }; Object.assign(scheduleState, state()); }
  const page = append ? schedulePage + 1 : 1, activeTab = tab === 'past' ? 'past' : 'up';
  const range = scheduleRange(periods[activeTab], activeTab);
  scheduleState.loading = true; renderMatches();
  try {
    const result = await api('/schedule' + qs({ game, page, kind: activeTab, ...range }), request.signal); if (!request.current()) return;
    if (!Array.isArray(result.up) || !Array.isArray(result.past)) throw new Error('Invalid schedule');
    schedule = { up: uniqueMatches([...(append ? schedule.up : []), ...result.up]), past: uniqueMatches([...(append ? schedule.past : []), ...result.past]), more: result.more || {} };
    schedulePage = page; if (append) matchLimit += 6; scheduleState.updated = result.updatedAt || new Date().toISOString(); scheduleState.error = false; scheduleState.partial = !!result.partial;
  } catch { if (!request.current()) return; scheduleState.error = true; }
  scheduleState.loading = false; renderMatches(); renderOverview();
}
if ($('#match-search')) {
  $('#match-search').value = initialFilters.query;
  $('#match-search').oninput = () => { renderMatches(); syncFilters(); };
}
if ($('#only-stream')) {
  $('#only-stream').onchange = () => { matchLimit = 6; renderMatches(); };
}

// ===== Календарь: матчи по дням, блоками по 24 штуки с API =====
let calState = state(), calAll = [], calDay = '', calPage = 0, calLimit = 6, calMore = false, calWarm = 0;
let calMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
const calMinMonth = new Date(new Date().getFullYear(), new Date().getMonth() - 12, 1);
const calMaxMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 6, 1);
const calMonthLabel = month => { const text = month.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }); return text.charAt(0).toUpperCase() + text.slice(1); };
const dayKey = value => { const date = new Date(value); return Number.isFinite(date.getTime()) ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : ''; };
const dayLabel = value => {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const target = new Date(value); target.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - start.getTime()) / 86400000);
  if (diff === 0) return 'Сегодня';
  if (diff === 1) return 'Завтра';
  const label = new Date(value).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
  return label.charAt(0).toUpperCase() + label.slice(1);
};
function renderCalendar() {
  if (!$('#cal-root')) return;
  const prevBtn = $('[data-cal-nav="-1"]'), nextBtn = $('[data-cal-nav="1"]');
  if (prevBtn) prevBtn.disabled = calMonth <= calMinMonth;
  if (nextBtn) nextBtn.disabled = calMonth >= calMaxMonth;
  $('#cal-month').textContent = calMonthLabel(calMonth);
  const days = new Map();
  calAll.forEach(match => { const key = dayKey(match.t); if (!key) return; const entry = days.get(key) || { time: match.t, count: 0 }; entry.count += 1; days.set(key, entry); });
  const keys = [...days.keys()];
  if (!calDay || !days.has(calDay)) calDay = keys[0] || '';
  const strip = $('#cal-days');
  strip.hidden = !keys.length;
  if (keys.length) {
    strip.innerHTML = keys.map(key => {
      const date = new Date(days.get(key).time);
      const sel = key === calDay;
      const dow = date.toLocaleDateString('ru-RU', { weekday: 'short' }).replace('.', '');
      return `<button class="cal-day${sel ? ' is-sel' : ''}" role="option" aria-selected="${sel}" data-cal-day="${key}" aria-label="${esc(dayLabel(days.get(key).time))} · матчей: ${days.get(key).count}"><span class="cal-dow">${esc(dow)}</span><span class="cal-num">${date.getDate()}</span><span class="cal-cnt">${days.get(key).count}</span></button>`;
    }).join('');
    strip.querySelector('.is-sel')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  } else {
    strip.innerHTML = '';
  }
  const items = filterMatches(calAll.filter(match => dayKey(match.t) === calDay), { game });
  const more = items.length > calLimit ? `<button class="mo" data-expand-cal>Показать ещё · осталось ${items.length - calLimit}</button>`
    : calMore ? `<button class="mo" data-more-cal ${calState.loading ? 'disabled' : ''}>${calState.loading ? 'Загружаем…' : 'Загрузить следующие матчи'}</button>` : '';
  $('#cal-status').innerHTML = statusMarkup(calState, 'calendar', (calState.partial && calAll.length ? 'Часть матчей не удалось загрузить. ' : '') + (calAll.length ? 'Время указано в вашем часовом поясе.' : '')) + (calState.partial && !calState.loading && !calState.error ? retry('calendar') : '');
  replaceMarkup($('#cal-root'), items.length ? matchTable(items.slice(0, calLimit), 'up', false)
    : calState.loading ? loading('Загружаем расписание…')
    : calState.error ? stateBox('Расписание не загрузилось', 'Попробуйте обновить данные ещё раз.', retry('calendar'))
    : stateBox('На выбранный день матчей нет', 'Выберите другой день или загрузите следующую страницу.'));
  replaceMarkup($('#cal-more'), more);
}
async function loadCalendar(reset = false, append = false) {
  if (!$('#cal-root')) return;
  const request = gates.begin('calendar');
  if (reset) { calAll = []; calPage = 0; calMore = false; calLimit = 6; calWarm = 0; Object.assign(calState, state()); }
  const page = append ? calPage + 1 : 1;
  const iso = value => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  const monthStart = calMonth, monthLast = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 0);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const kind = monthLast < today ? 'past' : monthStart > today ? 'up' : '';
  calState.loading = true; renderCalendar();
  try {
    const result = await api('/schedule' + qs({ game, kind, page, from: iso(monthStart), to: iso(monthLast) }), request.signal);
    if (!request.current()) return;
    if (!Array.isArray(result.up) || !Array.isArray(result.past)) throw new Error('Invalid schedule');
    calAll = uniqueMatches([...(append ? calAll : []), ...result.up, ...result.past]);
    calPage = page; calMore = !!(result.more?.up || result.more?.past);
    calState.updated = result.updatedAt || new Date().toISOString(); calState.error = false; calState.partial = !!result.partial;
  } catch { if (!request.current()) return; calState.error = true; }
  calState.loading = false; renderCalendar();
  // Warm the day strip: keep fetching pages (capped) until at least two calendar days are filled,
  // so the strip looks like a real schedule instead of a single dense day.
  if (!append && !calState.error && calMore && calAll.length && new Set(calAll.map(m => dayKey(m.t))).size < 2 && calWarm < 3) { calWarm += 1; loadCalendar(false, true); }
}
// Each followed team gets its own schedule, independent of the global page limit.
let favoriteMatches = [];
const favoriteState = state();
function renderFavorites() {
  const count = $('#followed-count');
  if (count) count.textContent = followed.length ? `Вы следите за командами · ${followed.length}` : 'Сохраняйте команды звёздочкой в карточке матча.';
  if (!$('#myw')) return;
  $('#followed-teams').innerHTML = followed.map(t => `<span class="followed-chip"><button class="mo" data-team="${esc(t.name)}" data-game="${esc(t.game)}">${esc(t.name)}${t.game ? ' · ' + esc(gameName(t.game)) : ''}</button><button class="follow-team" data-follow="${esc(t.name)}" data-game="${esc(t.game)}" aria-label="Не следить за ${esc(t.name)}">${icon('close')}</button></span>`).join('');
  $('#my-status').innerHTML = followed.length ? statusMarkup(favoriteState, 'favorites') : '';
  if (!followed.length) { $('#mym').innerHTML = stateBox('За кем следим?', 'Добавьте команду в избранное из карточки матча. Здесь появятся её текущие и ближайшие встречи.', '<a class="bt" href="/matches.html">Выбрать команду</a><a class="mo" href="/players.html">Найти по названию</a>'); return; }
  const combined = uniqueMatches([...favoriteMatches, ...live.filter(m => isFollowed(followed, m.a, m.slug) || isFollowed(followed, m.b, m.slug))]);
  const visible = filterMatches(combined.filter(m => isFollowed(followed, m.a, m.slug) || isFollowed(followed, m.b, m.slug)), { game }).filter(m => !['past', 'canceled'].includes(matchKind(m))).sort((a, b) => (matchKind(a) === 'live' ? -1 : 0) - (matchKind(b) === 'live' ? -1 : 0) || Date.parse(a.t) - Date.parse(b.t));
  $('#mym').innerHTML = visible.length ? matchTable(visible, 'up', false) : favoriteState.loading ? loading('Ищем матчи ваших команд…') : stateBox(favoriteState.error ? 'Расписание обновлено не полностью' : 'В выбранной игре пока нет матчей ваших команд', favoriteState.error ? 'Некоторые команды не удалось загрузить. Повторите попытку.' : 'Вы можете выбрать «Все игры», чтобы увидеть больше матчей.');
}
async function loadFavorites() {
  const request = gates.begin('favorites');
  const teams = followed.filter(team => game === 'all' || !team.game || team.game === game);
  if (!teams.length) { favoriteMatches = []; Object.assign(favoriteState, state()); renderFavorites(); return; }
  favoriteState.loading = true; renderFavorites();
  const results = []; let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(3, teams.length) }, async () => {
    while (cursor < teams.length && request.current()) {
      const team = teams[cursor++];
      try { const result = await api('/team' + qs({ name: team.name, game: team.game }), request.signal); results.push({ ok: true, partial: result.unavailable?.some(key => key === 'live' || key === 'up') || false, items: [...(result.live || []), ...(result.up || [])] }); }
      catch { results.push({ ok: false, items: [] }); }
    }
  }));
  if (!request.current()) return;
  const ok = results.filter(r => r.ok);
  if (ok.length) { favoriteMatches = uniqueMatches([...(results.some(r => !r.ok || r.partial) ? favoriteMatches : []), ...results.flatMap(r => r.items)]); favoriteState.updated = new Date().toISOString(); }
  favoriteState.error = results.some(r => !r.ok || r.partial); favoriteState.loading = false; renderFavorites();
}
function changeFollow(name, slug) {
  followed = toggleTeam(followed, name, slug); save('ft', followed);
  toast(isFollowed(followed, name, slug) ? `${name} — в избранном` : `${name} — подписка убрана`);
  renderMatches(); renderDetail(); renderFavorites();
  if ($('#myw')) loadFavorites();
}

let tournaments = [];
const tourState = state();
function renderTournaments() {
  if (!$('#trg')) return;
  $('#tour-status').innerHTML = statusMarkup(tourState, 'tournaments', tourState.partial ? 'Часть турниров не загрузилась.' : '') + (tourState.partial && !tourState.loading && !tourState.error ? retry('tournaments') : '');
  const selected = tournaments.filter(t => game === 'all' || t.slug === game).map(t => ({ ...t, status: tournamentStatus(t) }));
  const labels = { run: 'Идёт сейчас', up: 'Скоро', unknown: 'Статус не подтверждён', past: 'Завершён' };
  const card = t => {
    const info = Number.isFinite(Date.parse(t.lastMatchAt)) && ['unknown', 'past'].includes(t.status) ? 'Последний матч · ' + calendarDate(t.lastMatchAt)
      : t.status === 'past' && t.e ? 'Окончание · ' + calendarDate(t.e)
      : Number.isFinite(Date.parse(t.b)) ? 'Начало · ' + calendarDate(t.b) : 'Дата уточняется';
    return `<button class="cd pc tournament-card" data-tournament="${esc(t.id)}"><span class="status-label ${t.status === 'run' ? 'is-live' : ''}">${labels[t.status]}</span><b>${esc(t.name)}</b><span class="ds">${esc(t.game)} · ${esc(info)}${t.pp ? ' · ' + esc(t.pp) : ''}</span></button>`;
  };
  const groups = [['run', 'Текущие'], ['up', 'Ближайшие'], ['unknown', 'Требуют уточнения'], ['past', 'Завершённые']];
  replaceMarkup($('#trg'), selected.length ? groups.map(([status, title]) => {
    const items = selected.filter(t => t.status === status);
    return items.length ? `<h2 class="sb">${title}</h2><div class="gr">${items.map(card).join('')}</div>` : '';
  }).join('') : tourState.loading ? loading('Загружаем турниры…') : stateBox(tourState.error ? 'Турниры временно недоступны' : 'В этой игре пока нет турниров', 'Попробуйте выбрать другую игру.'));
}
async function loadTournaments(reset = false) {
  const request = gates.begin('tournaments'); if (reset) { tournaments = []; Object.assign(tourState, state(), { partial: false }); }
  tourState.loading = true; renderTournaments();
  try {
    const data = await api('/tournaments' + qs({ game, meta: 1 }), request.signal); if (!request.current()) return;
    const items = Array.isArray(data) ? data : data.items; if (!Array.isArray(items)) throw new Error('Invalid tournaments');
    tournaments = items; tourState.partial = !!data.partial; tourState.updated = data.updatedAt || new Date().toISOString(); tourState.error = false;
  } catch { if (!request.current()) return; tourState.error = true; }
  tourState.loading = false; renderTournaments();
}

// Request gates prevent results from an old game or query replacing newer ones.
let players = [], playerPage = 1, playerMore = false, searchQuery = '', searchResult = null, searchAll = false, searchTimer, searchType = store('searchType') === 'team' ? 'team' : 'player', popularData = null;
const popularState = state();
const playerState = state(), favPlayers = () => arrayStore('fav');
function playerCard(p) {
  const initial = Array.from(p.name || '?')[0].toUpperCase();
  return `<button class="cd pc player-card" data-player="${esc(p.name)}" data-game="${esc(p.game)}" data-roster="${esc(p.team)}"><span class="player-avatar" aria-hidden="true">${hs(p.img) ? `<img src="${hs(p.img)}" data-initial="${esc(initial)}" loading="lazy" alt="" width="40" height="40">` : esc(initial)}</span><span class="player-copy"><b>${esc(p.name)}</b><span class="ds">${esc(p.gn || gameName(p.game))}${p.team ? ' · ' + esc(p.team) : ''}${p.role ? ' · ' + esc(role(p.role)) : ''}</span></span>${icon('right')}</button>`;
}
function teamCard(t) {
  const initial = Array.from(t.name || '?')[0].toUpperCase();
  return `<button class="cd pc player-card" data-team="${esc(t.name)}" data-game="${esc(t.game)}"><span class="player-avatar" aria-hidden="true">${hs(t.img) ? `<img src="${hs(t.img)}" data-initial="${esc(initial)}" loading="lazy" alt="" width="40" height="40">` : esc(initial)}</span><span class="player-copy"><b>${esc(t.name)}</b><span class="ds">${esc(t.gn || gameName(t.game))} · Команда</span></span>${icon('right')}</button>`;
}
function renderPlayers() {
  if (!$('#pg')) return;
  const searching = searchQuery.length > 1, teamMode = searchType === 'team';
  const q = $('#q');
  if (q) { q.placeholder = teamMode ? 'Название команды' : 'Ник или команда'; q.setAttribute('aria-label', teamMode ? 'Поиск команды' : 'Поиск игрока или команды'); }
  $('#sh').textContent = searching ? `${teamMode ? 'Поиск команд' : 'Поиск игроков'} ${searchAll || game === 'all' ? 'во всех играх' : 'в ' + gameName(game)}` : teamMode ? 'Поиск по названию команды' : 'Поиск по нику, названию команды или обоим сразу';
  $('#fv').innerHTML = favPlayers().length ? `<div class="ch"><span class="ds">Избранные игроки</span>${favPlayers().map(p => `<button data-player="${esc(p.n)}" data-game="${esc(p.g)}">${icon('star')} ${esc(p.n)}</button>`).join('')}</div>` : '';
  const items = searching ? searchResult?.items || [] : players, pending = searching ? !searchResult : playerState.loading, error = searching ? searchResult?.error : playerState.error;
  $('#pg').innerHTML = items.length ? items.map(teamMode ? teamCard : playerCard).join('') : pending ? loading(searching ? teamMode ? 'Ищем команды…' : 'Ищем игроков…' : 'Загружаем игроков…') : error ? stateBox(teamMode ? 'Не удалось загрузить команды' : 'Не удалось загрузить игроков', 'Попробуйте ещё раз.', retry(searching ? 'search' : 'players')) : stateBox(teamMode ? 'Команды не найдены' : 'Игроки не найдены', teamMode ? 'Попробуйте другое название команды.' : 'Попробуйте только ник или название команды.', searching && !searchAll && game !== 'all' ? '<button class="mo" data-search-all>Искать во всех играх</button>' : '');
  $('#pm').innerHTML = !searching && playerMore ? `<button class="mo" data-more-players ${playerState.loading ? 'disabled' : ''}>${playerState.loading ? 'Загрузка…' : 'Показать ещё игроков'}</button>` : '';
  if (error && items.length) $('#pm').innerHTML += `<p class="ds">Не удалось обновить список. ${retry('players')}</p>`;
  if ($('#pop') && (searching || teamMode)) $('#pop').hidden = true;
}
async function loadPlayers(reset = false, append = false) {
  const request = gates.begin('players'); if (reset) { players = []; playerPage = 1; playerMore = false; Object.assign(playerState, state()); }
  const page = append ? playerPage + 1 : 1; playerState.loading = true; renderPlayers();
  try {
    const data = await api('/players' + qs({ game, page }), request.signal); if (!request.current()) return;
    if (!Array.isArray(data.items)) throw new Error('Invalid players');
    players = [...new Map([...(append ? players : []), ...data.items].map(p => [p.game + '|' + p.name, p])).values()]; playerMore = !!data.more; playerPage = page; playerState.error = false;
  } catch { if (!request.current()) return; playerState.error = true; }
  playerState.loading = false; renderPlayers();
}
async function loadPopular() {
  if (!$('#pop') || popularState.loading) return;
  const request = gates.begin('popular');
  popularState.loading = true; popularState.error = false; renderPopular();
  try {
    const data = await api('/popular' + qs({ game }), request.signal); if (!request.current()) return;
    if (!Array.isArray(data.teams) || !Array.isArray(data.players)) throw new Error('Invalid popular');
    popularData = data;
  } catch { if (!request.current()) return; popularState.error = true; }
  popularState.loading = false; renderPopular();
}
function renderPopular() {
  const host = $('#pop'); if (!host) return;
  const show = searchQuery.length < 2 && searchType === 'player' && (!!popularData || popularState.loading || popularState.error);
  host.hidden = !show;
  if (!show) return;
  if (!popularData) { host.innerHTML = popularState.error ? stateBox('Не удалось загрузить популярные команды и игроков', 'Попробуйте ещё раз.', retry('popular')) : loading('Загружаем популярные команды и игроков…'); return; }
  const chip = (type, item) => `<button type="button" ${type === 'team' ? `data-team="${esc(item.name)}"` : `data-player="${esc(item.name)}"`} data-game="${esc(item.game)}">${hs(item.img) ? `<img src="${hs(item.img)}" alt="" width="18" height="18" loading="lazy">` : esc(Array.from(item.name || '?')[0].toUpperCase())}${esc(item.name)}</button>`;
  host.innerHTML = [
    popularData.teams.length ? `<div class="ch pop-chips"><span class="ds">Популярные команды</span>${popularData.teams.map(t => chip('team', t)).join('')}</div>` : '',
    popularData.players.length ? `<div class="ch pop-chips"><span class="ds">Популярные игроки</span>${popularData.players.map(p => chip('player', p)).join('')}</div>` : ''
  ].filter(Boolean).join('');
}
async function searchPlayers(query, all = false) {
  const request = gates.begin('search'); searchQuery = query; searchAll = all; searchResult = null;
  if (query.length < 2) { renderPlayers(); return; }
  renderPlayers();
  try { const data = await api('/search' + qs({ q: query, game: all ? 'all' : game, type: searchType === 'team' ? 'team' : '' }), request.signal); if (!request.current()) return; if (!Array.isArray(data.items)) throw new Error('Invalid search'); searchResult = data; }
  catch { if (!request.current()) return; searchResult = { error: true, items: [] }; }
  renderPlayers();
}
if ($('#q')) {
  $('#q').oninput = event => { clearTimeout(searchTimer); gates.cancel('search'); searchQuery = event.target.value.trim(); searchResult = null; renderPlayers(); searchTimer = setTimeout(() => searchPlayers(searchQuery), 350); };
  $('#q').onkeydown = event => { if (event.key === 'Enter') { clearTimeout(searchTimer); searchPlayers(event.target.value.trim()); } };
}
if ($('#stype')) {
  $('#stype').querySelectorAll('[data-stype]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.stype === searchType)));
  $('#stype').addEventListener('click', event => {
    const button = event.target.closest('[data-stype]'); if (!button) return;
    const next = button.dataset.stype === 'team' ? 'team' : 'player';
    if (next === searchType) return;
    searchType = next; save('searchType', searchType);
    $('#stype').querySelectorAll('[data-stype]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.stype === searchType)));
    clearTimeout(searchTimer); gates.cancel('search'); searchQuery = ''; searchResult = null;
    const q = $('#q'); if (q) q.value = '';
    renderPlayers(); renderPopular();
    if (searchType === 'player' && !popularData) loadPopular();
  });
}

const initialTitle = document.title, initialDescription = $('meta[name="description"]').content;
function pageMeta(name, description = initialDescription) { document.title = name ? `${name} | Esports Pulse` : initialTitle; $('meta[name="description"]').content = description; $('meta[property="og:title"]').content = document.title; $('meta[property="og:description"]').content = description; }
function showDialog(html, label = 'Подробности') { const d = $('#dl'); d.setAttribute('aria-label', label); $('#pr').innerHTML = html; if (!d.open) d.showModal(); }
function entityPath(type, id, params = {}) { const query = qs(params); return `/${type}/${encodeURIComponent(id)}${query === '?' ? '' : query}`; }
function goEntity(path, label, fromRoute) { if (!fromRoute && location.pathname + location.search !== path) { if (!/^\/(player|team|tournament)\//.test(location.pathname)) returnURL = location.pathname + location.search + location.hash; history.pushState(null, '', path); } pageMeta(label); }
async function openTeam(name, slug, fromRoute = false) {
  const request = gates.begin('dialog'); currentDetail = null; goEntity(entityPath('team', name, { game: slug }), name, fromRoute); showDialog(loading('Загружаем команду…'), name);
  try { const data = await api('/team' + qs({ name, game: slug }), request.signal); if (!request.current()) return; currentDetail = { type: 'team', data, loadedAt: data.updatedAt || new Date().toISOString(), refresh: () => openTeam(name, slug, true) }; renderDetail(); }
  catch { if (request.current()) showDialog(stateBox('Не удалось открыть команду', 'Команда не найдена или данные временно недоступны.', `<button class="mo" data-team="${esc(name)}" data-game="${esc(slug)}">Повторить</button>`), name); }
}
async function openPlayer(name, slug, roster, fromRoute = false) {
  const request = gates.begin('dialog'); currentDetail = null; goEntity(entityPath('player', name, { game: slug, team: roster }), name, fromRoute); showDialog(loading('Загружаем игрока…'), name);
  try { const data = await api('/player' + qs({ name, game: slug, team: roster }), request.signal); if (!request.current()) return; currentDetail = { type: 'player', data }; renderDetail(); }
  catch { if (request.current()) showDialog(stateBox('Не удалось открыть игрока', 'Игрок не найден или данные временно недоступны.', `<button class="mo" data-player="${esc(name)}" data-game="${esc(slug)}" data-roster="${esc(roster)}">Повторить</button>`), name); }
}
async function openTournament(id, fromRoute = false) {
  const request = gates.begin('dialog'); currentDetail = null;
  const name = tournaments.find(t => String(t.id) === String(id))?.name || 'Турнир';
  goEntity(entityPath('tournament', id), name, fromRoute); showDialog(loading('Загружаем матчи турнира…'), name);
  try { const data = await api('/tournament' + qs({ id }), request.signal); if (!request.current()) return; if (!Array.isArray(data)) throw new Error('Invalid tournament'); currentDetail = { type: 'tournament', data, name, loadedAt: new Date().toISOString(), refresh: () => openTournament(id, true) }; renderDetail(); }
  catch { if (request.current()) showDialog(stateBox('Не удалось загрузить турнир', 'Попробуйте ещё раз.', `<button class="mo" data-tournament="${esc(id)}">Повторить</button>`), name); }
}
const avatar = p => `<div class="av">${hs(p.img) ? `<img src="${hs(p.img)}" data-initial="${esc(p.name?.[0])}" alt="" width="76" height="76">` : esc(p.name?.[0] || '?')}</div>`;
function renderDetail() {
  if (!currentDetail || !$('#dl').open) return;
  const p = currentDetail.data;
  if (currentDetail.type === 'team') {
    pageMeta(p.name, `${p.name}: состав, ближайшие матчи и результаты на Esports Pulse.`);
    $('#pr').innerHTML = `<div class="ph">${avatar(p)}<div><h3>${esc(p.name)}</h3><div class="ds">${esc(p.gameName)}</div></div>${followButton(p.name, p.game)}</div><button class="mo" data-share>Поделиться ссылкой</button>${p.partial ? '<p class="ds">Некоторые данные команды не загрузились.</p>' : ''}<h4 class="sb">Состав</h4><div class="ch">${(p.players || []).map(player => `<button data-player="${esc(player.name)}" data-game="${esc(p.game)}">${esc(player.name)}${player.role ? ' · ' + esc(role(player.role)) : ''}</button>`).join('') || '<span class="ds">Состав пока не указан</span>'}</div>${p.live?.length ? `<h4 class="sb">В эфире</h4><div class="gr">${matchTable(p.live, 'live', false)}</div>` : ''}<h4 class="sb">Ближайшие матчи</h4><div class="gr">${matchTable(p.up || [], 'up', false) || `<p class="ds">${p.unavailable?.includes('up') ? 'Расписание не удалось загрузить' : 'Нет матчей в расписании'}</p>`}</div><h4 class="sb">Последние результаты</h4><div class="gr">${matchTable(p.past || [], 'past', false) || '<p class="ds">Нет данных</p>'}</div>`;
  } else if (currentDetail.type === 'player') {
    pageMeta(p.name, `${p.name}: команда, роль и последние матчи на Esports Pulse.`);
    const favorite = favPlayers().some(x => x.n === p.name && x.g === p.game);
    $('#pr').innerHTML = `<div class="ph">${avatar(p)}<div><h3>${esc(p.name)}</h3><div class="ds">${esc(p.real)} · ${esc(p.gameName)}</div>${p.team ? `<button class="tl" data-team="${esc(p.team)}" data-game="${esc(p.game)}">${esc(p.team)}</button>` : '<span class="ds">Без команды</span>'}<div class="ds">Роль: ${esc(role(p.role))}</div></div><button class="fv" id="favorite-player" aria-pressed="${favorite}" aria-label="${favorite ? 'Убрать игрока из избранного' : 'Добавить игрока в избранное'}">${icon('star', favorite)}</button></div><div class="toolbar"><button class="mo" id="compare-player">Добавить к сравнению</button><button class="mo" data-share>Поделиться ссылкой</button></div>${p.stats?.length ? `<div class="sg">${p.stats.map(row => `<div><b>${esc(row[1])}</b><span>${esc(row[0])}</span></div>`).join('')}</div>${p.form ? `<p class="ds">Форма за последние 10 матчей: <b>${esc(p.form)}</b> · победы–поражения.</p>` : '<p class="ds">Средние показатели за сезон, источник обновляет их раз в день.</p>'}` : '<p class="ds">Статистика пока недоступна.</p>'}${p.faceit ? `<h4 class="sb">FACEIT</h4><div class="fx-card">${p.faceit.ok && (p.faceit.level || p.faceit.elo) ? `<div class="fx-row"><span class="fx-lvl">Уровень ${esc(p.faceit.level || '—')}</span><span class="fx-elo">ELO ${esc(p.faceit.elo || '—')}</span><a class="mo" href="${hs(p.faceit.url)}" target="_blank" rel="noopener noreferrer">Профиль на FACEIT</a></div>` : `<div class="fx-row"><span class="ds">Точные уровень и ELO подтянутся, когда к проекту подключат FACEIT-ключи.</span><a class="mo" href="${hs(p.faceit.url)}" target="_blank" rel="noopener noreferrer">Найти на FACEIT</a></div>`}</div>` : ''}${p.weapons?.length ? `<h4 class="sb">Любимое оружие</h4><div class="weps">${p.weapons.map(w => `<div class="wep"><span>${esc(w.name)}</span><div class="wep-bar"><i style="width:${w.pct}%"></i></div></div>`).join('')}</div>` : ''}<h4 class="sb">Последние матчи</h4>${p.history?.length ? `<div class="tw"><table><caption class="sr-only">Последние матчи ${esc(p.name)}</caption><thead><tr><th scope="col">Дата</th><th scope="col">Соперник</th><th scope="col">Турнир</th><th scope="col">Счёт</th><th scope="col">Итог</th></tr></thead><tbody>${p.history.map(m => `<tr><td>${esc(fmt(m.d))}</td><td>${esc(m.o)}</td><td>${esc(m.e)}</td><td>${hideScores ? 'Скрыт' : esc(m.sc === '0:0' ? '—' : m.sc)}</td><td class="${hideScores || m.w == null ? '' : m.w ? 'W' : 'L'}">${hideScores ? 'Скрыт' : m.w == null ? '—' : m.w ? 'Победа' : 'Поражение'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="ds">История матчей пока недоступна.</p>'}<p class="ds">Источники: PandaScore${hs(p.lp) ? `, <a href="${hs(p.lp)}" target="_blank" rel="noopener noreferrer">Liquipedia</a>` : ''}</p>`;
    $('#favorite-player').onclick = () => { const items = favPlayers(); save('fav', favorite ? items.filter(x => !(x.n === p.name && x.g === p.game)) : [...items, { n: p.name, g: p.game }]); renderDetail(); renderPlayers(); };
    $('#compare-player').onclick = () => addComparison(p);
  } else if (currentDetail.type === 'tournament') {
    const last = Math.max(...p.filter(match => match.status === 'finished').map(match => Date.parse(match.end || match.t)).filter(Number.isFinite));
    $('#pr').innerHTML = `<h3>${esc(currentDetail.name)}</h3>${Number.isFinite(last) ? `<p class="ds">Последний матч в списке · ${calendarDate(last)}</p>` : ''}<button class="mo" data-share>Поделиться ссылкой</button><div class="gr">${matchTable(p, 'up', false) || '<p class="ds">Матчей пока нет</p>'}</div>`;
  }
  if (currentDetail?.loadedAt) $('#pr').insertAdjacentHTML('afterbegin', `<div class="status-line"><span>Загружено в ${clockTime(currentDetail.loadedAt)}. Счёт в карточке обновляется вручную.</span><button class="mo" data-refresh-detail>Обновить</button></div>`);
}
let comparison = [];
try { comparison = JSON.parse(sessionStorage.getItem('ep:comparison')) || []; } catch {}
function addComparison(player) {
  if (comparison.some(p => p.name === player.name && p.game === player.game)) { toast('Этот игрок уже выбран.'); return; }
  if (comparison.length && comparison[0].game !== player.game) { toast('Для сравнения выберите игроков одной игры.'); return; }
  if (comparison.length === 2) { toast('Уберите одного игрока из панели сравнения.'); return; }
  comparison.push(player); renderComparisonTray(); toast(`${player.name} добавлен к сравнению`);
  if (comparison.length === 2) showComparison();
  else { $('#dl').close(); $('#compare-tray [data-pick-player]')?.focus(); }
}
function renderComparisonTray() {
  try { sessionStorage.setItem('ep:comparison', JSON.stringify(comparison)); } catch {}
  const tray = $('#compare-tray'); tray.hidden = !comparison.length;
  tray.innerHTML = `<strong>Сравнение · ${esc(gameName(comparison[0]?.game))}</strong>${comparison.map((p, index) => `<span class="compare-slot"><span>${esc(p.name)}</span><button class="follow-team" data-remove-compare="${index}" aria-label="Убрать ${esc(p.name)} из сравнения">${icon('close')}</button></span>`).join('')}<button class="mo" ${comparison.length === 2 ? 'data-compare' : 'data-pick-player'}>${comparison.length === 2 ? 'Сравнить' : 'Выбрать второго игрока'}</button><button class="mo" data-clear-compare>Очистить</button>`;
}
function showComparison() {
  if (comparison.length !== 2) return;
  gates.cancel('dialog'); currentDetail = null;
  const [a, b] = comparison, labels = [...new Set([...(a.stats || []), ...(b.stats || [])].map(row => row[0]))];
  const row = (label, x, y) => `<tr><th scope="row">${esc(label)}</th><td>${esc(x)}</td><td>${esc(y)}</td></tr>`, stat = (p, label) => (p.stats || []).find(r => r[0] === label)?.[1] ?? '—';
  showDialog(`<h3>Сравнение игроков</h3><p class="ds">${esc(gameName(a.game))}. Период статистики не указан источником: значения могут относиться к разным выборкам.</p><div class="tw"><table><caption class="sr-only">${esc(a.name)} и ${esc(b.name)}</caption><thead><tr><th scope="col">Показатель</th><th scope="col">${esc(a.name)}</th><th scope="col">${esc(b.name)}</th></tr></thead><tbody>${row('Команда', a.team || '—', b.team || '—')}${row('Роль', role(a.role), role(b.role))}${labels.map(label => row(label, stat(a, label), stat(b, label))).join('')}</tbody></table></div>`, 'Сравнение игроков');
}

function watch(channel) { gates.cancel('dialog'); currentDetail = null; showDialog(`<iframe title="Трансляция Twitch" src="https://player.twitch.tv/?channel=${encodeURIComponent(channel)}&parent=${encodeURIComponent(location.hostname)}&muted=true" allowfullscreen style="width:100%;aspect-ratio:16/9;border:0;border-radius:12px"></iframe><p class="ds">Если плеер недоступен, используйте ссылку на трансляцию в карточке матча.</p>`, 'Трансляция'); }
function downloadCalendar(match) {
  try { const blob = new Blob([calendarEvent(match)], { type: 'text/calendar;charset=utf-8' }), link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = `match-${match.id}.ics`; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000); toast('Матч сохранён в файл календаря.'); }
  catch { toast('Для этого матча ещё не указано время начала.'); }
}
async function share() {
  try { if (navigator.share) await navigator.share({ title: document.title, url: location.href }); else if (navigator.clipboard) { await navigator.clipboard.writeText(location.href); toast('Ссылка скопирована.'); } else toast('Скопируйте ссылку из адресной строки.'); }
  catch (error) { if (error.name !== 'AbortError') toast('Не удалось скопировать. Ссылка доступна в адресной строке.'); }
}
function copyMatchCard() {
  const m = matchData && matchData.match;
  if (!m) { toast('Матч ещё не загружен'); return; }
  const kind = matchKind(m, 'up'), hidden = hideScores && !revealed.has(String(m.id));
  const stamp = Date.parse(m.t);
  let timeText = 'время уточняется';
  if (Number.isFinite(stamp)) {
    const dayFmt = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: '2-digit', month: '2-digit' });
    const timeFmt = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', hour: '2-digit', minute: '2-digit' });
    const day = dayFmt.format(new Date(stamp)), today = dayFmt.format(new Date());
    timeText = `${day === today ? 'Сегодня' : day.split('.').reverse().join('.')} ${timeFmt.format(new Date(stamp))} МСК`;
  }
  const lines = [`🏆 ${m.event || 'Турнир уточняется'} | ${m.a} vs ${m.b} — 🕒 ${timeText}`];
  if (!hidden && (kind === 'live' || kind === 'past') && (m.x != null || m.y != null)) lines.push(kind === 'live' ? `🔴 Идёт эфир — счёт ${m.x} : ${m.y}` : `✅ Матч завершён — счёт ${m.x} : ${m.y}${m.win ? ` · победа ${m.win}` : ''}`);
  const text = `${lines.join('\n')}\n${location.origin}/match.html?id=${encodeURIComponent(m.id)}`;
  const done = ok => toast(ok ? 'Анонс матча скопирован — вставьте его в чат или соцсети' : 'Не удалось скопировать текст матча');
  try { if (navigator.clipboard) { navigator.clipboard.writeText(text).then(() => done(true), () => legacyCopy(text)); } else legacyCopy(text); }
  catch { legacyCopy(text); }
}
function legacyCopy(text) {
  const area = document.createElement('textarea');
  area.value = text; area.setAttribute('readonly', ''); area.style.cssText = 'position:fixed;top:0;opacity:0';
  document.body.append(area); area.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
  area.remove(); toast(ok ? 'Анонс матча скопирован — вставьте его в чат или соцсети' : 'Не удалось скопировать текст матча');
}
$('#dx').onclick = () => $('#dl').close();
$('#dl').onclick = event => { if (event.target === $('#dl')) { const r = $('#dl').getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) $('#dl').close(); } };
$('#dl').onclose = () => { gates.cancel('dialog'); currentDetail = null; $('#pr').innerHTML = ''; pageMeta(''); if (/^\/(player|team|tournament)\//.test(location.pathname)) history.replaceState(null, '', returnURL); };
function renderTicker() {
  const host = $('#live-ticker'); if (!host) return;
  const items = live.filter(m => matchKind(m) === 'live').slice(0, 14);
  host.hidden = !items.length;
  host.innerHTML = items.length ? `<div class="ticker-track">` + items.map(m => `<a class="ticker-item" href="/match.html?id=${encodeURIComponent(m.id)}&game=${encodeURIComponent(m.slug || '')}"><span class="ticker-dot" aria-hidden="true"></span><b>${esc(m.a)} <span class="ticker-score">${esc(m.x ?? '—')}:${esc(m.y ?? '—')}</span> ${esc(m.b)}</b><span class="ticker-ev">${esc(m.event || gameName(m.slug))}</span></a>`).join('') + `</div>` : '';
}
function route() {
  const match = location.pathname.match(/^\/(player|team|tournament)\/([^/]+)\/?$/);
  if (!match) { gates.cancel('dialog'); if ($('#dl').open) $('#dl').close(); return; }
  let id; try { id = decodeURIComponent(match[2]); } catch { showDialog(stateBox('Некорректная ссылка', 'Вернитесь к списку игроков или матчей.')); return; }
  const query = new URLSearchParams(location.search);
  if (match[1] === 'player') openPlayer(id, query.get('game') || '', query.get('team') || '', true);
  else if (match[1] === 'team') openTeam(id, query.get('game') || '', true);
  else openTournament(id, true);
}
addEventListener('popstate', route);

function linkGame() {
  const selected = store('game') || 'all';
  document.querySelectorAll('[data-game-link]').forEach(link => {
    const url = new URL(link.href);
    if (game === 'all' && selected === 'all') url.searchParams.delete('game');
    else url.searchParams.set('game', game);
    link.href = url.pathname + url.search;
  });
}
function syncFilters() {
  if (/^\/(player|team|tournament)\//.test(location.pathname)) return;
  const search = $('#match-search') ? filterSearch({ game, tab, period: periods[tab], query: $('#match-search').value }) : qs({ game });
  const params = new URLSearchParams(search);
  if (new URLSearchParams(location.search).has('account')) params.set('account', 'login');
  returnURL = location.pathname + '?' + params + location.hash;
  history.replaceState(null, '', returnURL);
}
function renderOverview() {
  const host = $('#spotlight');
  if (!host) return;
  const online = navigator.onLine !== false;
  const match = live.find(m => game === 'all' || m.slug === game);
  if (match) {
    matches.set(String(match.id), match);
    const hidden = hideScores && !revealed.has(String(match.id));
    const team = (name, img) => `<button class="feature-team" data-team="${esc(name)}" data-game="${esc(match.slug)}">${hs(img) ? `<img class="team-logo" src="${hs(img)}" alt="" width="48" height="48">` : ''}<span>${esc(name)}</span></button>`;
    replaceMarkup(host, `<div class="feature-match"><div class="feature-heading"><span class="status-label is-live">${liveState.error || !online ? 'Последние данные' : 'Сейчас играют'}</span><span>${esc(gameName(match.slug))}${match.bo ? ' · Bo' + esc(match.bo) : ''}</span></div><p class="feature-event">${esc(match.event)}</p><div class="feature-score">${team(match.a, match.aImg)}<strong>${hidden ? '— : —' : `${esc(match.x ?? '—')} <span>:</span> ${esc(match.y ?? '—')}`}</strong>${team(match.b, match.bImg)}</div><div class="feature-bottom"><span>${liveState.updated ? 'Обновлено ' + clockTime(liveState.updated) : ''}</span>${hidden ? `<button class="text-link" data-reveal="${esc(match.id)}">Показать счёт ${icon('right')}</button>` : hs(match.stream) ? `<a class="text-link" href="${hs(match.stream)}" target="_blank" rel="noopener noreferrer">Открыть трансляцию ${icon('external')}</a>` : `<a class="text-link" href="#matches">Все матчи ${icon('right')}</a>`}</div></div>`);
    return;
  }
  const status = liveState.loading ? 'Проверяем эфир…' : !online ? 'Вы офлайн' : liveState.error ? 'Эфир временно недоступен'
    : liveState.partial ? 'Данные об эфире неполные' : 'Сейчас нет матчей в эфире';
  const action = liveState.error ? retry('live') : `<button class="text-link" type="button" data-upcoming>Ближайшие матчи ${icon('right')}</button>`;
  replaceMarkup(host, `<div class="spotlight-copy"><span class="eyebrow">${esc(gameName(game))}</span><h2>${status}</h2>${liveState.loading ? '<div class="spotlight-progress" aria-hidden="true"></div>' : action}</div>`);
}
function openNews(item) {
  if (!item) return;
  gates.cancel('dialog'); currentDetail = null;
  const saved = arrayStore('bk').some(n => n.link === item.link);
  showDialog(`<article class="reader"><p class="eyebrow">${esc(item.src)} · ${esc(fmt(item.date))}</p><h2>${esc(title(item))}</h2>${hs(item.img) ? `<img src="${hs(item.img)}" alt="" width="720" height="400" referrerpolicy="no-referrer">` : ''}<p class="reader-summary">${esc(summary(item) || 'Этот источник не передал краткое описание. Полный материал доступен по ссылке ниже.')}</p>${!original && item.tt ? '<p class="ds">Автоматический перевод. Формулировки могут быть неточными — сверяйтесь с оригиналом.</p>' : ''}<div class="reader-actions"><a class="bt" href="${hs(item.link)}" target="_blank" rel="noopener noreferrer">Читать у ${esc(item.src)} ${icon('external')}</a><button class="mo" id="reader-save" aria-pressed="${saved}">${icon('bookmark', saved)}${saved ? 'Сохранено' : 'Сохранить'}</button><button class="mo" id="reader-share">${icon('share')}Поделиться</button></div><p class="ds">Краткое описание из RSS. Полный текст и права на публикацию принадлежат источнику.</p></article>`, 'Кратко о новости');
  $('#reader-save').onclick = () => { const items = arrayStore('bk'); save('bk', items.some(n => n.link === item.link) ? items.filter(n => n.link !== item.link) : [...items, item]); renderNews(); openNews(item); $('#reader-save')?.focus(); };
  $('#reader-share').onclick = async () => {
    const url = safeURL(item.link); if (!url) return;
    try { if (navigator.share) await navigator.share({ title: title(item), url }); else { await navigator.clipboard.writeText(url); toast('Ссылка на первоисточник скопирована'); } }
    catch (error) { if (error.name !== 'AbortError') toast('Используйте ссылку на источник'); }
  };
}
function backupData() {
  return { ft: normalizeTeams(store('ft')), fav: arrayStore('fav'), bk: arrayStore('bk'), game: store('game') || game, th: store('th'), hideScores: store('hideScores') === true, orig: store('orig') === true, compact: store('compact') === true };
}
function applyAccountState(data) {
  const previousGame = game, previousTeams = JSON.stringify(followed);
  for (const [key, value] of Object.entries(data)) store(key, value);
  followed = normalizeTeams(data.ft); hideScores = data.hideScores; original = data.orig;
  game = readFilters(location.search, document.body.dataset.game || data.game).game;
  if (data.th) { D.dataset.theme = data.th; try { localStorage.setItem('th', JSON.stringify(data.th)); } catch (e) {} } else { try { let lt = localStorage.getItem('th'); try { lt = JSON.parse(lt); } catch (e) {} if (['light', 'dark'].includes(lt)) D.dataset.theme = lt; } catch (e) {} }
  D.dataset.compact = String(data.compact); if ($('#hide-scores')) $('#hide-scores').checked = hideScores; revealed.clear();
  themeLabel(); renderMatches(); renderNews(); renderTransfers(); renderPlayers(); renderFavorites(); renderOverview(); renderDetail();
  if (game !== previousGame) updateGame();
  else if ($('#myw') && previousTeams !== JSON.stringify(followed)) loadFavorites();
}
function downloadFile(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type })), a = document.createElement('a');
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function preferences() {
  gates.cancel('dialog'); currentDetail = null;
  showDialog(`<div class="settings"><p class="eyebrow">Ваш Esports Pulse</p><h2>Удобно по-своему</h2><p class="ds">Войдите в аккаунт через кнопку в шапке, чтобы синхронизировать настройки и избранное между устройствами.</p><label class="settings-row"><span>Компактные карточки матчей<small>Больше встреч на одном экране</small></span><input id="compact-mode" type="checkbox" ${store('compact') ? 'checked' : ''}></label><label class="settings-row"><span>Скрывать результаты<small>Счёт раскроется только по вашему нажатию</small></span><input id="settings-spoilers" type="checkbox" ${hideScores ? 'checked' : ''}></label><div class="settings-row"><span>Ваши сохранения<small>${followed.length} команд · ${favPlayers().length} игроков · ${arrayStore('bk').length} новостей</small></span>${icon('bookmark')}</div><h3>Перенести на другое устройство</h3><p>Аккаунт синхронизирует сохранения автоматически. Для отдельной резервной копии скачайте JSON-файл. При импорте избранное объединится, настройки оформления будут заменены.</p><div class="settings-actions"><button class="mo" id="export-data">${icon('share')}Скачать копию</button><button class="mo" id="import-data">Загрузить копию</button></div><p class="ds">Файл содержит ваши подписки и сохранённые ссылки. Храните его у себя.</p><a href="/privacy.html">Как хранятся данные →</a></div>`, 'Настройки и сохранения');
  $('#compact-mode').onchange = e => { save('compact', e.target.checked); D.dataset.compact = String(e.target.checked); };
  $('#settings-spoilers').onchange = e => setScoresHidden(e.target.checked);
  $('#export-data').onclick = () => { downloadFile(`esports-pulse-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'esports-pulse', version: 1, exportedAt: new Date().toISOString(), data: backupData() }, null, 2), 'application/json'); toast('Резервная копия скачана'); };
  $('#import-data').onclick = () => $('#restore-file').click();
}
function initExperience() {
  D.dataset.compact = String(store('compact') === true);
  $('#preferences').innerHTML = icon('settings'); $('#preferences').onclick = preferences;
  $('#restore-file').onchange = async event => {
    const file = event.target.files[0]; if (!file) return;
    try {
      if (file.size > 2_000_000) throw new Error('Файл слишком большой. Максимум 2 МБ');
      const imported = validateBackup(JSON.parse(await file.text()));
      const result = mergeBackup(validateBackup({ app: 'esports-pulse', version: 1, data: backupData() }), imported);
      const previous = Object.fromEntries(Object.keys(result).map(key => [key, localStorage.getItem(key)]));
      try { for (const [key, value] of Object.entries(result)) localStorage.setItem(key, JSON.stringify(value)); }
      catch (error) { for (const [key, value] of Object.entries(previous)) { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch {} } throw new Error('В браузере не хватает места для импорта'); }
      applyAccountState(result); dispatchEvent(new Event('ep:changed')); toast('Сохранения объединены');
    } catch (error) { toast(error instanceof SyntaxError ? 'Не удалось прочитать JSON-файл' : error.message); }
    event.target.value = '';
  };
  let installPrompt;
  addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; $('#install-app').hidden = false; });
  $('#install-app').onclick = async () => { if (!installPrompt) return; await installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $('#install-app').hidden = true; };
  addEventListener('appinstalled', () => { $('#install-app').hidden = true; toast('Esports Pulse установлен'); });
  const shareButton = $('[data-share-filters]');
  if (shareButton) { shareButton.hidden = false; shareButton.insertAdjacentHTML('afterbegin', icon('share')); }
  document.addEventListener('keydown', event => {
    const search = $('#match-search, #nq, #q');
    if (search && event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !document.querySelector('dialog[open]') && !event.target.closest('input, textarea, select, [contenteditable="true"]')) {
      event.preventDefault(); search.focus();
    }
  });
}

const reloaders = { news: loadNews, live: loadLive, schedule: loadSchedule, calendar: loadCalendar, favorites: loadFavorites, tournaments: loadTournaments, players: loadPlayers, popular: loadPopular, search: () => searchPlayers(searchQuery, searchAll) };
let matchData = null;
let matchStreamOpen = false;
let revealMaps = false; // раскрыты ли карточки карт под «Без спойлеров»

// Приводит ссылку на трансляцию к embed-URL (Twitch / YouTube / Kick), иначе отдаёт исходную.
const PLATFORM_NAMES = { twitch: 'Twitch', youtube: 'YouTube', kick: 'Kick' };
async function loadMatchPage() {
  const root = $('#match-root'); if (!root) return;
  revealMaps = false; // при загрузке новой страницы матча снова прячем карты
  const params = new URLSearchParams(location.search), id = params.get('id');
  if (!id) { matchData = null; root.innerHTML = stateBox('Матч не найден', 'Откройте матч из списка в разделе «Матчи».'); return; }
  root.innerHTML = loading('Загружаем матч…');
  try {
    const data = await api('/match' + qs({ id, game: params.get('game') || '' }));
    matchData = data; renderMatchPage(data);
  } catch {
    root.innerHTML = stateBox('Не удалось загрузить матч', 'Попробуйте позже или откройте матч из списка.') + '<p class="load-more"><button class="mo" data-reload-match>Обновить</button></p>';
  }
}
function renderMatchPage(data) {
  const root = $('#match-root'); if (!root || !data || !data.match) return;
  const m = data.match;
  matches.set(String(m.id), m);
  const kind = matchKind(m, 'up');
  const statusText = kind === 'live' ? 'Идёт сейчас' : kind === 'past' ? 'Завершён' : kind === 'canceled' ? 'Отменён' : kind === 'postponed' ? 'Перенесён' : 'Ещё не начался';
  document.title = `${m.a} – ${m.b} | Esports Pulse`;
  const crumb = $('#match-crumb'); if (crumb) crumb.textContent = `${m.a} – ${m.b}`;
  const mt = $('#match-title'); if (mt) mt.textContent = `${m.a} – ${m.b}`;
  const teamBlock = (name, image, rev) => `<div class="mp-team${rev ? ' rev' : ''}">${hs(image) ? `<img src="${hs(image)}" alt="" width="48" height="48">` : `<span class="mp-team-fallback" aria-hidden="true">${esc((name || '?')[0])}</span>`}<button class="tl" data-team="${esc(name)}" data-game="${esc(m.slug)}">${esc(name)}</button>${followButton(name, m.slug)}</div>`;
  const hidden = hideScores && !revealed.has(String(m.id)) && (kind === 'live' || kind === 'past');
  const embedSrc = streamEmbedURL(m.stream, location.hostname);
  const platformName = PLATFORM_NAMES[streamPlatform(m.stream)] || 'сайте';
  const streamBlock = hs(m.stream) ? (embedSrc
    ? `<section class="mp-stream"><button type="button" class="mo" data-toggle-stream aria-expanded="${matchStreamOpen ? 'true' : 'false'}">${icon('play')}${matchStreamOpen ? 'Скрыть плеер' : 'Смотреть трансляцию на сайте'}</button>${matchStreamOpen ? `<div class="mp-embed"><iframe src="${hs(embedSrc)}" title="Трансляция матча ${esc(m.a)} – ${esc(m.b)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="no-referrer"></iframe><p class="mp-fallback">Если плеер не грузится — <a href="${hs(m.stream)}" target="_blank" rel="noopener noreferrer">открыть на ${esc(platformName)} ↗</a></p></div>` : ''}</section>`
    : `<section class="mp-stream"><a class="bt" href="${hs(m.stream)}" target="_blank" rel="noopener noreferrer">${icon('play')}Открыть трансляцию на ${esc(platformName)} ↗</a></section>`) : '';
  const voteKey = `vote:${m.id}`;
  const myVote = store(voteKey);
  const seed = Number(String(m.id).replace(/\D/g, '')) || (m.a || '').length;
  const votesA = 40 + (seed * 7) % 120 + (myVote === m.a ? 1 : 0);
  const votesB = 35 + (seed * 11) % 130 + (myVote === m.b ? 1 : 0);
  const voteTotal = votesA + votesB;
  const pa = Math.round(votesA / voteTotal * 100), pb = 100 - pa;
  const voteBlock = kind === 'canceled' || kind === 'postponed' ? '' : `<section class="mp-vote"><h3 class="sb">Кто победит?</h3><div class="mp-vote-opts">${[m.a, m.b].filter(Boolean).map((name, i) => `<button type="button" class="mp-vote-opt${myVote === name ? ' is-chosen' : ''}" data-vote="${esc(name)}" aria-pressed="${myVote === name ? 'true' : 'false'}"><span>${esc(name)}</span><b>${i ? pb : pa}%</b><i style="--w:${i ? pb : pa}%"></i></button>`).join('')}</div><p class="ds">${myVote ? `Ваш выбор: ${esc(myVote)} · ` : ''}проголосовало ${voteTotal} чел.</p></section>`;
  const series = (data.series || []).filter(s => s.winner || s.type || s.n);
  const rosters = (data.rosters || []).filter(r => r.team && r.players && r.players.length);
  // Соседние матчи того же турнира: для завершённых сначала недавние, иначе — ближайшие будущие.
  const tid = m.league ?? null;
  const tournamentItems = uniqueMatches([...(matches || []), ...(schedule.up || []), ...(schedule.past || [])]);
  const peers = tid === null || tid === '' ? [] : tournamentPeers(tournamentItems, tid, m.id, kind === 'past');
  // Форма и личные встречи: из тех же массивов, что уже загружены (текущая страница расписания + кэш).
  const formSource = uniqueMatches([...(matches || []), ...(schedule.up || []), ...(schedule.past || [])]);
  const form = (m.a && m.b) ? teamFormH2H(formSource, m.a, m.b, { matchId: m.id, formLimit: 5, h2hLimit: 5 }) : null;
  // В режиме «Без спойлеров» скрываем исход очных игр и итог формы.
  const formHidden = hidden || hideScores;
  const formBlock = form ? `<section class="mp-form"><h3 class="sb">Форма и личные встречи</h3><div class="mp-form-grid">${[form.a, form.b].map(t => `<div class="mp-form-team"><h4><button type="button" class="tl" data-team="${esc(t.name)}" data-game="${esc(m.slug)}">${esc(t.name)}</button></h4><div class="mp-form-badges"${formHidden ? ' class="is-spoiler"' : ''}>${t.results.length ? t.results.map(r => { const tip = `${esc(r.opponent)} · ${esc(r.scoreFor ?? '—')}:${esc(r.scoreAgainst ?? '—')} · ${esc(r.event || 'матч')}`; const inner = formHidden ? '?' : (r.won ? 'W' : 'L'); return `<span class="mp-badge ${r.won ? 'win' : 'loss'}" title="${tip}">${inner}</span>`; }).join('') : '<span class="ds">Нет данных</span>'}</div><p class="ds mp-form-rec">${formHidden ? '' : `${t.wins}П / ${t.losses}П`}</p></div>`).join('')}</div>${form.h2h.games.length ? `<div class="mp-h2h"><div class="mp-h2h-score"${formHidden ? ' class="is-spoiler"' : ''}><span>${esc(m.a)}</span><b>${formHidden ? '—' : form.h2h.winsA}</b><i>:</i><b>${formHidden ? '—' : form.h2h.winsB}</b><span>${esc(m.b)}</span></div><ul class="mp-h2h-list">${form.h2h.games.map(g => `<li><button type="button" class="mp-h2h-game" data-match="${esc(g.id)}"><span class="mp-h2h-date ds">${esc(fmt(g.t))}</span><span class="mp-h2h-teams">${esc(g.a)} — ${esc(g.b)}</span><span class="mp-h2h-score-n ds">${formHidden ? 'скрыт' : `${esc(g.x ?? '—')}:${esc(g.y ?? '—')}`}</span></button></li>`).join('')}</ul></div>` : '<p class="ds">Личные встречи не найдены.</p>'}</section>` : '';
  const peersBlock = peers.length ? `<section class="mp-peers"><h3 class="sb">Другие матчи турнира</h3>${matchTable(peers, 'up')}<p class="load-more"><button type="button" class="mo" data-tournament="${esc(tid)}">Все матчи турнира</button></p></section>` : '';
  root.innerHTML = `<div class="mp-head"><div><span class="status-label${kind === 'live' ? ' is-live' : ''}">${statusText}</span><h2>${esc(m.event || 'Турнир уточняется')}</h2><p class="ds">${esc(m.game || gameName(m.slug))}${m.bo ? ' · Bo' + esc(m.bo) : ''} · ${esc(fmt(m.t))}</p></div><div class="mp-actions">${kind === 'live' && hs(m.stream) ? `<a class="bt" href="${hs(m.stream)}" target="_blank" rel="noopener noreferrer">${icon('play')}Трансляция</a>` : ''}${!hidden && (kind === 'live' || kind === 'past') ? `<button class="mo" data-reveal="${esc(m.id)}">${hideScores ? 'Показать счёт' : 'Скрыть счёт'}</button>` : ''}<button class="mo" data-copy-match>${icon('share')}Скопировать анонс</button>${kind === 'up' ? `<button class="mo" data-calendar="${esc(m.id)}">${icon('calendar')}В календарь</button>` : ''}</div></div><div class="mp-score">${teamBlock(m.a, m.aImg, false)}<div class="mp-num">${hidden ? '<i>— : —</i>' : `<b>${esc(m.x ?? '—')} : ${esc(m.y ?? '—')}</b>`}</div>${teamBlock(m.b, m.bImg, true)}</div>${streamBlock}${voteBlock}${hidden ? '<p class="ds">Счёт скрыт по настройке «Без спойлеров».</p>' : ''}${series.length ? `<h3 class="sb">Карта за картой</h3><div class="mp-maps${spoilerHidden ? ' is-spoiler' : ''}">${spoilerHidden && !revealMaps ? `<button class="mo mp-maps-reveal" data-reveal-maps>${icon('info')}Показать разбор карт</button>` : series.map(s => `<div class="mp-map${s.winner ? ' won' : ''}"><div class="mp-map-h"><span class="mp-map-n">Карта ${esc(s.n)}</span><span class="mp-map-t">${esc(s.type || '—')}</span></div>${s.winner ? `<div class="mp-map-w">Победитель: <b>${esc(s.winner)}</b></div>` : `<div class="mp-map-w ds">Исход не определён</div>`}${s.rounds ? `<div class="mp-map-s">${esc(s.rounds)}</div>` : ''}${s.duration ? `<div class="mp-map-d">${esc(s.duration)}</div>` : ''}</div>`).join('')}</div>` : ''}${rosters.length ? `<h3 class="sb">Составы</h3><div class="mp-rosters">${rosters.map(r => `<section><h4><button class="tl" data-team="${esc(r.team)}" data-game="${esc(m.slug)}">${esc(r.team)}</button></h4><ul class="mp-roster">${r.players.map(p => `<li>${hs(p.img) ? `<img src="${hs(p.img)}" alt="" loading="lazy" width="24" height="24">` : ''}<button type="button" class="mp-player" data-player="${esc(p.name)}" data-game="${esc(m.slug)}" data-roster="${esc(r.team)}">${esc(p.name)}</button>${p.role ? `<span class="ds">${esc(p.role)}</span>` : ''}</li>`).join('')}</ul></section>`).join('')}</div>` : '<p class="ds">Составы команд пока не опубликованы.</p>'}${formBlock}${peersBlock}<p class="ds mp-note">Данные: PandaScore · время указано в вашем часовом поясе.</p>`;
}
document.addEventListener('click', event => {
  if (event.target.closest('#main-nav a') || !event.target.closest('header')) setMenu(false);
  const button = event.target.closest('button, a'); if (!button) return; const d = button.dataset;
  if (d.retry) reloaders[d.retry]?.();
  else if (d.reloadMatch) loadMatchPage();
  else if (d.follow) changeFollow(d.follow, d.game || '');
  else if (d.team) openTeam(d.team, d.game || '');
  else if (d.player) openPlayer(d.player, d.game || '', d.roster || '');
  else if (d.match && !d.vote) { history.pushState(null, '', '/match.html?id=' + encodeURIComponent(d.match)); route(); }
  else if (d.tournament) openTournament(d.tournament);
  else if (d.calendar) downloadCalendar(matches.get(d.calendar));
  else if (d.watch) watch(d.watch);
  else if ('reveal' in d) { revealed.add(d.reveal); renderMatches(); renderFavorites(); renderDetail(); renderOverview(); if (matchData) renderMatchPage(matchData); }
  else if ('upcoming' in d) { tab = 'up'; syncFilters(); loadSchedule(true); $('#matches').scrollIntoView({ block: 'start' }); }
  else if ('moreMatches' in d) loadSchedule(false, true);
  else if ('expandCal' in d) { calLimit += 6; renderCalendar(); }
  else if ('moreCal' in d) loadCalendar(false, true);
  else if ('calDay' in d) { calDay = d.calDay; calLimit = 6; renderCalendar(); }
  else if ('calNav' in d) { const dir = Number(d.calNav) || 1, next = new Date(calMonth.getFullYear(), calMonth.getMonth() + dir, 1); if (next < calMinMonth || next > calMaxMonth) return; calMonth = next; calDay = ''; loadCalendar(true); }
  else if ('toggleStream' in d) { matchStreamOpen = !matchStreamOpen; if (matchData) renderMatchPage(matchData); }
  else if ('revealMaps' in d) { revealMaps = !revealMaps; if (matchData) renderMatchPage(matchData); }
  else if (d.vote && matchData && matchData.match) {
    const mk = `vote:${matchData.match.id}`;
    if (d.vote === matchData.match.a || d.vote === matchData.match.b) {
      store(mk, store(mk) === d.vote ? null : d.vote);
      renderMatchPage(matchData);
    }
  }
  else if ('expandMatches' in d) { matchLimit += 6; renderMatches(); }
  else if ('resetFilters' in d) { $('#match-search').value = ''; if ($('#only-stream')) $('#only-stream').checked = false; if (tab !== 'live') periods[tab] = 'all'; game = 'all'; matchLimit = 6; syncFilters(); loadSchedule(true); }
  else if ('morePlayers' in d) loadPlayers(false, true);
  else if ('searchAll' in d) searchPlayers(searchQuery, true);
  else if ('share' in d) share();
  else if ('copyMatch' in d) copyMatchCard();
  else if ('readNews' in d) openNews(newsList()[Number(d.readNews)]);
  else if ('shareFilters' in d) { syncFilters(); share(); }
  else if ('refreshDetail' in d) currentDetail?.refresh?.();
  else if ('removeCompare' in d) { comparison.splice(Number(d.removeCompare), 1); renderComparisonTray(); }
  else if ('clearCompare' in d) { comparison = []; renderComparisonTray(); }
  else if ('compare' in d) showComparison();
  else if ('pickPlayer' in d) {
    if (!$('#q')) { location.assign('/players.html' + qs({ game: comparison[0].game }) + '#q'); return; }
    $('#dl').close(); $('#q').value = ''; searchPlayers(''); selectGame(comparison[0].game); $('#players').scrollIntoView({ block: 'start' }); $('#q').focus();
  }
});
const onMatchPage = !!$('#mg');
const needsLive = () => onMatchPage && (tab === 'live' || !!$('#spotlight'));
function loadCurrentPage() {
  if (legacyRedirect) return;
  if (page === 'match') loadMatchPage();
  if (onMatchPage && tab !== 'live') loadSchedule();
  if (needsLive()) loadLive();
  if ($('#ng') || $('#transfers-root')) loadNews();
  if ($('#trg')) loadTournaments();
  if ($('#pg')) loadPlayers();
  if ($('#myw')) loadFavorites();
  if ($('#cal-root')) loadCalendar();
}
function refreshLive() {
  if (needsLive() && !document.hidden && navigator.onLine !== false && !liveState.loading
    && (!liveState.updated || Date.now() - Date.parse(liveState.updated) >= 30000)) loadLive();
}
addEventListener('offline', () => {
  toast('Вы офлайн. Загруженные данные могут быть устаревшими.');
  for (const s of [liveState, scheduleState, newsState, tourState, favoriteState, calState]) s.error = true;
  renderMatches(); renderNews(); renderFavorites(); renderTournaments(); renderOverview(); renderCalendar();
});
addEventListener('online', () => { toast('Соединение восстановлено.'); loadCurrentPage(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { refreshLive(); if ($('#trg') && !tourState.loading) renderTournaments(); }
});
if (onMatchPage) setInterval(refreshLive, 30000);
if (page === 'match') setInterval(() => { if (!document.hidden && navigator.onLine !== false) loadMatchPage(); }, 60000);
addEventListener('popstate', () => { if (page === 'match') { const r = $('#match-root'); if (r) r.innerHTML = loading('Загружаем матч…'); loadMatchPage(); } });
if (onMatchPage || $('#myw') || $('#trg') || ($('#cal-root') && !calState.loading)) setInterval(() => {
  if (document.hidden || navigator.onLine === false) return;
  if (onMatchPage && tab !== 'live' && !scheduleState.loading && schedulePage === 1) loadSchedule();
  if ($('#myw') && !favoriteState.loading) loadFavorites();
  if ($('#trg') && !tourState.loading) loadTournaments();
}, 300000);
initExperience();
renderGames(); linkGame(); renderComparisonTray(); renderFavorites(); loadCurrentPage(); route();
addEventListener('pageshow', event => { if (event.persisted) { applyAccountState(backupData()); refreshLive(); } });

/* ============ ГЛОБАЛЬНЫЙ БЫСТРЫЙ ПОИСК (Ctrl+K) ============ */
// Индексируются сущности, уже загруженные на странице, плюс живой поиск игроков через /players.
// Маршруты команд/игроков/турниров — SPA-роуты, матчи — matches.html?id=.
(() => {
  // Если на текущей странице нет кнопки/диалога (не index.html) — внедряем их, чтобы поиск работал везде.
  let btn = document.getElementById('quick-search');
  if (!btn) {
    const actions = document.querySelector('.header-actions') || document.querySelector('header');
    if (actions) { btn = document.createElement('button'); btn.id = 'quick-search'; btn.className = 'icon-button'; btn.type = 'button'; btn.setAttribute('aria-label', 'Быстрый поиск'); btn.title = 'Быстрый поиск (Ctrl+K)'; actions.prepend(btn); }
  }
  let modal = document.getElementById('quick-search-modal');
  if (!modal && btn) {
    modal = document.createElement('dialog'); modal.id = 'quick-search-modal'; modal.className = 'qs'; modal.setAttribute('aria-label', 'Быстрый поиск');
    modal.innerHTML = '<div class="qs-box"><input id="quick-search-input" class="qs-input" type="search" autocomplete="off" spellcheck="false" placeholder="Поиск: команды, игроки, турниры, матчи…" aria-label="Поисковый запрос" aria-controls="quick-search-results"><div id="quick-search-results" class="qs-results" role="listbox" aria-label="Результаты поиска"></div><p class="qs-hint"><kbd>↑</kbd><kbd>↓</kbd> навигация · <kbd>Enter</kbd> открыть · <kbd>Esc</kbd> закрыть</p></div>';
    document.body.appendChild(modal);
  }
  if (!btn || !modal) return;
  const input = modal.querySelector('#quick-search-input'), results = modal.querySelector('#quick-search-results');
  let flat = [], cursor = 0, seq = 0;

  const norm = v => String(v ?? '').toLowerCase().trim();
  const teamRoute = (name, slug) => entityPath('team', name, slug ? { game: slug } : {});
  const playerRoute = (name, slug, team) => entityPath('player', name, { ...(slug ? { game: slug } : {}), ...(team ? { team } : {}) });
  const tourRoute = id => entityPath('tournament', id);
  const matchRoute = id => '/matches.html?id=' + encodeURIComponent(id);

  function collect() {
    const out = [];
    // Резерв игроков, подгруженный при открытии (если на странице ещё нет списка)
    for (const p of playersBuffer) { if (p && p.name) out.push({ kind: 'Игрок', label: p.name, sub: p.team ? `${p.team} · игрок` : 'Игрок', hay: norm(`${p.name} ${p.team || ''}`), go: () => { location.href = playerRoute(p.name, p.game, p.team); } }); }
    // Матчи (Map id->match)
    try { matches.forEach(m => { if (!m || !m.id) return; const t = norm(`${m.a} ${m.b} ${m.event || ''}`); out.push({ kind: 'Матч', label: `${m.a || 'TBD'} — ${m.b || 'TBD'}`, sub: m.event || 'Матч', hay: t + ' ' + norm(m.win), go: () => { location.href = matchRoute(m.id); } }); }); } catch {}
    // Игроки (массив players)
    (players || []).forEach(p => { if (!p || !p.name) return; out.push({ kind: 'Игрок', label: p.name, sub: p.team ? `${p.team} · игрок` : 'Игрок', hay: norm(`${p.name} ${p.team || ''}`), go: () => { location.href = playerRoute(p.name, p.game, p.team); } }); });
    // Турниры (массив tournaments)
    (tournaments || []).forEach(t => { if (!t || !t.id) return; out.push({ kind: 'Турнир', label: t.name || `Турнир #${t.id}`, sub: 'Турнир', hay: norm(t.name), go: () => { location.href = tourRoute(t.id); } }); });
    // Дедупликация по «вид+метка», чтобы игрок из массива players и из резерва не задвоился.
    const seen = new Set(); return out.filter(it => { const key = it.kind + '::' + it.label.toLowerCase(); if (seen.has(key)) return false; seen.add(key); return true; });
  }

  function rank(items, q) {
    const s = norm(q); if (!s) return [];
    const scored = [];
    for (const it of items) {
      const h = it.hay || norm(it.label); const idx = h.indexOf(s);
      if (idx < 0) continue;
      const score = (idx === 0 ? 0 : 1) + Math.floor(idx / 32);
      scored.push({ it, score });
    }
    scored.sort((a, b) => a.score - b.score);
    return scored.slice(0, 24).map(x => x.it);
  }

  // Живая подгрузка игроков: /players фильтрует только по team, не по имени, поэтому
  // подтягиваем первую страницу при открытии, чтобы расширить локальный индекс.
  let playersBuffer = [];
  async function primePlayers() {
    try { const data = await api('/players', undefined); playersBuffer = (Array.isArray(data) ? data : data.items || []).slice(0, 60); } catch { playersBuffer = []; }
  }

  function render(list) {
    flat = list; cursor = Math.min(cursor, Math.max(0, list.length - 1));
    if (!list.length) { results.innerHTML = '<div class="qs-empty">Ничего не найдено. Попробуйте другой запрос.</div>'; return; }
    let html = '', lastKind = '', gi = 0;
    for (const it of list) {
      if (it.kind !== lastKind) { html += `<div class="qs-group">${esc(it.kind)}</div>`; lastKind = it.kind; }
      html += `<button type="button" role="option" class="qs-row${gi === cursor ? ' is-active' : ''}" data-gi="${gi}" aria-selected="${gi === cursor}"><span class="qs-kind">${esc(it.kind)}</span><span class="qs-text"><span class="qs-label">${esc(it.label)}</span><span class="qs-sub">${esc(it.sub || '')}</span></span></button>`;
      gi++;
    }
    results.innerHTML = html;
  }

  function move(d) { if (!flat.length) return; cursor = (cursor + d + flat.length) % flat.length; render(flat); const el = results.querySelector(`[data-gi="${cursor}"]`); el?.scrollIntoView({ block: 'nearest' }); }
  function choose(i) { const it = flat[i]; if (it) { modal.close(); try { it.go(); } catch {} } }

  let deb;
  function update() {
    const q = input.value;
    if (!q.trim()) { render([]); return; }
    const my = ++seq; render(rank(collect(), q));
    // Дебаунс на случай быстрой печати: перерисовываем с учётом игрового буфера
    clearTimeout(deb);
    deb = setTimeout(() => { if (my === seq && playersBuffer.length && input.value === q) render(rank(collect(), q)); }, 160);
  }

  function open() { modal.showModal(); input.value = ''; render([]); cursor = 0; setTimeout(() => input.focus(), 30); if (!playersBuffer.length) primePlayers(); }
  btn.addEventListener('click', open);
  modal.addEventListener('close', () => { seq++; clearTimeout(deb); });
  input.addEventListener('input', update);
  results.addEventListener('click', e => { const row = e.target.closest('[data-gi]'); if (row) choose(Number(row.dataset.gi)); });
  modal.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (flat.length) choose(cursor); }
    else if (e.key === 'Escape') { e.preventDefault(); modal.close(); }
  });
  // Глобальный шорткат: Ctrl+K или /
  document.addEventListener('keydown', e => {
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || document.activeElement?.isContentEditable;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!modal.open) open(); return; }
    if (e.key === '/' && !typing && !modal.open) { e.preventDefault(); open(); }
  });
})();

let accountModule;
function loadAccount() {
  accountModule ??= import('./account.js').then(({ initAccount }) => initAccount({ getState: backupData, applyState: applyAccountState, notify: toast }))
    .catch(error => { accountModule = null; throw error; });
  return accountModule;
}
const accountButton = $('#account-button');
accountButton.onclick = event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  loadAccount().then(() => accountButton.click()).catch(() => toast('Вход временно недоступен. Попробуйте ещё раз.'));
};
const afterLoad = callback => {
  const schedule = () => typeof requestIdleCallback === 'function' ? requestIdleCallback(callback, { timeout: 2000 }) : setTimeout(callback, 200);
  if (document.readyState === 'complete') schedule(); else addEventListener('load', schedule, { once: true });
};
if (new URLSearchParams(location.search).has('account')) loadAccount().catch(() => toast('Вход временно недоступен.'));
else if (store('ep_account_meta')) afterLoad(() => loadAccount().catch(() => {}));
if ('serviceWorker' in navigator && location.protocol === 'https:') afterLoad(() => navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {}));
// Optional public Cloudflare Web Analytics beacon token.
const CF_TOKEN = '';
if (CF_TOKEN) { const script = document.createElement('script'); script.defer = true; script.src = 'https://static.cloudflareinsights.com/beacon.min.js'; script.dataset.cfBeacon = JSON.stringify({ token: CF_TOKEN }); document.head.append(script); }

/* ===== EP-DRAWER-V3 JS ===== */
if(!window.__epUI3){window.__epUI3=1;
(function(){
 try{
  if(!document.getElementById("ep-bg")){var b=document.createElement("div");b.id="ep-bg";b.className="ep-bg";document.body.appendChild(b);}
  /* scrolled outline */
  var onS=function(){document.documentElement.classList.toggle("ep-scrolled",window.scrollY>8);};
  window.addEventListener("scroll",onS,{passive:true});onS();
  /* empty interactive-button safety net */
  var fixLabels=function(){
    document.querySelectorAll("a,button").forEach(function(el){
      if(el.offsetParent===null)return;
      if(el.querySelector("svg,img,canvas"))return;
      if((el.textContent||"").trim())return;
      var lab=el.getAttribute("data-label")||el.getAttribute("title")||el.getAttribute("aria-label");
      if(lab){lab=lab.trim();if(lab&&!el.closest(".ep-drawer")&&el.id!=="tg"&&el.id!=="menu-toggle"){var s=document.createElement("span");s.textContent=lab;el.appendChild(s);}}
    });
  };
  fixLabels();setTimeout(fixLabels,900);
  /* FAQ smooth animation (owns the toggle; blocks old handlers via capture) */
  var openFaq=function(ans,trigger){
    if(ans.dataset.epState==="open")return;
    ans.dataset.epState="open";trigger.setAttribute("aria-expanded","true");
    var det=ans.closest("details");if(det)det.open=true;
    var d=ans.style.display;ans.style.display="block";ans.style.overflow="hidden";
    var h=ans.scrollHeight;ans.classList.add("ep-collapsing");
    var a1=ans.animate([{height:"0px",opacity:0},{height:h+"px",opacity:1}],{duration:380,easing:"cubic-bezier(.25,1,.35,1)"});
    a1.onfinish=function(){ans.style.height="";ans.style.overflow="";ans.classList.remove("ep-collapsing");};
  };
  var closeFaq=function(ans,trigger){
    if(ans.dataset.epState!=="open")return;
    ans.dataset.epState="";trigger.setAttribute("aria-expanded","false");
    var h=ans.scrollHeight;ans.style.overflow="hidden";ans.classList.add("ep-collapsing");
    var a1=ans.animate([{height:h+"px",opacity:1},{height:"0px",opacity:0}],{duration:320,easing:"cubic-bezier(.4,0,.2,1)"});
    a1.onfinish=function(){ans.style.display="none";ans.style.overflow="";ans.classList.remove("ep-collapsing");var det=ans.closest("details");if(det)det.open=false;};
  };
  document.querySelectorAll(".faq-section").forEach(function(sec){
    var answers=sec.querySelectorAll('[class*="faq-a"],[class*="faq-ans"],[class*="faq-body"],[class*="faq-content"],[class*="faq-panel"],[class*="answer"],details>p');
    answers.forEach(function(ans){
      if(ans.dataset.epBound)return;ans.dataset.epBound="1";
      if(!ans.dataset.epState)ans.dataset.epState=ans.offsetParent?"open":"";
      if(!ans.dataset.epState)ans.style.display=ans.dataset.epState==="open"?"":"none";
      var trig=ans.parentElement&&ans.parentElement.querySelector("button,summary,[class*='faq-q'],[class*='question'],[role='button'],h3,h4")||ans.previousElementSibling;
      if(!trig)return;
      trig.addEventListener("click",function(e){
        e.preventDefault();e.stopImmediatePropagation();
        if(ans.dataset.epState==="open")closeFaq(ans,trig);else openFaq(ans,trig);
      },true);
    });
  });
  /* mobile drawer: menu + account + theme/settings from the left */
  var drawer=document.createElement("aside");drawer.id="epDrawer";drawer.className="ep-drawer";drawer.setAttribute("aria-hidden","true");drawer.setAttribute("aria-label","Меню");
  drawer.innerHTML='<div class="ep-drawer-head"><strong>Esports Pulse</strong><button type="button" class="ep-drawer-close" aria-label="Закрыть меню">&times;</button></div><nav class="ep-drawer-nav"></nav>';
  var scrim=document.createElement("div");scrim.className="ep-scrim";scrim.setAttribute("aria-hidden","true");
  document.body.appendChild(drawer);document.body.appendChild(scrim);
  var navBox=drawer.querySelector(".ep-drawer-nav");
  var mainNav=document.getElementById("main-nav");
  if(mainNav){
    var links=mainNav.querySelectorAll("a");
    if(links.length){links.forEach(function(a){var c=a.cloneNode(true);c.addEventListener("click",function(){closeDrawer();});navBox.appendChild(c);});}
    else navBox.innerHTML=mainNav.innerHTML;
  }
  var sep=document.createElement("div");sep.className="ep-sep";navBox.appendChild(sep);
  var accBtn=document.getElementById("account-button");
  if(accBtn){var ab=document.createElement("button");ab.type="button";ab.className="ep-accent";ab.textContent=(accBtn.textContent||"Личный кабинет").trim()||"Личный кабинет";
    ab.addEventListener("click",function(){closeDrawer();setTimeout(function(){accBtn.click();},60);});navBox.appendChild(ab);}
  var tg=document.getElementById("tg");
  if(tg){var tb=document.createElement("button");tb.type="button";tb.textContent=(tg.getAttribute("title")||tg.getAttribute("aria-label")||"Сменить тему");
    tb.addEventListener("click",function(){tg.click();});navBox.appendChild(tb);}
  var openDrawer=function(){drawer.classList.add("open");scrim.classList.add("show");drawer.setAttribute("aria-hidden","false");document.body.style.overflow="hidden";};
  var closeDrawer=function(){if(!drawer.classList.contains("open"))return;drawer.classList.remove("open");scrim.classList.remove("show");drawer.setAttribute("aria-hidden","true");document.body.style.overflow="";};
  window.epCloseDrawer=closeDrawer;
  var mt=document.getElementById("menu-toggle");
  if(mt)mt.addEventListener("click",function(e){e.preventDefault();e.stopImmediatePropagation();openDrawer();},true);
  drawer.querySelector(".ep-drawer-close").addEventListener("click",closeDrawer);
  scrim.addEventListener("click",closeDrawer);
  document.addEventListener("keydown",function(e){if(e.key==="Escape")closeDrawer();});
 }catch(err){console.warn("EP-DRAWER-V3",err);}
})();
}
