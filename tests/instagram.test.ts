import test from 'node:test';
import assert from 'node:assert/strict';
import { parseInstagramFeed } from '../src/lib/instagram-feed';

const post = (n: number, extra: Record<string, unknown> = {}) => ({
  id: `p${n}`, permalink: `https://www.instagram.com/p/abc${n}/`, mediaType: 'IMAGE', mediaUrl: `https://cdn.example/full-${n}.jpg`,
  sizes: { medium: { mediaUrl: `https://cdn.example/medium-${n}.webp` } }, caption: `Caption ${n}\n\nwith   spacing`, ...extra,
});

test('reads Behold feeds, prefers the medium image and tidies captions', () => {
  const posts = parseInstagramFeed({ username: 'the_lit_stays', posts: [post(1), post(2, { mediaType: 'CAROUSEL_ALBUM' })] });
  assert.equal(posts.length, 2);
  assert.deepEqual(posts[0], { id: 'p1', href: 'https://www.instagram.com/p/abc1/', image: 'https://cdn.example/medium-1.webp', caption: 'Caption 1 with spacing', kind: 'image' });
  assert.equal(posts[1].kind, 'album');
});

test('videos use a thumbnail, never the video file', () => {
  const [video] = parseInstagramFeed({ posts: [{ ...post(1, { mediaType: 'VIDEO', mediaUrl: 'https://cdn.example/v.mp4', thumbnailUrl: 'https://cdn.example/t.jpg' }), sizes: undefined }] });
  assert.equal(video.image, 'https://cdn.example/t.jpg');
  assert.equal(video.kind, 'video');
});

test('shows at most six posts and skips unsafe or incomplete ones', () => {
  const feed = { posts: [
    post(1, { permalink: 'javascript:alert(1)' }),
    post(2, { permalink: 'https://evil.example/p/x' }),
    { ...post(3), sizes: undefined, mediaUrl: 'http://insecure.example/a.jpg' },
    null, 'nope',
    ...Array.from({ length: 8 }, (_, i) => post(10 + i)),
  ] };
  const posts = parseInstagramFeed(feed);
  assert.equal(posts.length, 6);
  assert.deepEqual(posts.map(p => p.id), ['p10', 'p11', 'p12', 'p13', 'p14', 'p15']);
});

test('anything that is not a feed gives no posts', () => {
  for (const value of [null, {}, { posts: 'x' }, 'text', 42]) assert.deepEqual(parseInstagramFeed(value), []);
  assert.equal(parseInstagramFeed([post(1)]).length, 1);
});

import { instagramResponse, resetInstagramCache } from '../server/instagram';

const graph = { data: [
  { id: '1', media_type: 'IMAGE', media_url: 'https://scontent.cdninstagram.com/a.jpg', permalink: 'https://www.instagram.com/p/AAA/', caption: 'Pool day' },
  { id: '2', media_type: 'VIDEO', media_url: 'https://scontent.cdninstagram.com/v.mp4', thumbnail_url: 'https://scontent.cdninstagram.com/t.jpg', permalink: 'https://www.instagram.com/reel/BBB/' },
  { id: '3', media_type: 'CAROUSEL_ALBUM', media_url: 'https://scontent.cdninstagram.com/c.jpg', permalink: 'https://www.instagram.com/p/CCC/', caption: 'Album' },
] };
const env = { INSTAGRAM_ACCESS_TOKEN: 'SECRET-PAGE-TOKEN', INSTAGRAM_USER_ID: '17841427137659041' };

test('the endpoint reads the Graph API with the server token and returns only public post data', async () => {
  resetInstagramCache();
  const urls: string[] = [];
  const response = await instagramResponse({ env, fetchJson: async url => { urls.push(url); return graph; } });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control') || '', /s-maxage=3600/);
  const body = await response.text();
  assert.equal(body.includes('SECRET-PAGE-TOKEN'), false);
  assert.match(urls[0], /^https:\/\/graph\.facebook\.com\/v\d+\.\d+\/17841427137659041\/media\?/);
  const posts = parseInstagramFeed(JSON.parse(body));
  assert.deepEqual(posts.map(p => [p.kind, p.image, p.href]), [
    ['image', 'https://scontent.cdninstagram.com/a.jpg', 'https://www.instagram.com/p/AAA/'],
    ['video', 'https://scontent.cdninstagram.com/t.jpg', 'https://www.instagram.com/reel/BBB/'],
    ['album', 'https://scontent.cdninstagram.com/c.jpg', 'https://www.instagram.com/p/CCC/'],
  ]);
});

test('Instagram is asked at most once an hour, and a failure keeps the last good copy', async () => {
  resetInstagramCache();
  let now = 0; let calls = 0; let fail = false;
  const deps = { env, now: () => now, fetchJson: async () => { calls++; if (fail) throw new Error('token SECRET-PAGE-TOKEN expired'); return graph; } };
  await instagramResponse(deps); await instagramResponse(deps);
  assert.equal(calls, 1);
  now += 61 * 60 * 1000; fail = true;
  const stale = await instagramResponse(deps);
  assert.equal(stale.status, 200);
  assert.equal(parseInstagramFeed(await stale.json()).length, 3);
  assert.equal(calls, 2);
});

test('missing settings or a first failure give an empty feed, so the section stays hidden', async () => {
  resetInstagramCache();
  const missing = await instagramResponse({ env: {} });
  assert.equal(missing.status, 503);
  assert.deepEqual(await missing.json(), { posts: [] });
  const badId = await instagramResponse({ env: { ...env, INSTAGRAM_USER_ID: '../me' } });
  assert.equal(badId.status, 503);
  const failing = await instagramResponse({ env, fetchJson: async () => { throw new Error('SECRET-PAGE-TOKEN rejected'); } });
  assert.equal(failing.status, 502);
  assert.equal((await failing.text()).includes('SECRET'), false);
});
