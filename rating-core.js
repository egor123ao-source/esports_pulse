// rating-core.js — «Мой рейтинг» (Unified Player Rating): чистая логика.
// Без DOM и без сети: нормализация показателей 5 дисциплин в единый
// сводный индекс скилла (0–100), тир-система и кодирование ссылок «Поделиться».

export const RATING_GAMES = ['csgo', 'dota2', 'valorant', 'lol', 'rl'];

export const GAME_LABELS = {
  csgo: 'CS2',
  dota2: 'Dota 2',
  valorant: 'Valorant',
  lol: 'League of Legends',
  rl: 'Rocket League',
};

// ---------- Утилиты ----------

export function clamp(v, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function pct(v) {
  return Math.round(clamp(v, 0, 100) * 10) / 10;
}

// ---------- Тир-система ----------

export const RATING_TIERS = [
  { key: 'pro', label: 'Pro', min: 99.5 },
  { key: 'challenger', label: 'Challenger', min: 95 },
  { key: 'master', label: 'Master', min: 80 },
  { key: 'diamond', label: 'Diamond', min: 65 },
  { key: 'platinum', label: 'Platinum', min: 50 },
  { key: 'gold', label: 'Gold', min: 35 },
  { key: 'silver', label: 'Silver', min: 20 },
  { key: 'bronze', label: 'Bronze', min: 0 },
];

export function tierFor(score) {
  const s = clamp(score, 0, 100);
  for (const t of RATING_TIERS) {
    if (s >= t.min) return { key: t.key, label: t.label };
  }
  return { key: 'bronze', label: 'Bronze' };
}

// ---------- Лестницы рангов ----------

export const RANKS = {
  csgo: [
    'Silver I', 'Silver II', 'Silver III', 'Silver IV',
    'Gold Nova I', 'Gold Nova II', 'Gold Nova III', 'Gold Nova Master',
    'Master Guardian I', 'Master Guardian II', 'Distinguished Master Guardian',
    'Legendary Eagle', 'Legendary Eagle Master', 'Supreme Master First',
    'Global Elite',
  ],
  valorant: [
    'Iron 1', 'Iron 2', 'Iron 3',
    'Bronze 1', 'Bronze 2', 'Bronze 3',
    'Silver 1', 'Silver 2', 'Silver 3',
    'Gold 1', 'Gold 2', 'Gold 3',
    'Platinum 1', 'Platinum 2', 'Platinum 3',
    'Diamond 1', 'Diamond 2', 'Diamond 3',
    'Ascendant 1', 'Ascendant 2', 'Ascendant 3',
    'Immortal 1', 'Immortal 2', 'Immortal 3',
    'Radiant',
  ],
  lol: [
    'Iron IV', 'Iron III', 'Iron II', 'Iron I',
    'Bronze IV', 'Bronze III', 'Bronze II', 'Bronze I',
    'Silver IV', 'Silver III', 'Silver II', 'Silver I',
    'Gold IV', 'Gold III', 'Gold II', 'Gold I',
    'Platinum IV', 'Platinum III', 'Platinum II', 'Platinum I',
    'Emerald IV', 'Emerald III', 'Emerald II', 'Emerald I',
    'Diamond IV', 'Diamond III', 'Diamond II', 'Diamond I',
    'Master', 'Grandmaster', 'Challenger',
  ],
  rl: [
    'Unranked',
    'Bronze I', 'Bronze II', 'Bronze III',
    'Silver I', 'Silver II', 'Silver III',
    'Gold I', 'Gold II', 'Gold III',
    'Platinum I', 'Platinum II', 'Platinum III',
    'Diamond I', 'Diamond II', 'Diamond III',
    'Champion I', 'Champion II', 'Champion III',
    'Grand Champion',
  ],
};

// Позиция на лестнице: ранг (0..max) + прогресс внутри ранга (0..100) → 0..100.
// Без валидного индекса ранга режим считается незаполненным (null).
export function rankLadderScore(game, rankIndex, intra) {
  const ranks = RANKS[game];
  if (!ranks) return null;
  const idx = Number(rankIndex);
  if (!Number.isFinite(idx)) return null;
  const max = ranks.length - 1;
  const i = clamp(idx, 0, max);
  const bonus = clamp(intra || 0, 0, 100) / 100;
  return pct(((i + bonus * 0.9) / max) * 100);
}

// ---------- CS2 ----------

// FACEIT: уровень 1–10 или ELO (1000 = L1, 2500+ = L10).
export function faceitLevelFromElo(elo) {
  const e = Number(elo);
  if (!Number.isFinite(e)) return null;
  return clamp(1 + ((e - 1000) / 1500) * 9, 1, 10);
}

export function faceitScore(input) {
  const i = input || {};
  let level = Number(i.level);
  if (!Number.isFinite(level) || level <= 0) {
    level = faceitLevelFromElo(i.elo);
  }
  if (level == null) return null;
  return pct(((clamp(level, 1, 10) - 1) / 9) * 100);
}

// Premier CS Rating: ~25 000 очков — потолок шкалы.
export function premierScore(rating) {
  const r = Number(rating);
  if (!Number.isFinite(r) || r <= 0) return null;
  return pct((clamp(r, 0, 25000) / 25000) * 100);
}

// ---------- Dota 2 ----------

export const DOTA_MEDALS = ['Herald', 'Guardian', 'Crusader', 'Archon', 'Legend', 'Ancient', 'Divine'];

// OpenDota rank_tier: 11–75 = медаль (1-я цифра) + звёзды (2-я), 80+ = Immortal.
export function dotaMedal(rankTier) {
  const n = Math.floor(Number(rankTier));
  if (!Number.isFinite(n) || n < 11 || n > 89) return null;
  if (n >= 80) return { medal: 'Immortal', stars: 5, score: 100 };
  const idx = Math.floor(n / 10) - 1;
  const stars = n % 10;
  return { medal: DOTA_MEDALS[idx], stars, score: pct(((idx + stars / 5) / 7.5) * 100) };
}

// Ranked MMR: 6 500 — середина шкалы, 13 000 — потолок (лидерборд выше).
export function dotaMMRScore(mmr) {
  const m = Number(mmr);
  if (!Number.isFinite(m) || m <= 0) return null;
  return pct((clamp(m, 0, 13000) / 13000) * 100);
}

// Impact-балл: KDA (кап 5.0) 60% + GPM (кап 700) 40%.
export function impactScore(input) {
  const i = input || {};
  const kda = Number(i.kda);
  const gpm = Number(i.gpm);
  if (!Number.isFinite(kda) && !Number.isFinite(gpm)) return null;
  const kdaScore = Number.isFinite(kda) ? clamp(kda / 5, 0, 1) * 100 : 50;
  const gpmScore = Number.isFinite(gpm) ? clamp(gpm / 700, 0, 1) * 100 : 50;
  return pct(kdaScore * 0.6 + gpmScore * 0.4);
}

// ---------- Valorant / LoL / Rocket League ----------

export function valorantCompetitiveScore(input) {
  const i = input || {};
  return rankLadderScore('valorant', i.rank, i.rr);
}

// Ранговый режим LoL: тир (Iron–Challenger) + эмблема/деление + LP 0–100.
export function lolScore(input) {
  const i = input || {};
  return rankLadderScore('lol', i.rank, i.lp);
}

export function rlScore(input) {
  const i = input || {};
  return rankLadderScore('rl', i.rank, i.mmr);
}

// Универсальный K/D (Deathmatch, Swiftplay и т.п.): K/D 2.0 — потолок.
export function kdScore(kd) {
  const n = Number(kd);
  if (!Number.isFinite(n) || n <= 0) return null;
  return pct((clamp(n, 0, 3) / 2) * 100);
}

// Прямая оценка 0–100 (Premier Valorant, ARAM, Turbo, турнирный ранг RL).
export function directScore(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return pct(n);
}

// ---------- Режимы и веса ----------

export const MODES = {
  csgo: [
    { key: 'faceit', label: 'FACEIT', weight: 0.35, kind: 'faceit' },
    { key: 'premier', label: 'Premier', weight: 0.3, kind: 'rating', auto: false },
    { key: 'mm', label: 'MM-звание', weight: 0.2, kind: 'ladder', ladder: 'csgo', auto: false },
    { key: 'wingman', label: 'Напарники', weight: 0.15, kind: 'faceit', auto: false },
  ],
  dota2: [
    { key: 'mm', label: 'Ranked MMR', weight: 0.35, kind: 'dota-mmr' },
    { key: 'allpick', label: 'All Pick', weight: 0.15, kind: 'direct', auto: false },
    { key: 'impact', label: 'Impact (KDA/GPM)', weight: 0.35, kind: 'impact' },
    { key: 'turbo', label: 'Turbo / Unranked', weight: 0.15, kind: 'direct', auto: false },
  ],
  valorant: [
    { key: 'competitive', label: 'Competitive', weight: 0.55, kind: 'valorant-comp' },
    { key: 'premier', label: 'Premier', weight: 0.3, kind: 'direct', auto: false },
    { key: 'dm', label: 'Deathmatch K/D', weight: 0.15, kind: 'kd', auto: false },
  ],
  lol: [
    { key: 'solo', label: 'Ranked Solo/Duo', weight: 0.45, kind: 'lol' },
    { key: 'flex', label: 'Ranked Flex', weight: 0.3, kind: 'lol' },
    { key: 'aram', label: 'ARAM / Clash', weight: 0.25, kind: 'direct', auto: false },
  ],
  rl: [
    { key: 'duel', label: 'Ranked 1v1', weight: 0.2, kind: 'rl-ladder' },
    { key: 'doubles', label: 'Ranked 2v2', weight: 0.4, kind: 'rl-ladder' },
    { key: 'standard', label: 'Ranked 3v3', weight: 0.3, kind: 'rl-ladder' },
    { key: 'tourney', label: 'Турнирный ранг', weight: 0.1, kind: 'direct', auto: false },
  ],
};

export function modeScore(game, modeKey, value) {
  const modes = MODES[game];
  const mode = modes && modes.find((m) => m.key === modeKey);
  if (!mode) return null;
  const v = value || {};
  switch (mode.kind) {
    case 'faceit': return faceitScore(v);
    case 'rating': return premierScore(v.rating);
    case 'ladder': return rankLadderScore(mode.ladder, v.rank, v.intra != null ? v.intra : (v.lp != null ? v.lp : (v.rr != null ? v.rr : v.mmr)));
    case 'valorant-comp': return valorantCompetitiveScore(v);
    case 'rl-ladder': return rlScore(v);
    case 'lol': return lolScore(v);
    case 'kd': return kdScore(v.kd);
    case 'impact': return impactScore(v);
    case 'dota-mmr': {
      const byMmr = dotaMMRScore(v.mmr);
      if (byMmr != null) return byMmr;
      const medal = dotaMedal(v.rankTier);
      return medal ? medal.score : null;
    }
    case 'direct': return directScore(v.score);
    default: return null;
  }
}

// ---------- Сводный индекс ----------

// values: { [modeKey]: {...} } — только заполненные режимы дают вклад;
// веса пересчитываются по фактически заполненным режимам.
export function computeRating(game, values) {
  const modes = MODES[game];
  if (!modes) return null;
  const v = values || {};
  const rows = [];
  let total = 0;
  let weightSum = 0;
  let autoWeightSum = 0;
  let autoTotal = 0;
  for (const mode of modes) {
    const score = modeScore(game, mode.key, v[mode.key]);
    const present = score != null;
    const auto = mode.auto !== false;
    rows.push({ key: mode.key, label: mode.label, weight: mode.weight, auto, score, present });
    if (present) {
      total += score * mode.weight;
      weightSum += mode.weight;
      if (auto) {
        autoTotal += score * mode.weight;
        autoWeightSum += mode.weight;
      }
    }
  }
  if (weightSum === 0) return { game, score: null, tier: null, modes: rows };
  const score = pct(total / weightSum);
  const manualOnly = autoWeightSum === 0;
  return {
    game,
    score,
    tier: tierFor(score),
    modes: rows,
    filled: rows.filter((r) => r.present).length,
    total: modes.length,
    // manualOnly — заполнены только ручные режимы: оценка предварительная, не «звёздная».
    manualOnly,
  };
}

// ---------- Ссылка «Поделиться рейтингом» ----------

// Состояние карточки (дискретина + режимы) → base64url в query-параметре rating=.
export function encodeState(state) {
  try {
    const json = JSON.stringify(state || {});
    return btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch (e) {
    return null;
  }
}

export function decodeState(encoded) {
  try {
    let s = String(encoded || '').replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    const parsed = JSON.parse(atob(s));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (e) {
    return null;
  }
}

export function shareLink(base, state) {
  const encoded = encodeState(state);
  const url = String(base || '');
  if (!encoded) return url;
  return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'rating=' + encoded;
}

export function stateFromQuery(search) {
  const q = String(search || '').replace(/^\?/, '');
  const params = new URLSearchParams(q);
  const enc = params.get('rating');
  return enc ? decodeState(enc) : null;
}
