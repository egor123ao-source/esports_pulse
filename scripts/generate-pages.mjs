import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { escapeHTML as e, icon } from '../app-core.js';
import { guides } from './guides.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://esports-pulse-news.vercel.app';
const index = await readFile(resolve(root, 'index.html'), 'utf8');
const guideCard = guide => `<a class="guide-card" href="/${guide.file}"><h3>${e(guide.title)}</h3><p>${e(guide.description)}</p></a>`;
const generalGuides = guides.filter(guide => !guide.game);
const disciplineGuides = guides.filter(guide => guide.game);
const guideSection = (id, title, items) => `<section class="guide-group" aria-labelledby="${id}"><h2 class="st" id="${id}">${title}</h2><div class="guide-grid">${items.map(guideCard).join('')}</div></section>`;
const pages = [
  {
    file: 'guides.html', title: 'Гайды по киберспорту',
    description: 'Как читать турнирные сетки, понимать статусы матчей и следить за эфиром в любимой игре.',
    body: '<nav class="ch" aria-label="Разделы гайдов"><a class="mo" href="#guide-basics">Матчи и турниры</a><a class="mo" href="#guide-games">По дисциплинам</a></nav>'
      + guideSection('guide-basics', 'Матчи и турниры', generalGuides)
      + guideSection('guide-games', 'По дисциплинам', disciplineGuides),
  },
  ...guides,
  { file: 'about.html', title: 'О проекте и источниках Esports Pulse', description: 'Как устроен Esports Pulse: источники матчей и RSS, переводы, обновления и ограничения данных.', body: `<h2>Матчи и новости в одном месте</h2><p>Esports Pulse — русскоязычный матч-центр и агрегатор новостей киберспорта. Здесь можно выбрать игру, найти трансляцию, проверить расписание, сохранить команду или публикацию. Для этих действий не требуется регистрация.</p><h2 id="sources">Источники</h2><p>Матчи, турниры и основная статистика: <a href="https://www.pandascore.co/" rel="noopener" target="_blank">PandaScore</a>. Дополнительные сведения: <a href="https://liquipedia.net/" rel="noopener" target="_blank">Liquipedia</a>, с атрибуцией по CC-BY-SA 3.0.</p><p>В RSS-подборку подключены <a href="https://www.dexerto.com/esports/">Dexerto</a>, <a href="https://esportsinsider.com/">Esports Insider</a>, <a href="https://www.hltv.org/">HLTV</a> и <a href="https://www.championat.com/cybersport/_esports.html">Чемп.Play</a>. Доступность лент меняется; список не означает, что каждый источник успешно обновляется в данный момент.</p><h2>Как мы показываем материалы</h2><p>В каждой новости указано издание и есть ссылка на оригинал. Краткие описания получены из RSS. Полные тексты мы не перепечатываем. Автоматический перевод помечен и доступен рядом с оригиналом. Права на заголовки, изображения и публикации принадлежат их правообладателям.</p><h2>Свежесть и ограничения</h2><p>Данные могут задерживаться, отсутствовать или быть неполными. Матч-центр показывает время последнего успешного обновления. Для турниров без даты окончания статус сверяется с доступными матчами. Расписание отображается в часовом поясе устройства. Календарные файлы автоматически не синхронизируются после переноса матча.</p><h2>Сохранения</h2><p>Без входа избранное и настройки находятся в браузере. Аккаунт синхронизирует их между устройствами. В настройках сайта также можно скачать резервную копию. Подробнее — в <a href="/privacy.html">описании конфиденциальности</a>.</p><h2>Проверка информации</h2><p>Если заметили расхождение, откройте первоисточник и официальную страницу турнира. <a href="/guide-sources.html">Наш гайд</a> объясняет, как проверить дату, перевод и сообщения о переносах.</p>` },
  { file: 'privacy.html', title: 'Хранение данных и конфиденциальность', description: 'Какие данные Esports Pulse хранит в браузере, что происходит при экспорте избранного и открытии внешних сервисов.', body: `<h2>Данные на вашем устройстве</h2><p>Сайт использует localStorage для темы, выбранной игры, защиты от спойлеров, компактного режима, избранных команд и игроков, сохранённых новостей и последней загруженной новостной ленты. Эти записи относятся к конкретному браузеру и домену. Без входа эти данные остаются на устройстве. После входа избранные команды, игроки, новости и настройки синхронизируются с аккаунтом; кэш новостной ленты на сервер аккаунтов не отправляется.</p><h2>Аккаунт и вход</h2><p>Регистрация необязательна: достаточно логина и пароля, email не запрашивается. На сервере хранятся логин, дата создания, сохранения, настройки, криптографические хэши пароля и резервного кода. Пароль в открытом виде не хранится. Учётные записи размещены в Cloudflare D1, вход обрабатывается сервером Vercel.</p><p>Для сеанса используется защищённая HttpOnly cookie сроком до 30 дней. Она необходима для входа и недоступна JavaScript. Попытки входа ограничиваются; для этого до конца периода ограничения (до часа) хранятся хэши сетевого адреса и идентификатора аккаунта. При смене или восстановлении пароля прежние сеансы отзываются.</p><p>Резервный код показывается только при создании аккаунта, смене и восстановлении пароля. Сохраните его отдельно. Без пароля и кода восстановление доступа недоступно. Для общего устройства используйте «Выйти»: личные сохранения заменятся гостевыми. При истёкшем сеансе несинхронизированные изменения могут оставаться в браузере до повторного входа.</p><h2>Резервная копия</h2><p>По кнопке «Скачать копию» создаётся JSON-файл. Он содержит ваши настройки, команды, игроков и сохранённые ссылки. Импорт обрабатывается в браузере. При выполненном входе импортированные сохранения и настройки затем синхронизируются с аккаунтом. Перед передачей копии другому человеку учитывайте, что она раскрывает ваши интересы и подписки.</p><h2>Сеть и внешние поставщики</h2><p>Для получения матчей и новостей браузер обращается к API сайта. Хостинг и серверные поставщики обрабатывают сетевые запросы в соответствии со своими условиями. Изображения загружаются с серверов их владельцев. Шрифты размещены на самом сайте. Такие запросы передают внешнему серверу сетевую информацию, включая IP-адрес.</p><p>Трансляция Twitch загружается только после нажатия «Смотреть». При переходе к источнику новостей или другому внешнему сайту действуют правила этого сервиса. Esports Pulse не управляет их cookies и обработкой данных.</p><h2>Офлайн-режим</h2><p>Service worker сохраняет файлы интерфейса. Последняя новостная лента и закладки могут быть доступны без подключения, но это не означает, что они актуальны. API не кэшируется service worker; для свежего счёта требуется интернет.</p><h2>Как удалить данные</h2><p>В личном кабинете выберите «Удалить аккаунт» и подтвердите паролем: учётная запись, её сеансы и облачные сохранения будут удалены из рабочей базы. Удаление аккаунта не очищает сохранённые копии на других устройствах и резервные копии инфраструктуры. Для локальных копий очистите данные сайта в каждом браузере.</p><p>Очистите данные сайта Esports Pulse в настройках браузера. Это удалит избранное и настройки на данном устройстве; заранее скачайте копию, если хотите их сохранить. Сохранения на других устройствах эта операция не меняет.</p>` }
];
function meta(html, title, description, path) {
  return html.replace(/<title>[\s\S]*?<\/title>/, `<title>${e(title)} | Esports Pulse</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, '$1' + e(description))
    .replace(/(<meta property="og:title" content=")[^"]*/, '$1' + e(title + ' | Esports Pulse'))
    .replace(/(<meta property="og:description" content=")[^"]*/, '$1' + e(description))
    .replace(/(<link rel="canonical" href=")[^"]*/, '$1' + origin + path)
    .replace(/(<meta property="og:url" content=")[^"]*/, '$1' + origin + path);
}
let head = index.match(/<head>[\s\S]*?<\/head>/)[0];
let header = index.match(/<header>[\s\S]*?<\/header>/)[0].replaceAll('href="#', 'href="/#').replace(/<button id="preferences"[\s\S]*?<\/button>/, '');
const footer = index.match(/<footer>[\s\S]*?<\/footer>/)[0].replace('href="#main"', 'href="/"');
for (const p of pages) {
  const isGuide = p.file.startsWith('guide-');
  const trail = [['Главная', '/'], ...(isGuide ? [['Гайды', '/guides.html']] : []), [p.title, '/' + p.file]];
  const crumbTrail = trail.map(([title, path], i) => i === trail.length - 1
    ? `<span aria-current="page">${e(title)}</span>` : `<a href="${path}">${e(title)}</a>`).join('<span aria-hidden="true">/</span>');
  const url = origin + '/' + p.file;
  const structured = JSON.stringify({ '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', name: p.title, description: p.description, url, inLanguage: 'ru', isPartOf: { '@type': 'WebSite', name: 'Esports Pulse', url: origin } },
    { '@type': 'BreadcrumbList', itemListElement: trail.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: origin + path })) },
  ] }).replaceAll('<', '\\u003c');
  const related = isGuide ? generalGuides.filter(g => g !== p).slice(0, 3) : [];
  const relatedSection = related.length ? guideSection('related-guides', 'Читайте также', related) : '';
  const isLibrary = p.file === 'guides.html';
  const article = isLibrary ? p.body : `<div class="article-body">${p.body}</div>`;
  const pageHeader = isLibrary ? header.replace('href="/guides.html"', 'href="/guides.html" aria-current="page"') : header;
  const html = `<!DOCTYPE html><html lang="ru">${meta(head, p.title, p.description, '/' + p.file).replace('</head>', `<script type="application/ld+json">${structured}</script></head>`)}
<body><a class="skip-link" href="#main">Перейти к содержимому</a>${pageHeader}
<main id="main" class="article-page" tabindex="-1"><nav class="breadcrumbs" aria-label="Хлебные крошки">${crumbTrail}</nav>
<h1>${e(p.title)}</h1><p class="lead">${e(p.description)}</p>${article}${relatedSection}</main>
${footer}<script src="/quick-search.js" defer></script><script type="module" src="/content.js"></script><script src="/ep-ui.js" defer></script></body></html>`;
  await writeFile(resolve(root, p.file), html.replace(/^ +<(?:link rel="modulepreload"|script src="\/startup\.js")[^\n]*\n/gm, ''));
}
const fragment = name => index.split('<!-- ' + name + ' -->')[1].split('<!-- /' + name + ' -->')[0].trim();
const discipline = fragment('discipline');
const loading = label => '<div class="load-placeholder">' + e(label) + '…</div>';
const status = id => '<div class="status-line" id="' + id + '" role="status"></div>';
const appPages = {
  matches: {
    heading: 'Матч-центр', title: 'Матчи по киберспорту сегодня — расписание и результаты',
    description: 'Матчи CS2, Dota 2, Valorant, LoL и Rocket League. Смотрите расписание по местному времени, счёт и официальные трансляции.',
    body: discipline + fragment('matches'),
  },
  calendar: {
    heading: 'Календарь матчей', title: 'Календарь киберспортивных матчей — расписание по дням',
    description: 'Расписание матчей CS2, Dota 2, Valorant, League of Legends и Rocket League по дням: время начала, турниры и трансляции. Добавляйте матчи в свой календарь.',
    body: discipline + '<section class="content-section calendar-section" aria-label="Календарь матчей по дням"><div class="cal-panel"><div class="cal-head"><button class="cal-arrow" data-cal-nav="-1" aria-label="Предыдущие дни">&lsaquo;</button><div class="cal-month" id="cal-month">Календарь</div><button class="cal-arrow" data-cal-nav="1" aria-label="Следующие дни">&rsaquo;</button></div><div class="cal-days" id="cal-days" role="listbox" aria-label="Выбор дня расписания"></div></div>' + status('cal-status') + '<div id="cal-root">' + loading('Загружаем расписание') + '</div><div class="load-more" id="cal-more"></div></section>',
  },
  favorites: {
    heading: 'Мои команды', title: 'Избранные команды и их матчи',
    description: 'Следите за любимыми командами и смотрите их ближайшие матчи в часовом поясе вашего устройства.', noindex: true,
    body: discipline + '<section class="content-section favorites-section" id="myw" aria-label="Матчи избранных команд"><label class="check-label spoiler-control"><input type="checkbox" id="hide-scores">Без спойлеров</label><div class="ch" id="followed-teams" role="group" aria-label="Ваши команды"></div>' + status('my-status') + '<div class="gr" id="mym">' + loading('Читаем ваши подписки') + '</div></section>',
  },
  news: {
    heading: 'Новости киберспорта', title: 'Новости киберспорта — турниры, команды и трансферы',
    description: 'Новости профессиональных лиг, турниров, составов и игроков CS2, Dota 2, Valorant, LoL и других дисциплин.',
    body: discipline + '<section class="content-section news-section" aria-label="Лента новостей">' + status('news-status') + '<input class="sr" id="nq" type="search" placeholder="Поиск по новостям" aria-label="Поиск по новостям" autocomplete="off"><div class="ch" id="nf" role="group" aria-label="Источники и сохранённые новости"></div><div class="gr" id="ng">' + loading('Загружаем ленту') + '</div><div class="load-more" id="news-more"></div><a class="text-link" href="/about.html#sources">Источники новостей ' + icon('right') + '</a></section>',
  },
  tournaments: {
    heading: 'Турниры по киберспорту', title: 'Киберспортивные турниры — календарь и матчи',
    description: 'Даты киберспортивных турниров по CS2, Dota 2, Valorant, League of Legends и Rocket League. Выберите дисциплину и откройте матчи турнира.',
    body: discipline + '<section class="content-section" aria-label="Календарь турниров">' + status('tour-status') + '<div id="trg">' + loading('Загружаем турниры') + '</div></section>',
  },
  players: {
    heading: 'Игроки и команды', title: 'Игроки киберспорта — поиск и составы команд',
    description: 'Найдите игрока по нику или названию команды. Откройте состав, доступную статистику и расписание команды.',
    body: discipline + '<section class="content-section" id="players" aria-label="Поиск игроков"><div class="search-tools"><input class="sr" id="q" type="search" placeholder="Ник или команда" aria-label="Поиск игрока или команды" autocomplete="off"><div class="ch stype" id="stype" role="group" aria-label="Тип поиска: игроки или команды"><button type="button" data-stype="player" aria-pressed="true">Игроки</button><button type="button" data-stype="team" aria-pressed="false">Команды</button></div></div><div id="pop" class="pop-wrap" hidden></div>' + status('sh') + '<div id="fv"></div><div id="pg" class="gr">' + loading('Загружаем игроков') + '</div><div id="pm" class="load-more"></div></section>',
  },
  rating: {
    heading: 'Мой рейтинг', title: 'Мой обобщённый рейтинг киберспорта — Esports Pulse',
    description: 'Посчитайте единый индекс скилла от 0 до 100 по CS2, Dota 2, Valorant, League of Legends и Rocket League: автопоиск по OpenDota и FACEIT или ручной калькулятор, карточка-паспорт игрока и обмен рейтингом по ссылке.',
    body: '<section class="content-section rating-section" aria-label="Калькулятор обобщённого рейтинга"><div id="rating-app"><div class="load-placeholder">Загружаем калькулятор рейтинга…</div></div></section><script type="module" src="/rating.js"></script>',
  },
  match: {
    heading: 'Матч', title: 'Матч — составы, серия и расписание',
    description: 'Составы команд, счёт по картам и время матча киберспортивной встречи.',
    noindex: true,
    main: '<main id="main" class="section-page match-page" tabindex="-1"><h1 id="match-title" class="sr-only">Матч</h1><nav class="breadcrumbs" aria-label="Хлебные крошки"><a href="/">Главная</a><span aria-hidden="true">/</span><a href="/matches.html">Матчи</a><span aria-hidden="true">/</span><span id="match-crumb">Матч</span></nav><div id="match-root"><div class="load-placeholder">Загружаем матч…</div></div></main>',
  },
};

function appPage(key, { heading, title, description, body, noindex, main: mainOverride }, file = key + '.html', game) {
  const url = origin + '/' + file;
  const structured = JSON.stringify({ '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', name: title, description, url, inLanguage: 'ru', isPartOf: { '@type': 'WebSite', name: 'Esports Pulse', url: origin } },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Главная', item: origin + '/' }, { '@type': 'ListItem', position: 2, name: heading, item: url }] },
  ] }).replaceAll('<', '\\u003c');
  const main = '<main id="main" class="section-page" tabindex="-1"><nav class="breadcrumbs" aria-label="Хлебные крошки"><a href="/">Главная</a><span aria-hidden="true">/</span><span>' + e(heading) + '</span></nav><div class="page-heading"><h1>' + e(heading) + '</h1><p>' + e(description) + '</p></div><noscript><p>Для обновления данных включите JavaScript.</p></noscript>' + body + '</main>';
  const navLink = 'href="/' + key + '.html" data-game-link';
  return meta(index, title, description, '/' + file)
    .replace(/<script type="application\/ld\+json">[^<]*<\/script>/, '<script type="application/ld+json">' + structured + '</script>')
    .replace('index,follow,max-image-preview:large', noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large')
    .replace('<script type="module" src="/design.js"></script>', '')
    .replace('<script src="/startup.js" defer></script>', '')
    .replace('<body data-page="home">', '<body data-page="' + key + '"' + (game ? ' data-game="' + game + '"' : '') + '>')
    .replace(navLink, navLink + ' aria-current="page"')
    .replace(/<main id="main"[\s\S]*?<\/main>/, () => mainOverride || main);
}
for (const [key, page] of Object.entries(appPages)) await writeFile(resolve(root, key + '.html'), appPage(key, page));

const games = [
  ['cs2', 'csgo', 'CS2', 'Counter-Strike 2: матчи, расписание и новости', 'Следите за матчами Counter-Strike 2, результатами серий, трансляциями и новостями команд.', 'В CS2 команды играют карты с отдельным счётом раундов. В матч-центре показаны победы по картам в серии. Смотрите формат Bo1, Bo3 или Bo5 под названиями команд, чтобы понять, сколько побед нужно для завершения встречи.'],
  ['dota2', 'dota2', 'Dota 2', 'Dota 2: матчи, результаты и новости', 'Расписание Dota 2, текущие матчи, турниры, составы команд и новости в одном месте.', 'Каждая игра Dota 2 начинается с выбора героев, а серия состоит из одной или нескольких игр. Счёт в карточке отражает выигранные игры серии. Длительность отдельной карты заранее неизвестна, поэтому расписание следующих встреч может сдвигаться.'],
  ['valorant', 'valorant', 'Valorant', 'Valorant: матчи, трансляции и новости', 'Текущие матчи Valorant, расписание серий, результаты и новости профессиональной сцены.', 'В Valorant счёт серии и счёт раундов на карте — разные показатели. Здесь отображаются победы по картам. Кнопка трансляции появляется при наличии ссылки от поставщика; дополнительные языки эфира ищите у организатора турнира.'],
  ['lol', 'lol', 'League of Legends', 'League of Legends: матчи и расписание', 'Матчи LoL, расписание, результаты и трансляции.', 'В League of Legends формат зависит от этапа соревнования. Отдельная игра и серия имеют разные статусы, а длительность карты заранее не фиксирована. Проверяйте формат встречи и время последнего обновления перед началом просмотра.'],
  ['rocket-league', 'rl', 'Rocket League', 'Rocket League: матчи, результаты и расписание RLCS', 'Следите за расписанием, счётом и трансляциями Rocket League Championship Series по вашему времени.', 'В Rocket League счёт серии показывает выигранные игры, а счёт отдельной игры — голы. Региональные квалификации RLCS, мейджоры и чемпионат мира проходят в разных форматах. Проверяйте Bo в карточке встречи и открывайте матчи турнира.'],
];
for (const [slug, game, name, title, description, context] of games) {
  const file = slug + '.html';
  const guide = disciplineGuides.find(item => item.game === game);
  const body = appPages.matches.body + `<section class="content-section game-context"><h2 class="st">Как читать счёт</h2><p>${e(context)}</p><div class="footer-links"><a href="/tournaments.html?game=${game}">Турниры ${e(name)}</a><a href="/news.html?game=${game}">Новости ${e(name)}</a><a href="/${guide.file}">Как смотреть ${e(name)}</a></div></section>`;
  await writeFile(resolve(root, file), appPage('matches', { heading: name + ' — матчи и расписание', title, description, body }, file, game));
}
const files = [...pages.map(p => p.file), ...games.map(g => g[0] + '.html'), ...Object.keys(appPages).filter(key => !appPages[key].noindex).map(key => key + '.html')];
await writeFile(resolve(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', ...files].map(file => `<url><loc>${origin}/${file}</loc></url>`).join('')}</urlset>\n`);
await writeFile(resolve(root, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`);
console.log(`Generated ${files.length} content pages, sitemap.xml and robots.txt`);
