// Only public, read-only data routes may pass through this proxy.
export const API_ORIGIN = 'https://esports-pulse-api.sdtwg.workers.dev';
export const API_ROUTES = new Set(['live', 'schedule', 'news', 'players', 'player', 'team', 'tournaments', 'tournament', 'match', 'search', 'popular']);
export function upstreamForUrl(raw) {
  const url = new URL(raw, 'http://preview.invalid');
  const route = url.pathname.slice('/api/'.length);
  if (!url.pathname.startsWith('/api/') || !API_ROUTES.has(route)) return null;
  return API_ORIGIN + '/' + route + url.search;
}
export async function proxyData(request, response) {
  const upstream = upstreamForUrl(request.url);
  if (!upstream) { response.writeHead(404); response.end(); return; }
  try {
    const result = await fetch(upstream, { signal: AbortSignal.timeout(18000), redirect: 'error', headers: { Accept: 'application/json' } });
    const body = await result.text();
    response.writeHead(result.status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch { response.writeHead(502, { 'Content-Type': 'application/json' }); response.end('{"error":"Data source unavailable"}'); }
}
