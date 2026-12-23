const HOUR = 60 * 60 * 1000;
const isDate = value => typeof value === 'string' && Number.isFinite(Date.parse(value));

export function tournamentStatus({ b, e, s, runningMatchAt }, now = Date.now()) {
  const begin = Date.parse(b), end = Date.parse(e), match = Date.parse(runningMatchAt);
  if (Number.isFinite(begin) && Number.isFinite(end) && end < begin) return 'unknown';
  if (end <= now) return 'past';
  if (begin > now) return 'up';
  if (match <= now && now - match < 18 * HOUR) return 'run';
  if (s === 'run' && begin <= now && end > now) return 'run';
  return 'unknown';
}

export function tournamentMatchDates(matches, now = Date.now()) {
  const dates = { lastMatchAt: null, runningMatchAt: null };
  for (const match of Array.isArray(matches) ? matches : []) {
    if (!match) continue;
    const key = match.status === 'finished' ? 'lastMatchAt' : match.status === 'running' ? 'runningMatchAt' : null;
    const date = match.status === 'finished' ? match.end_at || match.begin_at : match.begin_at;
    if (key && isDate(date) && Date.parse(date) <= now && (!dates[key] || Date.parse(date) > Date.parse(dates[key]))) dates[key] = date;
  }
  return dates;
}

const excludedSections = /^\/(?:anime|gta|roblox|lego|entertainment|tv-movies|gaming-tech|tech)(?:\/|$)/i;
const excludedTitles = /\b(?:GTA\s*(?:VI|6)|Grand Theft Auto|One Piece|Roblox|LEGO|PS5\s*Pro|redeem(?:able)? codes?|promo codes?|chapter \d+ spoilers?)\b|промокод|код[ыа]? активации|ван пис|спойлер[ыа]? главы/iu;
const competition = /\b(?:esports?|tournaments?|qualifiers?|playoffs?|majors?|grand finals?|semi[- ]?finals?|championships?|rosters?|standings|scrims?|matchups?|bo[1357]|RLCS|LCK|LPL|LEC|LCS|VCT|IEM|BLAST Premier|PGL|ESL Pro League|ESL One|The International|DreamLeague|Riot Games Arena|LTA|CDL|FISSURE Universe)\b|киберспорт|квалифик|турнир|плей[ -]?офф|гранд[ -]?финал|чемпионат|матч(?:е|и|а|у|ей|ем|\b)|ростер|состав[аеуы]?\s+(?:команд|по CS|по Dota)|мажор|мейджор|подписал[аи]?\s+игрок|покинул[аи]?\s+состав/iu;
const competitiveSection = /(?:^|[/:\s-])(?:esports|competitive gaming|pro scene|counter-strike esports|valorant esports|rlcs|киберспорт)(?=$|[/:\s-])/iu;
const utilityTitle = /^\s*(?:how to (?:unlock|get|redeem|download)|best (?:settings|loadouts)|all (?:active )?codes)|промокод|патчноут|системные требования/iu;

export function isEsportsArticle(item) {
  if (!item?.title) return false;
  let url;
  try { url = new URL(String(item.link).replaceAll('&amp;', '&')); } catch { return false; }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return false;

  const host = url.hostname.replace(/^www\./, '');
  if (host === 'dexerto.com' && excludedSections.test(url.pathname)) return false;
  if (excludedTitles.test(item.title) || utilityTitle.test(item.title)) return false;
  if (host === 'hltv.org' && url.pathname.startsWith('/news/')) return true;
  const categories = Array.isArray(item.categories) ? item.categories : [];
  return categories.some(category => competitiveSection.test(category))
    || competitiveSection.test(url.pathname.split('/').slice(0, -1).join('/'))
    || competition.test(item.title)
    || competition.test(item.sum || '');
}
