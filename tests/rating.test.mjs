import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GAME_LABELS,
  RANKS,
  RATING_TIERS,
  clamp,
  computeRating,
  decodeState,
  directScore,
  dotaMedal,
  dotaMMRScore,
  encodeState,
  faceitLevelFromElo,
  faceitScore,
  impactScore,
  kdScore,
  modeScore,
  premierScore,
  rankLadderScore,
  shareLink,
  stateFromQuery,
  tierFor,
} from '../rating-core.js';

// ---------- clamp ----------

test('clamp constrains values and falls back on garbage', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(50, 0, 10), 10);
  assert.equal(clamp('x', 0, 10), 0);
  assert.equal(clamp('7', 0, 10), 7);
});

// ---------- tiers ----------

test('tierFor assigns all tiers on their boundaries', () => {
  assert.equal(tierFor(0).label, 'Bronze');
  assert.equal(tierFor(19.9).label, 'Bronze');
  assert.equal(tierFor(20).label, 'Silver');
  assert.equal(tierFor(35).label, 'Gold');
  assert.equal(tierFor(50).label, 'Platinum');
  assert.equal(tierFor(65).label, 'Diamond');
  assert.equal(tierFor(80).label, 'Master');
  assert.equal(tierFor(95).label, 'Challenger');
  assert.equal(tierFor(99.7).label, 'Pro');
  assert.equal(tierFor(100).label, 'Pro');
  assert.equal(tierFor(-10).label, 'Bronze');
  assert.equal(tierFor(500).label, 'Pro');
  assert.equal(tierFor('x').label, 'Bronze');
  assert.equal(RATING_TIERS.length, 8);
});

// ---------- CS2 ----------

test('faceitScore maps level 1..10 to 0..100', () => {
  assert.equal(faceitScore({ level: 1 }), 0);
  assert.equal(faceitScore({ level: 10 }), 100);
  assert.equal(faceitScore({ level: 7 }), 66.7);
  assert.equal(faceitScore({ level: 0 }), null);
  assert.equal(faceitScore({ level: 'x' }), null);
});

test('faceitScore derives level from FACEIT ELO when level is missing', () => {
  assert.equal(faceitLevelFromElo(1000), 1);
  assert.equal(faceitLevelFromElo(2500), 10);
  assert.equal(faceitLevelFromElo(1750), 5.5);
  assert.equal(faceitLevelFromElo(1200), 2.2);
  assert.equal(faceitScore({ elo: 2500 }), 100);
  assert.equal(faceitScore({ elo: 400 }), 0); // clamps to level 1
  assert.equal(faceitScore({ elo: 'x' }), null);
});

test('premierScore scales CS Rating toward the 25k cap', () => {
  assert.equal(premierScore(12500), 50);
  assert.equal(premierScore(25000), 100);
  assert.equal(premierScore(40000), 100);
  assert.equal(premierScore(0), null);
  assert.equal(premierScore('x'), null);
});

// ---------- Dota 2 ----------

test('dotaMedal maps OpenDota rank_tier digits to medals', () => {
  assert.deepEqual(dotaMedal(11), { medal: 'Herald', stars: 1, score: 2.7 });
  assert.deepEqual(dotaMedal(42), { medal: 'Archon', stars: 2, score: 45.3 });
  assert.equal(dotaMedal(75).medal, 'Divine');
  assert.equal(dotaMedal(75).score, 93.3);
  assert.deepEqual(dotaMedal(80), { medal: 'Immortal', stars: 5, score: 100 });
  assert.equal(dotaMedal(85).score, 100);
});

test('dotaMedal rejects values outside rank_tier range', () => {
  assert.equal(dotaMedal(5), null);
  assert.equal(dotaMedal(10), null);
  assert.equal(dotaMedal(90), null);
  assert.equal(dotaMedal('x'), null);
  assert.equal(dotaMedal(null), null);
});

test('dotaMMRScore scales MMR and rejects junk', () => {
  assert.equal(dotaMMRScore(6500), 50);
  assert.equal(dotaMMRScore(13000), 100);
  assert.equal(dotaMMRScore(20000), 100);
  assert.equal(dotaMMRScore(0), null);
  assert.equal(dotaMMRScore('x'), null);
});

test('impactScore blends KDA and GPM, tolerating missing parts', () => {
  assert.equal(impactScore({ kda: 5, gpm: 700 }), 100);
  assert.equal(impactScore({ kda: 2.5, gpm: 350 }), 50);
  assert.equal(impactScore({ kda: 5 }), 80); // KDA full, GPM default 50 -> 0.6*100+0.4*50
  assert.equal(impactScore({ gpm: 700 }), 70); // KDA default 50 -> 0.6*50+0.4*100
  assert.equal(impactScore({}), null);
});

// ---------- shared rank ladder ----------

test('rankLadderScore covers every rank list and clamps indices', () => {
  for (const game of ['csgo', 'valorant', 'lol', 'rl']) {
    const max = RANKS[game].length - 1;
    assert.equal(rankLadderScore(game, 0), 0);
    assert.equal(rankLadderScore(game, max), 100);
    assert.equal(rankLadderScore(game, -3), 0);
    assert.equal(rankLadderScore(game, max + 3), 100);
  }
  assert.equal(RANKS.csgo.length, 15);
  assert.equal(RANKS.valorant.length, 25);
  assert.equal(RANKS.lol.length, 31);
  assert.equal(RANKS.rl.length, 20);
});

test('rankLadderScore applies intra-tier bonus (LP/RR/MMR)', () => {
  // Valorant rank 12, RR 100% -> (12 + 0.9) / 24 = 53.8
  assert.equal(rankLadderScore('valorant', 12, 100), 53.8);
  assert.equal(rankLadderScore('valorant', 12, -20), 50); // bonus clamped
  assert.equal(rankLadderScore('wow', 3), null); // unknown game
  assert.equal(rankLadderScore('csgo', undefined), null); // missing rank -> mode absent
});

// ---------- Valorant / LoL / RL modes ----------

test('valorant and LoL and RL modes route through the ladder', () => {
  assert.equal(modeScore('valorant', 'competitive', { rank: 24 }), 100);
  assert.equal(modeScore('valorant', 'competitive', {}), null); // no rank -> absent
  assert.equal(modeScore('valorant', 'premier', { score: 77.7 }), 77.7);
  assert.equal(modeScore('valorant', 'dm', { kd: 2 }), 100);
  assert.equal(modeScore('valorant', 'dm', { kd: 1 }), 50);
  assert.equal(modeScore('valorant', 'dm', { kd: 0 }), null);
  assert.equal(modeScore('lol', 'solo', { rank: 30, lp: 50 }), 100);
  assert.equal(modeScore('lol', 'flex', { rank: 27 }), 90); // 27 / 30
  assert.equal(modeScore('rl', 'doubles', { rank: 19 }), 100); // 2v2 — режим из MODES.rl
  assert.equal(modeScore('lol', 'unknown', { rank: 1 }), null);
});

// ---------- computeRating ----------

test('computeRating rejects unknown games and empty values', () => {
  assert.equal(computeRating('wow', {}), null);
  const empty = computeRating('csgo', {});
  assert.equal(empty.score, null); // nothing filled -> no index yet
  assert.equal(empty.tier, null);
  assert.equal(empty.modes.length, 4);
  assert.ok(empty.modes.every(m => m.present === false));
});

test('computeRating csgo: single mode renormalizes to its weight', () => {
  const res = computeRating('csgo', { faceit: { level: 5 } });
  // L5 = 44.4 — единственная заполненная ветка FACEIT
  assert.equal(res.score, 44.4);
  assert.equal(res.tier.label, 'Gold');
});

test('computeRating csgo: all four modes with equal top scores give 100', () => {
  const res = computeRating('csgo', {
    faceit: { level: 10 },
    premier: { rating: 25000 },
    mm: { rank: 14 },
    wingman: { level: 10 },
  });
  assert.equal(res.score, 100);
  assert.equal(res.tier.label, 'Pro');
});

test('computeRating dota2: MMR-only path and medal fallback', () => {
  const res = computeRating('dota2', { mm: { mmr: 6500 } });
  assert.equal(res.score, 50);
  assert.equal(res.tier.label, 'Platinum'); // 50.0 = Platinum boundary
  const medalOnly = computeRating('dota2', { mm: { rankTier: 80 } });
  assert.equal(medalOnly.score, 100);
  assert.equal(medalOnly.tier.label, 'Pro');
});

test('computeRating mixes partial inputs without inflating the score', () => {
  const res = computeRating('dota2', { mm: { mmr: 6500 }, impact: { kda: 5, gpm: 700 } });
  // mm .35 * 50 + impact .35 * 100 -> (17.5 + 35) / 0.7 = 75
  assert.equal(res.score, 75);
  assert.equal(res.tier.label, 'Diamond'); // 75 ≥ 65 — граница Diamond
  const mixed = computeRating('dota2', { mm: { mmr: 3250 }, turbo: { score: 40 } });
  // .35*25 + .15*40 -> 8.75 + 6 = 14.75 / 0.5 = 29.5
  assert.equal(mixed.score, 29.5);
});

// ---------- share encoding ----------

test('encodeState/decodeState round-trip', () => {
  const state = { game: 'csgo', faceit: { level: 7 }, premier: { rating: 12345 } };
  const encoded = encodeState(state);
  assert.ok(typeof encoded === 'string');
  assert.ok(!encoded.includes('+') && !encoded.includes('/'));
  assert.deepEqual(decodeState(encoded), state);
});

test('shareLink appends rating param and stateFromQuery parses it back', () => {
  const state = { game: 'dota2', mm: { mmr: 9000 } };
  const link = shareLink('https://esports.pulse/rating.html', state);
  assert.ok(link.startsWith('https://esports.pulse/rating.html?rating='));
  assert.deepEqual(stateFromQuery(link.slice(link.indexOf('?'))), state);
  const withQuery = shareLink('https://esports.pulse/rating.html?x=1', state);
  assert.ok(withQuery.includes('&rating='));
  assert.equal(stateFromQuery(''), null);
  assert.equal(stateFromQuery('?other=1'), null);
  assert.equal(decodeState('not base64!!!'), null);
});
