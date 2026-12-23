import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { filterSearch, readFilters, validateBackup, mergeBackup } from '../experience-core.js';
import { upstreamForUrl } from '../scripts/api-proxy.mjs';
import { PUBLIC_ASSETS } from '../scripts/public-assets.mjs';
test('shared match filters round trip and override recipient game preferences', () => {
  const filters = { game: 'all', tab: 'past', period: 'yesterday', query: 'NAVI & Spirit' };
  assert.deepEqual(readFilters(filterSearch(filters), 'dota2'), filters);
  assert.deepEqual(readFilters('?game=unknown&tab=bad&period=tomorrow', 'csgo'), { game: 'csgo', tab: 'live', period: 'all', query: '' });
  assert.equal(readFilters('?tab=past&period=tomorrow').period, 'all');
});
const backup = data => ({ app: 'esports-pulse', version: 1, data: { ft: [], fav: [], bk: [], ...data } });
test('backup import validates version, limits, URL schemes and only retains supported fields', () => {
  assert.throws(() => validateBackup({ ...backup({}), version: 2 }));
  assert.throws(() => validateBackup(backup({ ft: Array(101).fill('a') })));
  const result = validateBackup(backup({ ft: [{ name: 'NAVI', game: 'csgo' }], bk: [{ title: 'Bad', link: 'javascript:alert(1)' }, { title: '<script>', link: 'https://example.com/story', img: 'data:evil', token: 'secret' }], secret: 'no' }));
  assert.equal(result.bk.length, 1);
  assert.equal(result.bk[0].img, '');
  assert.equal(result.bk[0].token, undefined);
  assert.equal(result.secret, undefined);
});
test('import merges existing saves without duplicate links or teams', () => {
  const old = validateBackup(backup({ ft: [{ name: 'NAVI', game: 'csgo' }], bk: [{ title: 'old', link: 'https://example.com/a' }] }));
  const fresh = validateBackup(backup({ ft: [{ name: 'navi', game: 'csgo' }], bk: [{ title: 'new', link: 'https://example.com/a' }, { title: 'second', link: 'https://example.com/b' }] }));
  const merged = mergeBackup(old, fresh);
  assert.equal(merged.ft.length, 1); assert.equal(merged.bk.length, 2); assert.equal(merged.bk[0].title, 'new');
});
test('same-origin proxy is restricted to read-only public data paths', () => {
  assert.equal(upstreamForUrl('/api/news'), 'https://esports-pulse-api.sdtwg.workers.dev/news');
  assert.equal(upstreamForUrl('/api/search?q=NAVI%20CS2'), 'https://esports-pulse-api.sdtwg.workers.dev/search?q=NAVI%20CS2');
  for (const url of ['/api/telegram', '/api/tg-setup?key=x', '/api/wiki', '/api/news/extra', '/api/../tg-setup', '/api/https://evil.com', '/news']) assert.equal(upstreamForUrl(url), null, url);
});
test('crawlable pages have unique canonical URLs and valid structured data', async () => {
  const canonicals = new Set();
  const indexable = new Set();
  for (const name of PUBLIC_ASSETS.keys()) {
    if (!name.endsWith('.html')) continue;
    const html = await readFile(new URL('../' + name, import.meta.url), 'utf8');
    const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
    assert.ok(canonical?.startsWith('https://esports-pulse-news.vercel.app/'), name);
    assert.ok(!canonicals.has(canonical), name); canonicals.add(canonical);
    if (!html.includes('content="noindex,follow"')) indexable.add(canonical);
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1, name);
    for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) assert.doesNotThrow(() => JSON.parse(json), name);
    assert.match(html, /og:image" content="https:/, name);
    for (const [, link] of html.matchAll(/(?:href|src)="(\/[^"#?]*)"/g)) if (link !== '/') assert.ok(PUBLIC_ASSETS.has(link.slice(1)), `${name}: ${link}`);
  }
  const sitemap = await readFile(new URL('../sitemap.xml', import.meta.url), 'utf8');
  const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
  assert.deepEqual(new Set(listed), indexable);
});

test('the guide library links to every published guide and guides link back to it', async () => {
  const library = await readFile(new URL('../guides.html', import.meta.url), 'utf8');
  const linked = [...library.matchAll(/class="guide-card" href="\/([^"]+)"/g)].map(([, file]) => file);
  const guides = [...PUBLIC_ASSETS.keys()].filter(file => file.startsWith('guide-') && file.endsWith('.html'));
  assert.deepEqual(linked.sort(), guides.sort());
  for (const file of guides) {
    const html = await readFile(new URL('../' + file, import.meta.url), 'utf8');
    const breadcrumbs = html.match(/<nav class="breadcrumbs"[\s\S]*?<\/nav>/)?.[0];
    assert.match(breadcrumbs || '', /href="\/guides\.html"/, file);
  }
});
