// Reads an Instagram feed in Behold's JSON format (https://behold.so).
// The feed URL is public by design: it only lists posts that are already public on Instagram.
export const instagramFeedUrl = process.env.NEXT_PUBLIC_INSTAGRAM_FEED_URL?.trim() || '';

export type InstagramPost = { id: string; href: string; image: string; caption: string; kind: 'image' | 'video' | 'album' };

type RawSize = { mediaUrl?: unknown };
type RawPost = {
  id?: unknown; permalink?: unknown; mediaType?: unknown; isReel?: unknown;
  mediaUrl?: unknown; thumbnailUrl?: unknown; caption?: unknown; prunedCaption?: unknown;
  sizes?: { small?: RawSize; medium?: RawSize; large?: RawSize };
};

const httpsUrl = (value: unknown) => {
  if (typeof value !== 'string') return '';
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; } catch { return ''; }
};

export function parseInstagramFeed(data: unknown, limit = 6): InstagramPost[] {
  const raw = Array.isArray(data) ? data : (data as { posts?: unknown })?.posts;
  if (!Array.isArray(raw)) return [];
  const posts: InstagramPost[] = [];
  for (const item of raw as RawPost[]) {
    if (!item || typeof item !== 'object') continue;
    const video = item.mediaType === 'VIDEO';
    // Prefer a mid-sized copy; videos need their thumbnail, never the video file itself.
    const image = httpsUrl(item.sizes?.medium?.mediaUrl) || httpsUrl(item.sizes?.large?.mediaUrl) || httpsUrl(item.sizes?.small?.mediaUrl)
      || (video ? httpsUrl(item.thumbnailUrl) : httpsUrl(item.mediaUrl) || httpsUrl(item.thumbnailUrl));
    const href = httpsUrl(item.permalink);
    if (!image || !href || !/^https:\/\/(www\.)?instagram\.com\//.test(href)) continue;
    const caption = String((typeof item.prunedCaption === 'string' && item.prunedCaption) || (typeof item.caption === 'string' && item.caption) || '').replace(/\s+/g, ' ').trim();
    posts.push({ id: String(item.id ?? href), href, image, caption, kind: video ? 'video' : item.mediaType === 'CAROUSEL_ALBUM' ? 'album' : 'image' });
    if (posts.length >= limit) break;
  }
  return posts;
}
