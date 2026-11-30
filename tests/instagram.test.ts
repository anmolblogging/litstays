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
