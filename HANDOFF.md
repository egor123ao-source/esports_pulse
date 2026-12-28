# HANDOFF — Esports Pulse (для продолжения в НОВОМ чате)
Дата: 2026-12-25. Проект: D:\esports-pulse — открой новый чат в этой папке и скажи: «Прочитай HANDOFF.md и продолжай».

## Как запустить
- Локально: `npm start` (node scripts/serve.mjs)
- Сборка: `npm run build` (prebuild сам зовёт scripts/generate-pages.mjs)
- Проверка синтаксиса: `npm run check`; тесты: `npm test`
- Деплой: `vercel deploy --prod --yes --token <token>`
  GOTCHA: если HOME/USERPROFILE = папка проекта, версель отказывается («Can't deploy your home directory»).
  Фикс: `set "USERPROFILE=D:\esports-pulse\.cache" && set "HOME=D:\esports-pulse\.cache" && vercel deploy --prod --yes --token <token>`
  Токен лежит в `_STATE.md` (строка "NEW TOKEN"). НЕ вставляй его в чат — бери из файла сам.

## Продакшн
- https://esports-pulse-news.vercel.app (проект esports-pulse-news)
- API-воркер: https://esports-pulse-api.sdtwg.workers.dev (прокси: scripts/api-proxy.mjs -> api/[[...route]].js)
- facts API: /api/schedule ОБЯЗАТЕЛЬНО требует from+to (иначе 400). kind=up|past, game=slug, page=N (24 матча/стр, флаг more:{up,past}).
- Слаг игр: csgo, dota2, valorant, lol, r6siege, ow, rl, codmw (другой слаг -> 400).
- Матч: {id, slug, event, bo, status, a, b, x, y, aImg, bImg, t, win, stream}; ответ: {up, past, more, updatedAt}.

## Ключевые файлы
- index.html + app.js (~700 строк, state/data/render), app-core.js (GAMES, COLORS, dateRange, filterMatches, createRequestGate, calendarEvent->ICS)
- scripts/generate-pages.mjs — генерит страницы из шаблона index.html (appPages, fragment(), appPage()); app.js берёт `page` из `<body data-page="...">`
- scripts/public-assets.mjs — allow-list файлов для dist/ (ep-ui.js там ЕСТЬ, проверено 2026-12-25; если чего-то нет — на проде 404)
- ep-ui.js, dynamic-ui.js/.css, theme.js, tokens.css, styles.css, sw.js (PWA), vercel.json, wrangler.toml, worker.js
- Готовые страницы: index, match, matches, news, players, tournaments, favorites, about, guides + guide-*.html, cs2/dota2/valorant/lol/rocket-league.html

## Что УЖЕ сделано
- Улучшения по мотивам HLTV: матч-центр (match.html), live-матчи, результаты, статусы.
- ИИ-интерфейс уменьшен, UI адаптирован под мобильные (чипсы фильтров #global-games, модалки).
- Деплой на Vercel настроен и работает; фикс «пустого тела /api/*» через stale-кэш в worker.js.
- Страница calendar.html НЕ сделана, но nav-ссылка `/calendar.html` уже есть в index.html и aria-current-логика в generate-pages.mjs.

## ТЕКУЩАЯ ЗАДАЧА: страница «Календарь» (план согласован: 1, потом 2, потом 3)
1) scripts/generate-pages.mjs: добавить в appPages запись `calendar` — fragment('discipline') + секция с чипсами игр, переключателем периода (День/Неделя), сеткой дней (#cal-root), статус-строкой и кнопкой «Показать ещё». title: «Календарь киберспортивных матчей — расписание на 2 недели». Запуск `npm run content` -> calendar.html (в sitemap попадёт автоматически).
2) app.js: при data-page="calendar": запрос /api/schedule?kind=up&from=<сегодня>&to=<+14дней>&game=<slug>&page=N; группировка по локальным дням; карточки дней с матчами (переиспользовать разметку match-row и data-match/data-follow/data-calendar — ICS-экспорт через downloadCalendar уже есть); «Показать ещё» по more.up; чипсы игр через chips(); syncFilters/linkGame подхватят календарь автоматически.
3) Проверка: npm run check, npm test, npm start + скриншоты (десктоп/мобайл, тёмная/светлая), деплой на Vercel.

## Заметки
- В корне много мусора от отладки (_*.txt, _*.py, shots-*.png, cal*.json и т.п.) — не трогать без спросу, но и не переносить.
- Транскрипт старого чата (если понадобится): C:\Users\User1\.unsloth\studio\sandbox\__LOCALID_1wrIQje\transcript-__LOCALID_1wrIQje.md
