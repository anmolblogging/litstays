// Latest posts from the Lit Stays Instagram account, read through Meta's Graph API
// with the permanent Page access token. The token stays on the server; visitors only
// get public post data (image, caption, link).

type GraphMedia = { id?: string; caption?: string; media_type?: string; media_url?: string; thumbnail_url?: string; permalink?: string };
type FeedPost = { id: string; permalink: string; mediaType: string; mediaUrl?: string; thumbnailUrl?: string; caption: string };
type Dependencies = { env?: Record<string, string | undefined>; now?: () => number; fetchJson?: (url: string, signal: AbortSignal) => Promise<unknown> };

const GRAPH = 'https://graph.facebook.com/v27.0';
const CACHE_MS = 60 * 60 * 1000;
let cached: { expires: number; body: string } | null = null;

export function resetInstagramCache() { cached = null; }

export function toFeedPosts(data: unknown, limit = 12): FeedPost[] {
  const items = (data as { data?: unknown })?.data;
  if (!Array.isArray(items)) throw new Error('Unexpected Instagram response');
  return (items as GraphMedia[]).filter(item => item && item.id && item.permalink).slice(0, limit).map(item => ({
    id: String(item.id),
    permalink: String(item.permalink),
    mediaType: String(item.media_type || 'IMAGE'),
    mediaUrl: item.media_url,
    thumbnailUrl: item.thumbnail_url,
    caption: String(item.caption || ''),
  }));
}

export async function instagramResponse(dependencies: Dependencies = {}): Promise<Response> {
  const env = dependencies.env ?? process.env;
  const now = dependencies.now ?? Date.now;
  const headers = { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' };
  // The CDN keeps a copy for an hour, so Instagram is asked only a few times a day.
  const ok = (body: string) => new Response(body, { status: 200, headers: { ...headers, 'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400' } });
  const unavailable = (status: number) => new Response(JSON.stringify({ posts: [] }), { status, headers: { ...headers, 'Cache-Control': 'public, max-age=60, s-maxage=300' } });

  if (cached && cached.expires > now()) return ok(cached.body);
  const token = env.INSTAGRAM_ACCESS_TOKEN?.trim();
  const userId = env.INSTAGRAM_USER_ID?.trim();
  if (!token || !userId || !/^\d+$/.test(userId)) return unavailable(503);

  const url = `${GRAPH}/${userId}/media?${new URLSearchParams({ fields: 'id,caption,media_type,media_url,thumbnail_url,permalink', limit: '12', access_token: token })}`;
  const fetchJson = dependencies.fetchJson ?? (async (target: string, signal: AbortSignal) => {
    const response = await fetch(target, { signal, cache: 'no-store' });
    if (!response.ok) throw new Error(`Instagram responded ${response.status}`);
    return response.json();
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const body = JSON.stringify({ posts: toFeedPosts(await fetchJson(url, controller.signal)) });
    cached = { expires: now() + CACHE_MS, body };
    return ok(body);
  } catch {
    // Serve the last good copy rather than nothing, if there is one.
    return cached ? ok(cached.body) : unavailable(502);
  } finally {
    clearTimeout(timer);
  }
}
