// Network-First: свежая статика (HTML/JS/CSS) всегда берётся из сети,
// кэш — только офлайн-подстраховка. API здесь не кэшируется вовсе:
// его кэшированием на бэкенде занимается worker.js (см. тесты worker.test.mjs).
const VERSION = 'ep-v27';
const SHELL_CACHE = VERSION;
const RUNTIME_CACHE = `${VERSION}-runtime`;
const SHELL = [
  '/', '/index.html', '/styles.css', '/tokens.css', '/fonts.css',
  '/match.html', '/matches.html', '/players.html', '/rating.html', '/tournaments.html',
  '/news.html', '/guides.html', '/favorites.html', '/about.html', '/privacy.html',
  '/cs2.html', '/dota2.html', '/lol.html', '/valorant.html', '/rocket-league.html',
  '/404.html', '/icon.svg',
  '/app.js', '/app-core.js', '/experience-core.js', '/editorial-data.js', '/theme.js', '/rating.js', '/rating-core.js',
  '/dynamic-ui.js', '/dynamic-ui.css', '/ep-ui.js', '/account.js', '/account-store.js', '/content.js',
  '/quick-search.js',
];
const MAX_RUNTIME_ENTRIES = 60;
const NETWORK_TIMEOUT_MS = 5000;

self.addEventListener('install', event => {
  // Кэшируем файлы по одному, а не одним addAll(): раньше одна недоступная
  // страница в момент деплоя роняла установку новой версии целиком, и
  // клиенты навсегда оставались на старом кэше. Теперь недостающий файл
  // просто пропускаем, а версия поднимается в любом случае.
  event.waitUntil(Promise.all(SHELL.map(path =>
    caches.open(SHELL_CACHE).then(cache => cache.add(path).catch(() => {}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  // Удаляем кэши всех прошлых версий и перехватываем уже открытые вкладки,
  // чтобы новая версия применилась у пользователей автоматически, без Ctrl+F5.
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys
      .filter(key => key.startsWith('ep-') && ![SHELL_CACHE, RUNTIME_CACHE].includes(key))
      .map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

// Страница может попросить применить новую версию немедленно (например,
// после показа баннера «вышло обновление»).
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

async function remember(request, response) {
  if (!response.ok || response.type === 'opaque') return;
  const copy = response.clone();
  const url = new URL(request.url);
  const isShell = SHELL.includes(url.pathname) && !url.search;
  const cache = await caches.open(isShell ? SHELL_CACHE : RUNTIME_CACHE);
  await cache.put(request, copy);
  if (!isShell) {
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_RUNTIME_ENTRIES))
      .map(key => cache.delete(key)));
  }
}

async function offlineResponse(request) {
  const cached = await caches.match(request, { cacheName: RUNTIME_CACHE, ignoreSearch: request.mode === 'navigate' })
    || await caches.match(request, { cacheName: SHELL_CACHE });
  if (cached) return cached;
  const pathname = new URL(request.url).pathname;
  const isAppPage = pathname === '/' || pathname === '/index.html'
    || /^\/(player|team|tournament)\/[^/]+\/?$/.test(pathname);
  if (request.mode === 'navigate' && isAppPage) {
    const shell = await caches.match('/index.html', { cacheName: SHELL_CACHE });
    if (shell) return shell;
  }
  // Офлайн-страница ошибки: без кеша приложения показываем экран 404 с кнопкой повтора.
  if (request.mode === 'navigate') {
    const notFound = await caches.match('/404.html', { cacheName: SHELL_CACHE });
    if (notFound) return notFound;
  }
  // Для отсутствующих JS, CSS и изображений HTML возвращать нельзя.
  return new Response('Ресурс недоступен без подключения к сети.', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('network-timeout')), ms)),
  ]);
}

async function networkFirst(request, event) {
  const network = fetch(request);
  // Как только сеть ответит, обновляем кэш — даже если страница уже
  // получила ответ из кэша по таймауту; в следующий раз отдадим свежее.
  event.waitUntil(network.then(response => remember(request, response)).catch(() => {}));
  try {
    return await withTimeout(network, NETWORK_TIMEOUT_MS);
  } catch {
    // Сети нет или она висит: отдаём кэш/офлайн-заглушку, не вися на запросе.
    return offlineResponse(request);
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(networkFirst(request, event));
});
