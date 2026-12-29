/* Esports Pulse — Global Quick Search (Ctrl+K). Standalone module: works on EVERY page,
   including static ones (about/privacy/guides), without app.js. app.js can pass a live
   data provider via EPQuickSearch.init({ getLive }); server search (/api/search) covers
   players + teams everywhere. */
(function () {
  'use strict';
  if (window.EPQuickSearch) return;

  var mounted = false, inited = false;
  var dlg = null, input = null, results = null;
  var getLive = null;
  var flat = [], cursor = 0, seq = 0, debounceTimer = 0;
  var serverCache = new Map();

  var SEARCH_SVG = '<svg class="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>';

  var GROUPS = [
    { key: 'team', label: 'Команды' },
    { key: 'player', label: 'Игроки' },
    { key: 'tournament', label: 'Турниры' },
    { key: 'match', label: 'Матчи' }
  ];

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(v) { return String(v == null ? '' : v).toLowerCase().trim(); }

  function gameParam() {
    try {
      var g = new URLSearchParams(location.search).get('game');
      return g && /^[a-z0-9-]{2,20}$/i.test(g) && g !== 'all' ? g.toLowerCase() : '';
    } catch (e) { return ''; }
  }

  function ensureMounted() {
    if (mounted) return true;
    var btn = document.getElementById('quick-search');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'quick-search';
      btn.type = 'button';
      btn.className = 'icon-button';
      btn.setAttribute('aria-label', 'Быстрый поиск');
      btn.title = 'Быстрый поиск (Ctrl+K)';
      var host = document.querySelector('.header-actions') || document.querySelector('header');
      if (!host) return false;
      host.insertBefore(btn, host.firstChild);
    }
    if (!btn.querySelector('svg')) btn.innerHTML = SEARCH_SVG;

    dlg = document.getElementById('quick-search-modal');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'quick-search-modal';
      dlg.className = 'qs';
      dlg.setAttribute('aria-label', 'Быстрый поиск');
      dlg.innerHTML =
        '<div class="qs-box">' +
        '<input id="quick-search-input" class="qs-input" type="search" autocomplete="off" spellcheck="false" placeholder="Игроки, команды, турниры, матчи…" aria-label="Поисковый запрос" aria-controls="quick-search-results">' +
        '<div id="quick-search-results" class="qs-results" role="listbox" aria-label="Результаты поиска"></div>' +
        '<p class="qs-hint"><kbd>↑</kbd><kbd>↓</kbd> навигация · <kbd>Enter</kbd> открыть · <kbd>Esc</kbd> закрыть</p>' +
        '</div>';
      document.body.appendChild(dlg);
    }
    input = dlg.querySelector('#quick-search-input');
    results = dlg.querySelector('#quick-search-results');
    if (!input || !results) return false;

    mounted = true;
    bind(btn);
    return true;
  }

  function bind(btn) {
    btn.addEventListener('click', open);

    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        open();
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var t = e.target;
        var tag = t && t.tagName ? t.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable)) return;
        e.preventDefault();
        open();
      }
    });

    dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });

    input.addEventListener('input', function () {
      clearTimeout(debounceTimer);
      var q = input.value.trim();
      debounceTimer = setTimeout(function () { runQuery(q); }, 200);
    });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        var item = flat[cursor];
        if (item) go(item);
      }
    });
  }

  function open() {
    if (!mounted && !ensureMounted()) return;
    if (dlg.open) return;
    try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
    input.value = '';
    flat = []; cursor = 0; seq++;
    renderHint();
    input.focus();
  }

  function close() {
    if (!dlg) return;
    seq++;
    if (dlg.open) dlg.close(); else dlg.removeAttribute('open');
  }

  function move(delta) {
    if (!flat.length) return;
    cursor = (cursor + delta + flat.length) % flat.length;
    var rows = results.querySelectorAll('.qs-row');
    for (var i = 0; i < rows.length; i++) {
      var on = i === cursor;
      rows[i].classList.toggle('active', on);
      rows[i].setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) rows[i].scrollIntoView({ block: 'nearest' });
    }
  }

  function go(item) {
    close();
    if (window.EP_SP_NAV) {
      try { history.pushState(null, '', item.href); } catch (e) { location.href = item.href; }
      window.dispatchEvent(new CustomEvent('ep:navigate', { detail: { href: item.href } }));
    } else {
      location.href = item.href;
    }
  }

  function renderHint() {
    results.innerHTML = '<p class="qs-empty">Введите минимум 2 символа — найдём игрока, команду, турнир или матч.</p>';
  }

  function renderEmpty() {
    results.innerHTML = '<p class="qs-empty">Ничего не найдено. Попробуйте другой запрос.</p>';
  }

  function rowHtml(item, idx) {
    return '<button type="button" class="qs-row' + (idx === cursor ? ' active' : '') + '" data-idx="' + idx + '" role="option" aria-selected="' + (idx === cursor ? 'true' : 'false') + '">' +
      '<span class="qs-kind">' + esc(item.kindLabel) + '</span>' +
      '<span class="qs-text"><b>' + esc(item.title) + '</b>' + (item.sub ? '<span class="qs-sub">' + esc(item.sub) + '</span>' : '') + '</span>' +
      '</button>';
  }

  function render() {
    // flat уже наполнен через push() — здесь только отрисовка.
    if (!flat.length) { renderEmpty(); return; }
    var html = '';
    GROUPS.forEach(function (g) {
      var items = flat.filter(function (it) { return it.group === g.key; });
      if (!items.length) return;
      html += '<p class="qs-group">' + esc(g.label) + '</p>';
      items.forEach(function (it) {
        html += rowHtml(it, flat.indexOf(it));
      });
    });
    results.innerHTML = html;
    var rows = results.querySelectorAll('.qs-row');
    for (var i = 0; i < rows.length; i++) {
      rows[i].addEventListener('click', function () {
        var it = flat[Number(this.getAttribute('data-idx'))];
        if (it) go(it);
      });
      rows[i].addEventListener('mousemove', function () {
        var idx = Number(this.getAttribute('data-idx'));
        if (idx !== cursor) { cursor = idx; move(0); }
      });
    }
  }

  function push(items) {
    items.forEach(function (it) { if (it && it.title) flat.push(it); });
  }

  function localItems(q) {
    var out = [];
    if (typeof getLive !== 'function') return out;
    var data = null;
    try { data = getLive() || {}; } catch (e) { return out; }
    var g = gameParam();

    // Команды собираем локально: из data.teams (если провайдер их отдаёт) и из пар
    // участников матчей — чтобы «Spirit», «NAVI», «FURIA» сразу попадали в группу
    // «Команды» ещё до ответа сервера.
    var teamsSeen = {};
    function addTeam(name, slug, gameName) {
      var nm = String(name || '').trim();
      if (!/[a-zа-яё0-9]/i.test(nm)) return; // отбрасываем мусор типа "^-^"
      var key = norm(nm);
      if (key.length < 2 || teamsSeen[key]) return;
      if (g && slug && norm(slug) !== g) return;
      teamsSeen[key] = true;
      out.push({
        group: 'team', kindLabel: 'Команда',
        title: nm,
        sub: gameName || '',
        href: '/team/' + encodeURIComponent(nm) + (slug ? '?game=' + encodeURIComponent(slug) : '')
      });
    }

    var teamsArr = Array.isArray(data.teams) ? data.teams : [];
    teamsArr.forEach(function (t) {
      if (!t || !t.name || norm(t.name).indexOf(q) < 0) return;
      addTeam(t.name, t.slug || t.game, t.gameName || t.game || '');
    });

    var matches = Array.isArray(data.matches) ? data.matches : [];
    matches.forEach(function (m) {
      if (!m || !m.a || !m.b) return;
      if (g && m.slug && norm(m.slug) !== g) return;
      var hay = norm(m.a) + ' ' + norm(m.b) + ' ' + norm(m.event);
      if (hay.indexOf(q) < 0) return;
      var score = m.win != null ? String(m.win) : '';
      out.push({
        group: 'match', kindLabel: 'Матч',
        title: m.a + ' — ' + m.b,
        sub: (m.event || 'Турнир уточняется') + (score ? ' · ' + score : ''),
        href: '/matches.html?id=' + encodeURIComponent(m.id || '')
      });
      addTeam(m.a, m.slug, m.game);
      addTeam(m.b, m.slug, m.game);
    });

    var players = Array.isArray(data.players) ? data.players : [];
    players.forEach(function (p) {
      if (!p || !p.name) return;
      var hay = norm(p.name) + ' ' + norm(p.team);
      if (hay.indexOf(q) < 0) return;
      if (g && p.game && norm(p.game) !== g) return;
      var qParams = [];
      if (p.game) qParams.push('game=' + encodeURIComponent(p.game));
      if (p.team) qParams.push('team=' + encodeURIComponent(p.team));
      out.push({
        group: 'player', kindLabel: 'Игрок',
        title: p.name,
        sub: [p.team, p.role].filter(Boolean).join(' · '),
        href: '/player/' + encodeURIComponent(p.name) + (qParams.length ? '?' + qParams.join('&') : '')
      });
    });

    var tournaments = Array.isArray(data.tournaments) ? data.tournaments : [];
    tournaments.forEach(function (t) {
      if (!t || !t.name) return;
      if (norm(t.name).indexOf(q) < 0) return;
      out.push({
        group: 'tournament', kindLabel: 'Турнир',
        title: t.name,
        sub: t.gameName || '',
        href: '/tournament/' + encodeURIComponent(t.id || t.name)
      });
    });

    return out;
  }

  function serverItems(q) {
    var key = (gameParam() || 'all') + '|' + q;
    if (serverCache.has(key)) return Promise.resolve(serverCache.get(key));
    var url = '/api/search?q=' + encodeURIComponent(q) + (gameParam() ? '&game=' + encodeURIComponent(gameParam()) : '');
    var teamUrl = url + (gameParam() ? '&' : '?') + 'type=team';
    // seq инкрементирует runQuery — здесь только фиксируем текущее значение,
    // иначе собственный ++seq аннулирует проверку mySeq !== seq в runQuery.
    var mySeq = seq;
    function get(u) {
      return fetch(u, { headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var list = d && Array.isArray(d.items) ? d.items : (Array.isArray(d) ? d : []);
          return list;
        })
        .catch(function () { return []; });
    }
    return Promise.all([get(url), get(teamUrl)]).then(function (res) {
      if (mySeq !== seq) return [];
      var out = [];
      var teams = res[1] || [], players = res[0] || [];
      teams.forEach(function (t) {
        if (!t || !t.name) return;
        out.push({
          group: 'team', kindLabel: 'Команда',
          title: t.name,
          sub: t.gn || '',
          href: '/team/' + encodeURIComponent(t.name) + (t.game ? '?game=' + encodeURIComponent(t.game) : '')
        });
      });
      players.forEach(function (p) {
        if (!p || !p.name) return;
        var qParams = [];
        if (p.game) qParams.push('game=' + encodeURIComponent(p.game));
        if (p.team) qParams.push('team=' + encodeURIComponent(p.team));
        out.push({
          group: 'player', kindLabel: 'Игрок',
          title: p.name,
          sub: [p.team, p.role].filter(Boolean).join(' · '),
          href: '/player/' + encodeURIComponent(p.name) + (qParams.length ? '?' + qParams.join('&') : '')
        });
      });
      serverCache.set(key, out);
      if (serverCache.size > 30) serverCache.delete(serverCache.keys().next().value);
      return out;
    });
  }

  function runQuery(rawQ) {
    var q = norm(rawQ);
    seq++;
    var mySeq = seq;
    if (q.length < 2) { flat = []; renderHint(); return; }

    var local = localItems(q);
    push(local);
    render();

    serverItems(rawQ.trim()).then(function (items) {
      if (mySeq !== seq) return;
      var seen = {};
      local.forEach(function (it) { seen[it.group + '|' + norm(it.title)] = true; });
      var fresh = items.filter(function (it) { return !seen[it.group + '|' + norm(it.title)]; });
      push(fresh);
      render();
    });
  }

  function init(options) {
    // Повторный вызов (из app.js на страницах с роутером) лишь обновляет источник данных.
    if (options && typeof options.getLive === 'function') getLive = options.getLive;
    if (inited) return;
    inited = true;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { ensureMounted(); });
    } else {
      ensureMounted();
    }
  }

  window.EPQuickSearch = {
    init: init,
    open: open,
    close: close,
    isMounted: function () { return mounted; }
  };

  // Автоинициализация: на статических страницах app.js не загружается, поэтому
  // поиск должен монтироваться и здесь (кнопка/модалка/горячие клавиши).
  // Страницы с app.js просто вызовут init({ getLive }) позже — getLive обновится.
  if (!inited) init({});
})();
