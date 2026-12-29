// UI-контроллер страницы «Мой рейтинг» (rating.html).
// Вся математика — в rating-core.js (чистые функции, покрыты тестами);
// этот файл отвечает только за DOM: Discipline-tabs, автопоиск,
// ручной калькулятор, карточку-паспорт, localStorage и шеринг.
import {
  RATING_GAMES, GAME_LABELS, MODES, RANKS, RATING_TIERS,
  computeRating, tierFor, encodeState, decodeState, shareLink, stateFromQuery,
  dotaMedal, faceitLevelFromElo,
} from './rating-core.js';

const STORE_KEY = 'ep-rating-v1';
const FETCH_TIMEOUT_MS = 8000;

// ---------- Состояние страницы ----------

const app = {
  game: 'csgo',
  values: {},    // { [modeKey]: значение режима } — то, что отдаётся в computeRating
  nickname: '',  // ник/имя игрока для паспорта
  fromLink: false,
};

// ---------- localStorage ----------

function loadStore() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch { return {}; }
}

function saveStore() {
  try {
    const prev = loadStore();
    const all = prev.values && typeof prev.values === 'object' ? prev.values : {};
    all[app.game] = app.values;
    localStorage.setItem(STORE_KEY, JSON.stringify({
      game: app.game, values: all, nickname: app.nickname,
    }));
  } catch { /* приватный режим / переполнение — не критично */ }
}

// ---------- Утилиты ----------

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function fmtScore(score) {
  if (score == null) return '—';
  const rounded = Math.round(score * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function medalLabel(medal) {
  if (!medal) return '';
  return medal.medal + (medal.medal === 'Immortal' ? '' : ' ' + medal.stars);
}

// Состояние из query-параметра чищим до валидных ключей режимов игры.
function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const game = RATING_GAMES.includes(raw.game) ? raw.game : null;
  if (!game) return null;
  const allowed = new Set(MODES[game].map((m) => m.key));
  const values = {};
  const src = raw.values && typeof raw.values === 'object' ? raw.values : {};
  for (const key of Object.keys(src)) {
    if (!allowed.has(key)) continue;
    const v = src[key];
    if (v && typeof v === 'object') values[key] = { ...v };
  }
  return { game, values, nickname: typeof raw.nickname === 'string' ? raw.nickname.slice(0, 64) : '' };
}

// ---------- Автопоиск ----------

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

// Dota 2: SteamID64 → OpenDota /api/players/<id> → MMR + rank_tier.
async function searchDota(query, setStatus) {
  const trimmed = String(query || '').trim();
  if (!trimmed) { setStatus('Введите SteamID64 (например 76561198000000000).', 'error'); return; }
  const numeric = trimmed.replace(/^https?:\/\/steamcommunity\.com\/profiles\/\d+\//, '');
  if (!/^\d{16,17}$/.test(numeric)) {
    setStatus('Нужен SteamID64 (число из 17 цифр) или ссылка на профиль Steam. Поиск по нику OpenDota не отдаёт без ключа.', 'error');
    return;
  }
  setStatus('Ищем профиль в OpenDota…', 'info');
  try {
    const data = await fetchJson('https://api.opendota.com/api/players/' + numeric);
    const profile = (data && data.profile) || {};
    const mmr = data && data.solo_competitive_rank != null ? num(data.solo_competitive_rank) : null;
    const rankTier = data && data.rank_tier != null ? num(data.rank_tier) : null;
    const hasMedal = rankTier != null && rankTier >= 11 && rankTier <= 89;
    if (mmr == null && !hasMedal) {
      setStatus('Профиль найден, но рейтинг не опубликован (скрыт в настройках Steam). Заполните MMR вручную.', 'error');
      return;
    }
    app.nickname = profile.personaname || profile.name || app.nickname;
    const mmValue = {};
    if (mmr != null) mmValue.mmr = mmr;
    if (hasMedal) mmValue.rankTier = rankTier;
    app.values.mm = mmValue;
    const medal = rankTier != null ? dotaMedal(rankTier) : null;
    setStatus(
      'Найдено: ' + (profile.personaname || numeric)
        + (mmr != null ? ' · MMR ' + mmr : '')
        + (medal ? ' · ' + medalLabel(medal) : '')
        + ' — режим «Ranked MMR» заполнен.',
      'ok',
    );
  } catch (e) {
    setStatus('OpenDota не ответила (' + (e && e.message || 'ошибка') + '). Попробуйте позже или заполните вручную.', 'error');
  }
}

// CS2: открытого API уровня FACEIT без ключа нет — даём честный фолбэк-гайд.
function searchCs2(query, setStatus) {
  const trimmed = String(query || '').trim();
  setStatus(
    'FACEIT не отдаёт данные о игроке без API-ключа, а Steam не хранит рейтинг CS2. '
      + 'Откройте профиль FACEIT/Steam и перенесите уровень или ELO в калькулятор ниже'
      + (trimmed ? ' (запрос «' + trimmed + '» учтён в поле ниже).' : '.'),
    'info',
  );
}

function handleSearch(statusEl) {
  const input = statusEl.closest('.rating-search').querySelector('input');
  if (app.game === 'dota2') searchDota(input.value, (msg, kind) => renderStatus(statusEl, msg, kind));
  else searchCs2(input.value, (msg, kind) => renderStatus(statusEl, msg, kind));
}

function renderStatus(statusEl, message, kind) {
  statusEl.textContent = message || '';
  statusEl.className = 'rating-status' + (kind ? ' is-' + kind : '');
}

// ---------- Ручной калькулятор ----------

function modeControl(mode) {
  const value = app.values[mode.key] || null;
  const wrap = el('div', 'rating-mode' + (value ? ' is-filled' : ''));
  const head = el('div', 'rating-mode-head');
  head.appendChild(el('span', 'rating-mode-label', mode.label));
  head.appendChild(el('span', 'rating-mode-weight', Math.round(mode.weight * 100) + '%'));
  wrap.appendChild(head);
  const body = el('div', 'rating-mode-body');

  const setValue = (patch) => {
    const empty = Object.entries(patch).every(([, v]) => v == null || v === '');
    if (empty) delete app.values[mode.key];
    else app.values[mode.key] = { ...(app.values[mode.key] || {}), ...patch };
    saveStore();
    renderCard();
  };

  switch (mode.kind) {
    case 'faceit': {
      const levelSel = el('select', 'rating-input');
      levelSel.appendChild(el('option', null, '— уровень FACEIT —')).value = '';
      for (let i = 1; i <= 10; i += 1) levelSel.appendChild(el('option', null, 'Level ' + i)).value = String(i);
      if (value && value.level) levelSel.value = String(value.level);
      const eloInput = el('input', 'rating-input', '');
      eloInput.type = 'number'; eloInput.min = '0'; eloInput.max = '20000'; eloInput.step = '100';
      eloInput.placeholder = 'или ELO (1000–2500+)';
      if (value && value.elo != null) eloInput.value = String(value.elo);
      const hint = el('div', 'rating-mode-hint', '');
      const apply = () => {
        const level = levelSel.value ? num(levelSel.value) : null;
        const elo = eloInput.value ? num(eloInput.value) : null;
        if (level != null) setValue({ level, elo: elo != null ? elo : null });
        else if (elo != null) setValue({ level: null, elo });
        else setValue({ level: null, elo: null });
        const lvl = level != null ? level : (elo != null ? Math.round((faceitLevelFromElo(elo) || 0) * 10) / 10 : null);
        hint.textContent = lvl ? 'Эквивалент: Level ' + lvl : '';
      };
      levelSel.addEventListener('change', apply);
      eloInput.addEventListener('input', apply);
      body.append(levelSel, eloInput, hint);
      if (value && (value.level || value.elo != null)) apply();
      break;
    }
    case 'rating': {
      const range = el('input', 'rating-range');
      range.type = 'range'; range.min = '0'; range.max = '25000'; range.step = '100';
      range.value = String(value && value.rating != null ? value.rating : 0);
      const out = el('output', 'rating-mode-value', value && value.rating != null ? String(value.rating) : '0');
      range.addEventListener('input', () => {
        out.textContent = range.value;
        setValue({ rating: num(range.value) > 0 ? num(range.value) : null });
      });
      body.append(range, out);
      break;
    }
    case 'ladder':
    case 'valorant-comp':
    case 'lol':
    case 'rl-ladder': {
      const list = RANKS[mode.ladder] || RANKS[app.game] || [];
      const sel = el('select', 'rating-input');
      sel.appendChild(el('option', null, '— звание —')).value = '';
      list.forEach((name, i) => sel.appendChild(el('option', null, name)).value = String(i));
      if (value && value.rank != null) sel.value = String(value.rank);
      const intraKey = mode.kind === 'valorant-comp' ? 'rr'
        : mode.kind === 'lol' ? 'lp'
        : mode.kind === 'rl-ladder' ? 'mmr' : 'intra';
      const intraLabel = { rr: 'RR', lp: 'LP', mmr: 'MMR', intra: 'Прогресс' }[intraKey];
      const range = el('input', 'rating-range');
      range.type = 'range'; range.min = '0'; range.max = '100'; range.step = '1';
      range.value = String(value && value[intraKey] != null ? value[intraKey] : 0);
      const out = el('output', 'rating-mode-value', intraLabel + ': ' + (value && value[intraKey] != null ? value[intraKey] : 0));
      const apply = () => {
        const rank = sel.value === '' ? null : num(sel.value);
        const intra = num(range.value);
        setValue({ rank, [intraKey]: intra });
        out.textContent = intraLabel + ': ' + range.value + (sel.value === '' ? ' · выберите звание' : '');
      };
      sel.addEventListener('change', apply);
      range.addEventListener('input', apply);
      body.append(sel, range, out);
      if (value && value.rank != null) apply();
      break;
    }
    case 'dota-mmr': {
      const mmrInput = el('input', 'rating-input');
      mmrInput.type = 'number'; mmrInput.min = '0'; mmrInput.max = '20000'; mmrInput.step = '50';
      mmrInput.placeholder = 'MMR (необязательно)';
      if (value && value.mmr != null) mmrInput.value = String(value.mmr);
      const tierInput = el('input', 'rating-input');
      tierInput.type = 'number'; tierInput.min = '11'; tierInput.max = '89'; tierInput.step = '1';
      tierInput.placeholder = 'rank_tier 11–89 (Herald 11 → Immortal 80+)';
      if (value && value.rankTier != null) tierInput.value = String(value.rankTier);
      const hint = el('div', 'rating-mode-hint', '');
      const apply = () => {
        const mmr = num(mmrInput.value);
        const rankTier = num(tierInput.value);
        if (mmr != null) setValue({ mmr, rankTier: rankTier != null ? rankTier : null });
        else if (rankTier != null) setValue({ mmr: null, rankTier });
        else setValue({ mmr: null, rankTier: null });
        const medal = rankTier != null ? dotaMedal(rankTier) : null;
        hint.textContent = medal ? 'Медаль: ' + medalLabel(medal) : '';
      };
      mmrInput.addEventListener('input', apply);
      tierInput.addEventListener('input', apply);
      body.append(mmrInput, tierInput, hint);
      if (value && (value.mmr != null || value.rankTier != null)) apply();
      break;
    }
    case 'impact': {
      const kda = el('input', 'rating-input');
      kda.type = 'number'; kda.min = '0'; kda.max = '30'; kda.step = '0.1';
      kda.placeholder = 'KDA (0–30)';
      if (value && value.kda != null) kda.value = String(value.kda);
      const gpm = el('input', 'rating-input');
      gpm.type = 'number'; gpm.min = '0'; gpm.max = '1200'; gpm.step = '10';
      gpm.placeholder = 'GPM (0–1200)';
      if (value && value.gpm != null) gpm.value = String(value.gpm);
      const apply = () => {
        const k = num(kda.value); const g = num(gpm.value);
        if (k == null && g == null) { setValue({ kda: null, gpm: null }); return; }
        setValue({ kda: k, gpm: g });
      };
      kda.addEventListener('input', apply);
      gpm.addEventListener('input', apply);
      body.append(kda, gpm);
      break;
    }
    case 'kd': {
      const kd = el('input', 'rating-input');
      kd.type = 'number'; kd.min = '0'; kd.max = '10'; kd.step = '0.05';
      kd.placeholder = 'K/D (2.0 — потолок)';
      if (value && value.kd != null) kd.value = String(value.kd);
      kd.addEventListener('input', () => setValue({ kd: kd.value ? num(kd.value) : null }));
      body.appendChild(kd);
      break;
    }
    case 'direct':
    default: {
      const range = el('input', 'rating-range');
      range.type = 'range'; range.min = '0'; range.max = '100'; range.step = '1';
      range.value = String(value && value.score != null ? value.score : 0);
      const out = el('output', 'rating-mode-value', String(value && value.score != null ? value.score : 0));
      range.addEventListener('input', () => {
        out.textContent = range.value;
        setValue({ score: num(range.value) });
      });
      body.append(range, out);
      break;
    }
  }
  wrap.appendChild(body);
  return wrap;
}

// ---------- Карточка-паспорт ----------

function renderCard(result, cardEl) {
  cardEl.textContent = '';
  const tier = result.tier || { key: 'bronze', label: 'Bronze' };
  const card = el('div', 'rating-passport');

  const top = el('div', 'rating-passport-top');
  top.appendChild(el('div', 'rating-passport-name', app.nickname || 'Без имени'));
  top.appendChild(el('div', 'rating-passport-game', GAME_LABELS[app.game] || app.game));
  card.appendChild(top);

  const badge = el('div', 'rating-badge is-' + tier.key);
  const scoreNode = el('div', 'rating-badge-score', result.score == null ? '—' : fmtScore(result.score));
  badge.appendChild(scoreNode);
  badge.appendChild(el('div', 'rating-badge-scale', 'из 100'));
  card.appendChild(badge);

  const tierLine = el('div', 'rating-tier');
  tierLine.appendChild(el('span', 'rating-tier-chip is-' + tier.key, tier.label));
  tierLine.appendChild(el('span', 'rating-tier-meta',
    result.score == null ? 'заполните хотя бы один режим'
      : result.manualOnly ? 'предварительная оценка: только ручные режимы'
      : result.filled + ' из ' + result.total + ' режимов заполнено'));
  card.appendChild(tierLine);

  const bars = el('div', 'rating-bars');
  for (const row of result.modes) {
    const bar = el('div', 'rating-bar' + (row.present ? ' is-filled' : ''));
    const head = el('div', 'rating-bar-head');
    head.appendChild(el('span', null, row.label));
    head.appendChild(el('span', 'rating-bar-score', row.present ? fmtScore(row.score) : '—'));
    bar.appendChild(head);
    const track = el('div', 'rating-bar-track');
    const fill = el('div', 'rating-bar-fill is-' + tier.key);
    fill.style.width = (row.present ? Math.max(2, Math.round(row.score)) : 0) + '%';
    track.appendChild(fill);
    bar.appendChild(track);
    bars.appendChild(bar);
  }
  card.appendChild(bars);

  const actions = el('div', 'rating-actions');
  const shareBtn = el('button', 'btn btn-primary rating-share', 'Поделиться рейтингом');
  shareBtn.type = 'button';
  shareBtn.addEventListener('click', () => shareRating(cardEl));
  actions.appendChild(shareBtn);
  const resetBtn = el('button', 'btn rating-reset', 'Сбросить');
  resetBtn.type = 'button';
  resetBtn.addEventListener('click', () => {
    app.values = {};
    saveStore();
    renderModes();
    renderCard(computeRating(app.game, app.values), cardEl);
  });
  actions.appendChild(resetBtn);
  actions.appendChild(el('p', 'rating-share-note', ''));
  card.appendChild(actions);

  cardEl.appendChild(card);
}

// ---------- Шеринг ----------

async function shareRating(cardEl) {
  const base = location.origin && location.origin !== 'null'
    ? location.origin + location.pathname
    : location.href.split('?')[0];
  const url = shareLink(base, { game: app.game, values: app.values, nickname: app.nickname });
  const summary = 'Мой рейтинг Esports Pulse: ' + (app.nickname || 'игрок') + ' · '
    + (GAME_LABELS[app.game] || app.game) + ' · ' + fmtScore((computeRating(app.game, app.values) || {}).score) + '/100';
  let message = 'Скопируйте ссылку:';
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Esports Pulse — мой рейтинг', text: summary, url });
      message = 'Ссылка отправлена.';
    } else if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
      message = 'Ссылка скопирована в буфер обмена.';
    } else {
      window.prompt('Скопируйте ссылку вручную:', url);
      message = 'Ссылка в поле выше.';
    }
  } catch (e) {
    if (e && e.name !== 'AbortError') window.prompt('Скопируйте ссылку:', url);
  }
  const note = cardEl.querySelector('.rating-share-note');
  if (note) note.textContent = message;
}

// ---------- Рендер страницы ----------

let rootEl = null;
let statusEl = null;
let cardEl = null;

function renderTabs(tabsEl) {
  tabsEl.textContent = '';
  for (const game of RATING_GAMES) {
    const btn = el('button', 'rating-tab' + (game === app.game ? ' is-active' : ''), GAME_LABELS[game] || game);
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', game === app.game ? 'true' : 'false');
    btn.addEventListener('click', () => {
      if (app.game === game) return;
      app.game = game;
      app.values = (loadStore().values || {})[game] || {};
      saveStore();
      renderTabs(tabsEl);
      renderSearch();
      renderModes();
      renderCard(computeRating(app.game, app.values), cardEl);
    });
    tabsEl.appendChild(btn);
  }
}

function renderSearch() {
  statusEl.textContent = '';
  statusEl.className = 'rating-status';
  const input = statusEl.closest('.rating-search').querySelector('input');
  if (app.game === 'dota2') {
    input.placeholder = 'SteamID64 или ссылка на профиль Steam';
    statusEl.closest('.rating-search').querySelector('.rating-search-hint').textContent =
      'Автопоиск через OpenDota: введите SteamID64 — MMR и медаль подставятся автоматически.';
  } else if (app.game === 'csgo') {
    input.placeholder = 'Ник FACEIT (для справки)';
    statusEl.closest('.rating-search').querySelector('.rating-search-hint').textContent =
      'FACEIT не отдаёт профиль без API-ключа — откройте свой профиль и перенесите Level/ELO в калькулятор.';
  } else {
    input.placeholder = 'Ник (для справки)';
    statusEl.closest('.rating-search').querySelector('.rating-search-hint').textContent =
      'Публичного API для этой дисциплины нет — заполните режимы в калькуляторе ниже.';
  }
}

function renderModes() {
  const modesWrap = rootEl.querySelector('.rating-modes');
  modesWrap.textContent = '';
  for (const mode of MODES[app.game]) {
    modesWrap.appendChild(modeControl(mode));
  }
}

export function initRatingPage(root) {
  rootEl = root;
  root.textContent = '';

  const layout = el('div', 'rating-layout');

  const main = el('div', 'rating-main');
  const tabs = el('div', 'rating-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Дисциплина');
  main.appendChild(tabs);

  const search = el('div', 'rating-search');
  const input = el('input', 'rating-input rating-search-input');
  input.type = 'text';
  input.autocomplete = 'off';
  const btn = el('button', 'btn rating-search-btn', 'Найти');
  btn.type = 'button';
  btn.addEventListener('click', () => handleSearch(statusEl));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') handleSearch(statusEl); });
  statusEl = el('div', 'rating-status');
  statusEl.setAttribute('aria-live', 'polite');
  const hint = el('div', 'rating-search-hint');
  search.append(input, btn, hint, statusEl);
  main.appendChild(search);

  const modesTitle = el('h2', 'rating-modes-title', 'Ручной калькулятор');
  const modes = el('div', 'rating-modes');
  main.append(modesTitle, modes);

  const aside = el('aside', 'rating-aside');
  cardEl = el('div', 'rating-card');
  aside.appendChild(el('h2', 'rating-card-title', 'Карточка игрока'));
  aside.appendChild(cardEl);
  aside.appendChild(el('div', 'rating-share-note', ''));

  layout.append(main, aside);
  root.appendChild(layout);

  // 1) состояние из ссылки «Поделиться», 2) иначе — из localStorage.
  const fromQuery = sanitizeState(stateFromQuery(location.search));
  const stored = loadStore();
  if (fromQuery) {
    app.game = fromQuery.game;
    app.values = fromQuery.values;
    app.nickname = fromQuery.nickname;
    app.fromLink = true;
  } else if (RATING_GAMES.includes(stored.game)) {
    app.game = stored.game;
    app.values = (stored.values || {})[stored.game] || {};
    app.nickname = typeof stored.nickname === 'string' ? stored.nickname : '';
  }

  renderTabs(tabs);
  renderSearch();
  renderModes();
  renderCard(computeRating(app.game, app.values), cardEl);
}

// Автозапуск на rating.html (контейнер #rating-app создаёт generate-pages.mjs).
if (typeof document !== 'undefined') {
  const boot = () => {
    const root = document.getElementById('rating-app');
    if (root) initRatingPage(root);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}
