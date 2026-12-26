import { guides } from './guides.mjs';

// The same public files are used by local preview and the production build.
export const PUBLIC_ASSETS = new Map([
  ['index.html', 'text/html; charset=utf-8'],
  ['404.html', 'text/html; charset=utf-8'],
  ['app.js', 'text/javascript; charset=utf-8'],
  ['account.js', 'text/javascript; charset=utf-8'],
  ['app-core.js', 'text/javascript; charset=utf-8'],
  ['editorial-data.js', 'text/javascript; charset=utf-8'],
  ['experience-core.js', 'text/javascript; charset=utf-8'],
  ['theme.js', 'text/javascript; charset=utf-8'],
  ['content.js', 'text/javascript; charset=utf-8'],
  ['dynamic-ui.css', 'text/css; charset=utf-8'],
  ['dynamic-ui.js', 'text/javascript; charset=utf-8'],
  ['ep-ui.js', 'text/javascript; charset=utf-8'],
  ...['match', 'matches', 'calendar', 'favorites', 'news', 'tournaments', 'players', 'guides', 'about', 'privacy', 'cs2', 'dota2', 'valorant', 'lol', 'rocket-league'].map(name => [name + '.html', 'text/html; charset=utf-8']),
  ...guides.map(({ file }) => [file, 'text/html; charset=utf-8']),
  ['robots.txt', 'text/plain; charset=utf-8'],
  ['sitemap.xml', 'application/xml; charset=utf-8'],
  ['styles.css', 'text/css; charset=utf-8'],
  ['tokens.css', 'text/css; charset=utf-8'],

  ['fonts.css', 'text/css; charset=utf-8'],
  ['FONT-LICENSES.txt', 'text/plain; charset=utf-8'],
  ...Array.from({ length: 6 }, (_, i) => [`font-plex-${i}.woff2`, 'font/woff2']),
  ['font-brand-0.woff2', 'font/woff2'],
  ['sw.js', 'text/javascript; charset=utf-8'],
  ['manifest.webmanifest', 'application/manifest+json; charset=utf-8'],
  ['icon.svg', 'image/svg+xml'],
  ['icon-192.png', 'image/png'],
  ['icon-512.png', 'image/png'],
  ['og.png', 'image/png'],
]);
