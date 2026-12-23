import test from 'node:test';
import assert from 'node:assert/strict';

let moduleId = 0;
const env = { PANDASCORE_TOKEN: 'test-token' };
const context = { waitUntil() {} };
const json = (data, headers = {}) => Response.json(data, { headers });
const request = path => new Request('https://api.example.test' + path);

const player = { id: 18452, name: 'ZywOo', nationality: 'France', image_url: 'https://img.test/z.png',
  first_name: 'Mathieu', last_name: 'Herbaut', role: 'AWP',
  current_team: { id: 446, name: 'Vitality' }, current_videogame: { slug: 'cs-go' } };
const match = (id, opp, score, winnerId, begin) => ({
  id, status: 'finished', begin_at: begin, winner_id: winnerId,
  videogame: { name: 'Counter-Strike', slug: 'cs-go' },
  league: { name: 'IEM' }, serie: { full_name: 'Cologne' },
  opponents: [
    { opponent: { id: 446, name: 'Vitality' } },
    { opponent: { id: 7001, name: opp } },
  ],
  results: [{ team_id: 446, score }, { team_id: 7001, score: 2 - score }],
});

async function setup(t, extra = {}) {
  const responder = async (input) => {
    const url = new URL(input);
    if (extra.breakStats && /\/stats$/.test(url.pathname)) return new Response('{}', { status: 500 });
    if (url.origin === 'https://api.pandascore.co') {
      if (/^\/players$/.test(url.pathname) && url.searchParams.get('search[name]')) return json([player]);
      if (/^\/csgo\/players\/\d+\/stats$/.test(url.pathname)) return json({
        averages: { hltv_game_rating: 1.25, kills: 500, deaths: 400, adr: 85.5, headshots: 250, kast: 0.72 },
        counts: { games_played: 95 },
      });
      if (/^\/players\/\d+\/matches$/.test(url.pathname)) return json([
        match(1, 'NaVi', 2, 446, '2026-12-01T10:00:00Z'),
        match(2, 'G2', 0, 7001, '2026-12-05T10:00:00Z'),
      ]);
      throw new Error('Unexpected PandaScore call: ' + url.pathname);
    }
    if (url.hostname === 'liquipedia.net') return json({ parse: { wikitext: { '*': '{{PartyTemp}}\n|team = Vitality\n|name = Mathieu Herbaut\n|roles = AWP\n' } } });
    if (extra.breakStats && /\/stats$/.test(url.pathname)) return new Response('{}', { status: 500 });
    if (extra.faceit) return extra.faceit(url);
    return new Response('<html></html>', { status: 200 });
  };
  t.mock.method(globalThis, 'fetch', async (input) => responder(input));
  const worker = (await import(new URL('../worker.js', import.meta.url).href + '?ptest=' + (++moduleId))).default;
  return { fetch: path => worker.fetch(request(path), env, context) };
}

test('player returns profile with HLTV stats, form, history and liquipedia link', async t => {
  const { fetch } = await setup(t);
  const data = await (await fetch('/player?name=ZywOo')).json();
  assert.equal(data.name, 'ZywOo');
  assert.equal(data.game, 'csgo');
  assert.equal(data.team, 'Vitality');
  assert.equal(data.lp, 'https://liquipedia.net/counterstrike/ZywOo');
  assert.equal(data.real, 'Mathieu Herbaut');
  const labels = data.stats.map(([k]) => k);
  assert.ok(labels.includes('Рейтинг') && labels.includes('K/D') && labels.includes('ADR') && labels.includes('Хедшоты, %'));
  assert.equal(data.stats.find(([k]) => k === 'Рейтинг')[1], '1.25');
  assert.equal(data.stats.find(([k]) => k === 'K/D')[1], '1.25'); // 500/400
  assert.equal(data.form, '1–1');
  assert.equal(data.history.length, 2);
  assert.equal(data.history[0].w, true);
  assert.equal(data.history[1].w, false);
  assert.ok(typeof data.faceit === 'object' && data.faceit !== null);
  assert.equal(data.weapons, null); // PandaScore не отдаёт оружие
});

test('player falls back gracefully when stats are unavailable', async t => {
  const { fetch } = await setup(t, { breakStats: true });
  // источник статистики падает — профиль и форма всё равно должны отдаваться
  const res = await fetch('/player?name=ZywOo');
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.name, 'ZywOo');
  assert.equal(data.stats, null);
  assert.equal(data.form, '1–1');
});
