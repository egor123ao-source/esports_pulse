import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calendarEvent,
  createRequestGate,
  dateRange,
  escapeHTML,
  filterMatches,
  isFollowed,
  matchKind,
  newsMatchesGame,
  normalizeTeams,
  safeURL,
  streamEmbedURL,
  streamPlatform,
  toggleTeam,
  teamFormH2H,
  topTeams,
  MAIN_GAMES,
  cleanTeamName,
  popularFromMatches,
  transferNewsFilter,
  tournamentPeers,
  uniqueMatches,
  DATA_SOURCES,
  sourcesForGame,
  topPlayers,
} from '../app-core.js';

const localTime = (year, month, day, hour = 0, minute = 0, second = 0, ms = 0) =>
  new Date(year, month - 1, day, hour, minute, second, ms);

test('dateRange uses local calendar boundaries across months and leap days', () => {
  const now = localTime(2028, 2, 29, 18, 45);
  const cases = [
    ['today', 'up', localTime(2028, 2, 29), localTime(2028, 2, 29, 23, 59, 59, 999)],
    ['tomorrow', 'up', localTime(2028, 3, 1), localTime(2028, 3, 1, 23, 59, 59, 999)],
    ['yesterday', 'past', localTime(2028, 2, 28), localTime(2028, 2, 28, 23, 59, 59, 999)],
    ['week', 'up', localTime(2028, 2, 29), localTime(2028, 3, 6, 23, 59, 59, 999)],
    ['week', 'past', localTime(2028, 2, 23), localTime(2028, 2, 29, 23, 59, 59, 999)],
  ];
  for (const [period, tab, from, to] of cases) {
    assert.deepEqual(dateRange(period, tab, now), { from: from.toISOString(), to: to.toISOString() }, `${period}/${tab}`);
  }
  assert.deepEqual(dateRange('all', 'past', now), {});
  assert.equal(now.getHours(), 18, 'the caller’s Date must not be mutated');
});

const matches = [
  { id: 1, a: 'Team Spirit', b: 'Falcons', event: 'World Finals', game: 'CS2', slug: 'csgo', t: '2026-11-11T10:00:00Z' },
  { id: 2, a: 'Team Spirit', b: 'Liquid', event: 'World Finals', game: 'Dota 2', slug: 'dota2', t: '2026-11-11T11:00:00Z' },
  { id: 3, a: 'Team Spirit', b: 'Falcons', event: 'Regional Cup', game: 'CS2', slug: 'csgo', t: '2026-11-12T10:00:00Z' },
  { id: 4, a: 'Team Spirit', b: 'Falcons', event: 'World Finals', game: 'CS2', slug: 'csgo', t: 'not-a-date' },
];

test('filterMatches combines game and all search words regardless of case/order', () => {
  const filtered = filterMatches(matches, { game: 'csgo', query: '  FINALS   spirit  ' });
  assert.deepEqual(filtered.map(match => match.id), [1, 4]);
  assert.deepEqual(filterMatches(matches, { query: 'Liquid Dota' }).map(match => match.id), [2]);
  assert.deepEqual(filterMatches(matches, { game: 'valorant' }), []);
  assert.equal(filterMatches(matches).length, matches.length);
});

test('filterMatches onlyStream keeps matches with a valid stream link only', () => {
  const withStream = [
    { id: 5, a: 'NAVI', b: 'G2', slug: 'csgo', t: '2026-11-11T12:00:00Z', stream: 'https://twitch.tv/esl_csgo' },
    { id: 6, a: 'Vitality', b: 'FURIA', slug: 'csgo', t: '2026-11-11T13:00:00Z' },
    { id: 7, a: 'MOUZ', b: 'Virtus.pro', slug: 'csgo', t: '2026-11-11T14:00:00Z', stream: 'javascript:alert(1)' },
  ];
  assert.deepEqual(filterMatches(withStream, { onlyStream: true }).map(match => match.id), [5]);
  assert.equal(filterMatches(withStream, { onlyStream: false }).length, 3);
  assert.equal(filterMatches(withStream, { onlyStream: true, query: 'furia' }).length, 0);
  assert.equal(filterMatches(matches, { onlyStream: true }).length, 0);
  assert.deepEqual(matches.map(match => match.id), [1, 2, 3, 4], 'filter must not change the source');
});

test('filterMatches treats time boundaries as inclusive and excludes invalid match dates', () => {
  const from = '2026-11-11T10:00:00Z';
  const to = '2026-11-11T11:00:00Z';
  assert.deepEqual(filterMatches(matches, { from, to }).map(match => match.id), [1, 2]);
  assert.deepEqual(filterMatches(matches, { game: 'csgo', from, to }).map(match => match.id), [1]);
  assert.deepEqual(filterMatches(matches, { from: '2026-11-11T10:00:00.001Z', to }).map(match => match.id), [2]);
  assert.deepEqual(filterMatches(matches, { to: '2026-11-11T09:59:59Z' }), []);
  assert.deepEqual(filterMatches(matches, { from: '2026-11-12T10:00:00Z' }).map(match => match.id), [3]);
});

test('match statuses and page merging preserve live and updated scores', () => {
  assert.equal(matchKind({ status: 'running' }), 'live');
  assert.equal(matchKind({ status: 'finished' }), 'past');
  assert.equal(matchKind({ status: 'not_started' }), 'up');
  assert.equal(matchKind({ status: 'postponed' }), 'postponed');
  assert.equal(matchKind({ status: 'canceled' }), 'canceled');
  assert.equal(matchKind({ win: 'Spirit' }), 'past');
  const result = uniqueMatches([{ id: 1, x: 0 }, { id: 2, x: 1 }, { id: '1', x: 2 }]);
  assert.equal(result.length, 2);
  assert.equal(result.find(match => String(match.id) === '1').x, 2);
});

test('request gate aborts stale requests while leaving independent sections current', async () => {
  const gate = createRequestGate();
  const first = gate.begin('players');
  const news = gate.begin('news');
  let aborted = false;
  first.signal.addEventListener('abort', () => { aborted = true; });
  const second = gate.begin('players');
  assert.equal(aborted, true);
  assert.equal(first.signal.aborted, true);
  assert.equal(first.current(), false);
  assert.equal(second.current(), true);
  assert.equal(news.current(), true);
  const accepted = [];
  await Promise.all([
    Promise.resolve('old').then(value => { if (first.current()) accepted.push(value); }),
    Promise.resolve('new').then(value => { if (second.current()) accepted.push(value); }),
  ]);
  assert.deepEqual(accepted, ['new']);
  gate.cancel('players');
  assert.equal(second.signal.aborted, true);
  assert.equal(second.current(), false);
  assert.equal(news.current(), true);
  gate.cancel('unknown');
  assert.equal(gate.begin('players').current(), true);
});

test('favorites migrate legacy names, remove invalid values, and keep separate games', () => {
  const favorites = normalizeTeams([
    '  Spirit  ', 'spirit',
    { name: 'Falcons', game: 'csgo' }, { name: 'falcons', game: 'csgo' },
    { name: 'Falcons', game: 'dota2' },
    null, {}, { name: 123 }, { name: '   ' },
  ]);
  assert.equal(favorites.length, 3);
  assert.equal(isFollowed(favorites, 'SPIRIT', 'csgo'), true);
  assert.equal(isFollowed(favorites, 'Spirit', 'dota2'), true, 'legacy subscriptions apply across games');
  assert.equal(isFollowed(favorites, 'Falcons', 'valorant'), false);
  const after = toggleTeam(favorites, 'FALCONS', 'csgo');
  assert.equal(isFollowed(after, 'Falcons', 'csgo'), false);
  assert.equal(isFollowed(after, 'Falcons', 'dota2'), true);
  assert.equal(isFollowed(favorites, 'Falcons', 'csgo'), true, 'toggle must not mutate source');
  assert.equal(isFollowed(toggleTeam(after, 'Falcons', 'csgo'), 'Falcons', 'csgo'), true);
  assert.equal(isFollowed(toggleTeam(favorites, 'Spirit', 'csgo'), 'Spirit', 'csgo'), false);
  assert.deepEqual(normalizeTeams(null), []);
  assert.deepEqual(normalizeTeams({ name: 'Spirit' }), []);
});

test('safeURL accepts HTTPS only and blocks credentials and executable schemes', () => {
  assert.equal(safeURL('https://example.com/article?q=CS2#match'), 'https://example.com/article?q=CS2#match');
  for (const value of ['javascript:alert(1)', 'data:text/html,<h1>unsafe</h1>', 'http://example.com', '//example.com', '/local', 'https://user:password@example.com', 'https://user@example.com', '', null]) {
    assert.equal(safeURL(value), '', String(value));
  }
  assert.equal(escapeHTML('&<>"\''), '&amp;&lt;&gt;&quot;&#39;');
  assert.equal(escapeHTML('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  assert.equal(escapeHTML(null), '');
});

const calendarMatch = {
  id: 42, a: 'Team Spirit', b: 'Falcons', game: 'CS2', event: 'World Finals',
  t: '2026-11-11T10:00:00Z', bo: 3,
};
const fixedNow = new Date('2026-11-10T15:30:00Z');
const unfold = content => content.replace(/\r\n[ \t]/g, '');

test('calendarEvent produces UTC dates and duration, and rejects unknown start dates', () => {
  const event = calendarEvent(calendarMatch, fixedNow);
  assert.match(event, /DTSTAMP:20261110T153000Z\r\n/);
  assert.match(event, /DTSTART:20261111T100000Z\r\n/);
  assert.match(event, /DTEND:20261111T130000Z\r\n/);
  assert.match(calendarEvent({ ...calendarMatch, bo: 1 }, fixedNow), /DTEND:20261111T113000Z\r\n/);
  assert.ok(event.endsWith('END:VCALENDAR\r\n'));
  for (const t of ['', null, 'not-a-date']) assert.throws(() => calendarEvent({ ...calendarMatch, t }, fixedNow), /start is unknown/);
});

test('calendarEvent folds Cyrillic and emoji at 75 UTF-8 bytes without corrupting characters', () => {
  const title = 'Финал киберспорта 🏆 '.repeat(18);
  const event = calendarEvent({ ...calendarMatch, event: title, a: 'Команда '.repeat(20) }, fixedNow);
  const lines = event.split('\r\n');
  assert.ok(lines.some(line => line.startsWith(' ')), 'long fields must have continuation lines');
  for (const line of lines) assert.ok(Buffer.byteLength(line, 'utf8') <= 75, `line exceeds limit: ${Buffer.byteLength(line, 'utf8')}`);
  assert.ok(unfold(event).includes(`DESCRIPTION:${title}\r\n`));
  assert.equal(event.includes('\uFFFD'), false);
  assert.equal(Buffer.from(event, 'utf8').toString('utf8'), event);
});

test('calendarEvent escapes field delimiters and CRLF/LF/CR injection', () => {
  const event = unfold(calendarEvent({
    ...calendarMatch,
    a: 'Team, One; \\ academy',
    event: 'Final\r\nBEGIN:VEVENT\nATTENDEE:attacker\rEND:VEVENT',
    id: '42\nSUMMARY:injected',
  }, fixedNow));
  const lines = event.split('\r\n');
  assert.equal(lines.filter(line => line === 'BEGIN:VEVENT').length, 1);
  assert.equal(lines.filter(line => line === 'END:VEVENT').length, 1);
  assert.equal(lines.filter(line => line.startsWith('SUMMARY:')).length, 1);
  assert.equal(lines.some(line => line.startsWith('ATTENDEE:')), false);
  assert.ok(event.includes('SUMMARY:Team\\, One\\; \\\\ academy vs Falcons (CS2)'));
  assert.ok(event.includes('DESCRIPTION:Final\\nBEGIN:VEVENT\\nATTENDEE:attacker\\nEND:VEVENT'));
  assert.equal(event.replace(/\r\n/g, '').includes('\r'), false, 'bare carriage returns must be escaped too');
});

test('news game detection handles source, translations, explicit tags, and game boundaries', () => {
  const samples = [
    [{ src: 'HLTV', title: 'The new roster' }, 'csgo'],
    [{ title: 'Counter-Strike tournament' }, 'csgo'],
    [{ tt: 'Новости Доты', title: 'Roster changes' }, 'dota2'],
    [{ title: 'Валорант: новый состав' }, 'valorant'],
    [{ sum: 'League of Legends final' }, 'lol'],
    [{ title: 'Rainbow Six playoffs' }, 'r6siege'],
    [{ title: 'Overwatch final' }, 'ow'],
    [{ ts: 'Rocket League' }, 'rl'],
    [{ title: 'Call of Duty schedule' }, 'codmw'],
    [{ game: 'dota2', title: 'Team news' }, 'dota2'],
    [{ games: ['csgo', 'valorant'], title: 'Club news' }, 'valorant'],
  ];
  for (const [item, game] of samples) assert.equal(newsMatchesGame(item, game), true, `${game}: ${JSON.stringify(item)}`);
  assert.equal(newsMatchesGame({ title: 'A club announcement' }, 'all'), true);
  assert.equal(newsMatchesGame({ title: 'lollipop championship' }, 'lol'), false);
  assert.equal(newsMatchesGame({ title: 'Dota 2 final' }, 'csgo'), false);
  assert.equal(newsMatchesGame({}, 'unknown'), false);
});

test('streamEmbedURL builds Twitch embeds with a clean parent hostname (no scheme, no port)', () => {
  assert.equal(
    streamEmbedURL('https://www.twitch.tv/somelchannel', 'esports-pulse-news.vercel.app'),
    'https://player.twitch.tv/?channel=somelchannel&parent=esports-pulse-news.vercel.app&muted=true&autoplay=true',
  );
  // a full origin with scheme and port must be normalised down to the bare hostname
  assert.equal(
    streamEmbedURL('https://twitch.tv/nexon?utm_source=x', 'http://localhost:4173/some/path'),
    'https://player.twitch.tv/?channel=nexon&parent=localhost&muted=true&autoplay=true',
  );
  // VOD links embed via ?video= instead of ?channel=
  assert.equal(
    streamEmbedURL('https://www.twitch.tv/videos/1234567890', 'example.com'),
    'https://player.twitch.tv/?video=1234567890&parent=example.com&muted=true&autoplay=true',
  );
  // clips, directories and reserved sections cannot be embedded → empty string
  assert.equal(streamEmbedURL('https://www.twitch.tv/clips/SomeCoolClip', 'example.com'), '');
  assert.equal(streamEmbedURL('https://www.twitch.tv/directory/CS2', 'example.com'), '');
  assert.equal(streamEmbedURL('https://www.twitch.tv/', 'example.com'), '');
  // no hostname → nothing to embed
  assert.equal(streamEmbedURL('https://twitch.tv/channel', ''), '');
});

test('streamEmbedURL supports YouTube watch, live and youtu.be formats', () => {
  assert.equal(
    streamEmbedURL('https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'example.com'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0',
  );
  assert.equal(
    streamEmbedURL('https://youtu.be/dQw4w9WgXcQ?t=42s', 'example.com'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0',
  );
  assert.equal(
    streamEmbedURL('https://www.youtube.com/live/dQw4w9WgXcQ', 'example.com'),
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0',
  );
  // missing or malformed id → no embed instead of an empty player
  assert.equal(streamEmbedURL('https://www.youtube.com/watch', 'example.com'), '');
  assert.equal(streamEmbedURL('https://youtu.be/short', 'example.com'), '');
});

test('streamEmbedURL cleans Kick channels and refuses unsupported platforms', () => {
  assert.equal(
    streamEmbedURL('https://kick.com/some-channel?ref=share', 'example.com'),
    'https://player.kick.com/some-channel',
  );
  assert.equal(streamEmbedURL('https://www.kick.com//other//', 'example.com'), 'https://player.kick.com/other');
  assert.equal(streamEmbedURL('https://kick.com/', 'example.com'), '');
  assert.equal(streamEmbedURL('https://vkvideo.ru/video-123', 'example.com'), '');
  assert.equal(streamEmbedURL('javascript:alert(1)', 'example.com'), '');
  assert.equal(streamPlatform('https://m.youtube.com/watch?v=x'), 'youtube');
  assert.equal(streamPlatform('https://clips.twitch.tv/x'), 'twitch');
  assert.equal(streamPlatform('https://player.kick.com/x'), 'kick');
  assert.equal(streamPlatform('https://trovo.live/x'), '');
});

test('tournamentPeers lists same-league matches, skips the current match and invalid dates', () => {
  const now = Date.parse('2026-12-26T12:00:00.000Z');
  const items = [
    { id: 2, league: 'ti13', t: '2026-12-26T09:00:00.000Z' },
    { id: 3, league: 'ti13', t: '2026-12-26T18:00:00.000Z' },
    { id: 1, league: 'ti13', t: '2026-12-26T14:00:00.000Z' },
    { id: 4, league: 'ti13', t: '2026-12-25T18:00:00.000Z' },
    { id: 5, league: 'other-league', t: '2026-12-26T16:00:00.000Z' },
    { id: 6, league: 'ti13', t: 'not-a-date' },
    { id: 7, t: '2026-12-26T16:00:00.000Z' },
  ];
  // По умолчанию сначала ближайшие будущие (по возрастанию), затем недавние (по убыванию).
  assert.deepEqual(tournamentPeers(items, 'ti13', 1, false, now).map(p => p.id), [3, 2, 4]);
  // Для завершённого матча — недавние первыми.
  assert.deepEqual(tournamentPeers(items, 'ti13', 1, true, now).map(p => p.id), [2, 4, 3]);
  // Лиги сравниваются как строки: числовой leagueId тоже работает.
  assert.deepEqual(tournamentPeers([{ id: 9, league: 42, t: '2026-12-27T10:00:00.000Z' }], '42', 10, false, now).map(p => p.id), [9]);
});

test('tournamentPeers caps results at four matches and tolerates empty input', () => {
  const now = Date.parse('2026-12-26T12:00:00.000Z');
  const items = Array.from({ length: 6 }, (_, i) => ({ id: i, league: 'ti13', t: `2026-12-27T${10 + i}:00:00.000Z` }));
  assert.equal(tournamentPeers(items, 'ti13', -1, false, now).length, 4);
  assert.deepEqual(tournamentPeers([], 'ti13', 1, false, now), []);
  assert.deepEqual(tournamentPeers(null, 'ti13', 1, false, now), []);
});

test('teamFormH2H builds W/L form: newest first, correct won/opponent/score and capped at formLimit', () => {
  const now = Date.parse('2026-12-26T12:00:00.000Z');
  const items = [
    { id: 1, t: '2026-12-01T10:00:00.000Z', a: 'Astralis', b: 'NAVY', x: 16, y: 9, win: 'Astralis', event: 'EPL' },
    { id: 2, t: '2026-12-05T10:00:00.000Z', a: 'G2', b: 'Astralis', x: 8, y: 16, win: 'Astralis', event: 'IEM' },
    { id: 3, t: '2026-12-10T10:00:00.000Z', a: 'Astralis', b: 'FaZe', x: 13, y: 16, win: 'FaZe', event: 'BLAST' },
    { id: 4, t: '2026-12-15T10:00:00.000Z', a: 'Vitality', b: 'Astralis', x: 5, y: 1, win: null },
    { id: 5, t: '2026-12-20T10:00:00.000Z', a: 'Astralis', b: 'MOUZ', x: 19, y: 11, win: 'Astralis', event: 'ESL' },
  ];
  const { a, b, h2h } = teamFormH2H(items, 'Astralis', 'NAVY', { now });
  assert.equal(a.wins, 3);
  assert.equal(a.losses, 1);
  assert.deepEqual(a.results.map(r => r.id), [5, 3, 2, 1], 'newest first, unfinished match excluded');
  assert.deepEqual(a.results[0], { id: 5, won: true, opponent: 'MOUZ', scoreFor: 19, scoreAgainst: 11, event: 'ESL', t: '2026-12-20T10:00:00.000Z', slug: '' });
  assert.equal(a.results[1].won, false);
  assert.equal(a.results[1].scoreFor, 13);
  assert.equal(a.results[2].opponent, 'G2', 'side switch keeps score readable from the team perspective');
  assert.equal(b.wins, 0);
  assert.equal(b.losses, 1);
  assert.equal(h2h.played, 1);
});

test('teamFormH2H caps form at formLimit and respects the formLimit option', () => {
  const now = Date.parse('2026-12-26T12:00:00.000Z');
  const items = Array.from({ length: 8 }, (_, i) => ({
    id: i, t: `2026-12-${String(i + 1).padStart(2, '0')}T10:00:00.000Z`, a: 'NAVY', b: `Enemy${i}`, x: 16, y: i, win: 'NAVY'
  }));
  assert.equal(teamFormH2H(items, 'NAVY', 'Enemy0', { now }).a.results.length, 5, 'default limit is 5');
  assert.equal(teamFormH2H(items, 'NAVY', 'Enemy0', { now, formLimit: 3 }).a.results.length, 3);
  assert.equal(teamFormH2H(items, 'NAVY', 'Enemy0', { now, formLimit: 0 }).a.results.length, 0);
});

test('teamFormH2H computes head-to-head both ways and tolerates swaps, draws and limits', () => {
  const now = Date.parse('2026-12-26T12:00:00.000Z');
  const items = [
    { id: 1, t: '2026-11-01T10:00:00.000Z', a: 'NAVY', b: 'Astralis', x: 16, y: 10, win: 'NAVY' },
    { id: 2, t: '2026-11-10T10:00:00.000Z', a: 'Astralis', b: 'NAVY', x: 16, y: 4, win: 'Astralis' },
    { id: 3, t: '2026-11-20T10:00:00.000Z', a: 'NAVY', b: 'Astralis', x: null, y: null, win: null, status: 'not_started' },
  ];
  const direct = teamFormH2H(items, 'NAVY', 'Astralis', { now }).h2h;
  assert.equal(direct.played, 2, 'unfinished match never enters H2H');
  assert.equal(direct.winsA, 1);
  assert.equal(direct.winsB, 1);
  assert.deepEqual(direct.games.map(g => g.id), [2, 1], 'H2H newest first');
  const swapped = teamFormH2H(items, 'Astralis', 'NAVY', { now }).h2h;
  assert.equal(swapped.winsA, 1);
  assert.equal(swapped.winsB, 1);
  const capped = teamFormH2H([...items, { id: 4, t: '2026-12-01T10:00:00.000Z', a: 'Astralis', b: 'NAVY', x: 2, y: 3, win: 'NAVY' }], 'NAVY', 'Astralis', { now, h2hLimit: 2 }).h2h;
  assert.equal(capped.played, 2);
  assert.deepEqual(capped.games.map(g => g.id), [4, 2], 'the cap keeps the two most recent meetings');
  assert.equal(capped.winsA, 1);
  assert.equal(capped.winsB, 1);
  const empty = teamFormH2H([], 'NAVY', 'Astralis', { now });
  assert.equal(empty.a.results.length, 0);
  assert.equal(empty.h2h.played, 0);
  assert.equal(teamFormH2H(null, 'NAVY', 'Astralis', { now }).h2h.played, 0);
});

test('teamFormH2H excludes the current match and ignores case or padding differences', () => {
  const now = Date.parse('2026-12-26T12:00:00.000Z');
  const items = [
    { id: 7, t: '2026-12-02T10:00:00.000Z', a: '  NAVY ', b: 'Astralis', x: 16, y: 12, win: 'NAVY', event: 'IEM' },
    { id: 8, t: '2026-12-25T10:00:00.000Z', a: 'NAVY', b: 'Astralis', x: 16, y: 8, win: 'NAVY' },
  ];
  const withCurrent = teamFormH2H(items, 'navy', 'astralis', { matchId: 8, now });
  assert.equal(withCurrent.a.wins, 1, 'current match is not counted as history');
  assert.deepEqual(withCurrent.a.results.map(r => r.id), [7]);
  assert.equal(withCurrent.h2h.played, 1);
  assert.equal(teamFormH2H(items, 'NAVY', 'Astralis', { now }).a.wins, 2, 'normalisation makes matching case-insensitive');
});

const topTeamsFixture = () => {
  const match = (id, a, b, win, t, slug = 'csgo', status) => ({ id, a, b, win, t, slug, x: 2, y: 0, status });
  const now = Date.parse('2026-06-15T12:00:00Z');
  return {
    now,
    list: [
      match(1, 'NAVI', 'G2', 'NAVI', '2026-06-14T10:00:00Z'),
      match(2, 'NAVI', 'FaZe', 'NAVI', '2026-06-13T10:00:00Z'),
      match(3, 'Team Spirit', 'NaVi', 'NaVi', '2026-06-12T10:00:00Z'),
      match(4, 'Team Spirit', 'Falcons', 'Team Spirit', '2026-06-11T10:00:00Z'),
      match(5, 'Team Spirit', 'G2', 'Team Spirit', '2026-06-10T10:00:00Z'),
      match(6, 'Team Spirit', 'Vitality', 'Vitality', '2026-06-09T10:00:00Z'),
      match(7, 'G2', 'Falcons', 'Falcons', '2026-06-08T10:00:00Z'),
      match(8, 'G2', 'Falcons', 'G2', '2026-05-01T10:00:00Z'),
      match(9, 'MOUZ', 'Astralis', 'MOUZ', '2026-06-10T10:00:00Z', 'lol'),
      match(10, 'Heroic', 'Monte', null, '2026-06-11T10:00:00Z', 'csgo', 'not_started')
    ]
  };
};

test('topTeams ranks by win rate, wins and games', () => {
  const { list, now } = topTeamsFixture();
  const top = topTeams(list, { now, windowDays: 30, limit: 10 });
  assert.deepEqual(top.map(team => team.name), ['NAVI', 'MOUZ', 'Vitality', 'Team Spirit', 'Falcons', 'G2', 'Astralis', 'FaZe']);
  const navi = top[0];
  assert.equal(navi.played, 3);
  assert.equal(navi.wins, 3);
  assert.equal(navi.losses, 0);
  assert.equal(navi.winRate, 1);
  assert.equal(navi.slug, 'csgo');
  const spirit = top.find(team => team.name === 'Team Spirit');
  assert.equal(spirit.played, 4);
  assert.equal(spirit.wins, 2);
  assert.equal(spirit.winRate, 0.5);
  assert.equal(top.find(team => team.name === 'G2').played, 3);
});

test('topTeams respects game, period, limit and minGames filters', () => {
  const { list, now } = topTeamsFixture();
  assert.deepEqual(topTeams(list, { game: 'lol', now, windowDays: 30 }).map(team => team.name), ['MOUZ', 'Astralis']);
  assert.deepEqual(topTeams(list, { game: 'dota2', now, windowDays: 30 }), []);
  assert.equal(topTeams(list, { now, windowDays: 30, limit: 2 }).length, 2);
  assert.equal(topTeams(list, { now, windowDays: 30, minGames: 4 }).length, 1);
  const g2 = topTeams(list, { now, windowDays: 0 }).find(team => team.name === 'G2');
  assert.equal(g2.played, 4);
  assert.equal(g2.wins, 1);
  assert.equal(topTeams(list, { now, windowDays: 30 }).some(team => team.name === 'Heroic' || team.name === 'Monte'), false);
});

test('topTeams keeps the most common name casing and accepts grouped input', () => {
  const { list, now } = topTeamsFixture();
  const grouped = topTeams({ up: [], past: list }, { now, windowDays: 30 });
  assert.equal(grouped[0].name, 'NAVI');
  assert.equal(grouped[0].played, 3);
  assert.deepEqual(topTeams(null), []);
  assert.equal(topTeams(list, { now, windowDays: 30, limit: 1 }).length, 1);
});

const transferFixture = () => ({
  now: Date.parse('2026-06-15T12:00:00Z'),
  items: [
    { id: 1, title: 'Team Spirit signs new star AWPer for the summer split', date: '2026-06-14T10:00:00Z', categories: ['CS2'] },
    { id: 2, title: 'NAVI roster shake-up: two players benched', date: '2026-06-13T10:00:00Z' },
    { id: 3, title: 'karrigan departs from FaZe', date: '2026-06-10T10:00:00Z' },
    { id: 4, title: 'Состав Team Liquid: клуб подписал мидера и заменил керри', date: '2026-06-09T10:00:00Z', game: 'dota2' },
    { id: 5, title: 'Major quarterfinal preview: big maps expected', date: '2026-06-12T10:00:00Z' },
    { id: 6, title: 'Old transfer: player leaves the org', date: '2026-01-01T10:00:00Z' },
    { id: 7, title: 'Team Astralis departs to a new league', date: '2026-06-08T10:00:00Z', game: 'lol' }
  ]
});

test('transferNewsFilter picks fresh roster news by keywords and date', () => {
  const { items, now } = transferFixture();
  const result = transferNewsFilter(items, { now, sinceDays: 30 });
  assert.deepEqual(result.map(item => item.id), [1, 2, 3, 4, 7]);
  assert.equal(result[0].id, 1);
  assert.equal(result[result.length - 1].id, 7);
});

test('transferNewsFilter respects game, limit and unlimited period', () => {
  const { items, now } = transferFixture();
  assert.deepEqual(transferNewsFilter(items, { game: 'dota2', now, sinceDays: 30 }).map(item => item.id), [4]);
  assert.deepEqual(transferNewsFilter(items, { game: 'lol', now, sinceDays: 30 }).map(item => item.id), [7]);
  assert.equal(transferNewsFilter(items, { now, sinceDays: 30, limit: 3 }).length, 3);
  const all = transferNewsFilter(items, { now, sinceDays: 0, limit: 10 });
  assert.deepEqual(all.map(item => item.id), [1, 2, 3, 4, 7, 6]);
  assert.equal(all.some(item => item.id === 5), false, 'preview news is not a transfer');
});

test('MAIN_GAMES keeps the five main disciplines plus all', () => {
  const slugs = MAIN_GAMES.map(([slug]) => slug);
  assert.ok(slugs.includes('all'));
  for (const slug of ['csgo', 'dota2', 'valorant', 'lol', 'rl']) assert.ok(slugs.includes(slug), slug);
  assert.ok(MAIN_GAMES.length >= 6);
});

test('cleanTeamName normalizes broken team names', () => {
  assert.equal(cleanTeamName('Team Spirit'), 'Team Spirit');
  assert.equal(cleanTeamName('  Natus Vincere  '), 'Natus Vincere');
  assert.equal(cleanTeamName('Virtus.pro'), 'Virtus.pro');
  assert.equal(cleanTeamName('???'), '\u0411\u0435\u0437 \u043a\u043e\u043c\u0430\u043d\u0434\u044b');
  assert.equal(cleanTeamName('^_^'), '\u0411\u0435\u0437 \u043a\u043e\u043c\u0430\u043d\u0434\u044b');
  assert.equal(cleanTeamName('TBD'), '\u0411\u0435\u0437 \u043a\u043e\u043c\u0430\u043d\u0434\u044b');
  assert.equal(cleanTeamName(null), '\u0411\u0435\u0437 \u043a\u043e\u043c\u0430\u043d\u0434\u044b');
  assert.equal(cleanTeamName(''), '\u0411\u0435\u0437 \u043a\u043e\u043c\u0430\u043d\u0434\u044b');
  assert.equal(cleanTeamName('<empty>'), '\u0411\u0435\u0437 \u043a\u043e\u043c\u0430\u043d\u0434\u044b');
});

test('popularFromMatches ranks teams by match count and skips junk', () => {
  const matches = [
    { a: 'Team Alpha', b: 'Team Beta', aImg: 'a.png', slug: 'csgo', gn: 'CS2' },
    { a: 'Team Alpha', b: '???', aImg: 'a.png', slug: 'csgo', gn: 'CS2' },
    { a: 'Team Beta', b: 'Team Gamma', slug: 'dota2', gn: 'Dota 2' },
    null,
    { a: null, b: null },
  ];
  const result = popularFromMatches([matches]);
  assert.equal(result.fallback, true);
  assert.deepEqual(result.players, []);
  assert.equal(result.teams[0].name, 'Team Alpha');
  assert.equal(result.teams[0].n, undefined, 'internal counter is stripped');
  assert.equal(result.teams[0].img, 'a.png');
  assert.equal(result.teams.length, 4, 'junk excluded, same team in different games counted separately');
  const names = result.teams.map(team => team.name);
  assert.equal(names.includes('???'), false);
  assert.equal(names.filter(name => name === 'Team Beta').length, 2);
  assert.equal(result.teams.every(team => typeof team.game === 'string' && typeof team.gn === 'string'), true);
});

test('DATA_SOURCES ships 5+ vetted sources per discipline', () => {
  const disciplines = ['csgo', 'dota2', 'valorant', 'lol', 'rl'];
  for (const slug of disciplines) {
    const list = DATA_SOURCES[slug];
    assert.ok(Array.isArray(list) && list.length >= 5, `${slug} has 5+ sources`);
    for (const src of list) {
      assert.equal(typeof src.name, 'string');
      assert.ok(src.name.length > 0);
      assert.ok(src.url.startsWith('https://'), `${slug} source url is https`);
      assert.equal(typeof src.desc, 'string');
      assert.equal(typeof src.api, 'boolean');
    }
  }
});

test('sourcesForGame returns the discipline registry list', () => {
  for (const slug of ['csgo', 'dota2', 'valorant', 'lol', 'rl']) {
    const list = sourcesForGame(slug);
    assert.equal(list.length, DATA_SOURCES[slug].length);
    assert.ok(list.length >= 5);
  }
  assert.deepEqual(sourcesForGame('unknown-game'), []);
});

test('topPlayers picks leaders by rating per discipline', () => {
  const players = [
    { name: 's1mple', game: 'csgo', rating: 1.32 },
    { name: 'ZywOo', game: 'csgo', rating: 1.35 },
    { name: 'yatoro', game: 'dota2', rating: 71 },
    { name: 'TenZ', game: 'valorant', rating: 1.21 },
    { name: 'faker', game: 'lol', rating: 92 },
    { name: 'scotch', game: 'rl', rating: 1650 },
    { name: 'broken', game: 'csgo', rating: null },
    null,
  ];
  const cs2 = topPlayers(players, { game: 'csgo', limit: 3 });
  assert.deepEqual(cs2.map(p => p.name), ['ZywOo', 's1mple', 'broken'], 'sorted by rating desc, junk dropped');
  assert.equal(topPlayers(players, { game: 'dota2' })[0].name, 'yatoro');
  assert.equal(topPlayers(players, { game: 'all', limit: 5 }).length, 5, 'all picks top-5 across games');
  assert.deepEqual(topPlayers(null, { game: 'csgo' }), []);
  assert.deepEqual(topPlayers([], { game: 'csgo' }), []);
});
