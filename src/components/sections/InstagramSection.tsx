'use client';

import { useEffect, useRef, useState } from 'react';
import { site } from '@/lib/site-content';
import { instagramFeedUrl, parseInstagramFeed, type InstagramPost } from '@/lib/instagram-feed';
import { Arrow } from '../ui/Icons';

const handle = '@the_lit_stays';

// Latest Instagram posts, loaded when the section is about to scroll into view.
// Nothing shows until posts have loaded, so a missing or failing feed leaves no gap.
export function InstagramSection() {
  const [posts, setPosts] = useState<InstagramPost[] | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sentinel.current) return;
    const controller = new AbortController();
    const load = () => fetch(instagramFeedUrl, { signal: controller.signal, credentials: 'same-origin' })
      .then(response => (response.ok ? response.json() : Promise.reject(new Error('Feed unavailable'))))
      .then(data => setPosts(parseInstagramFeed(data)))
      .catch(() => { if (!controller.signal.aborted) setPosts([]); });
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); void load(); }
    }, { rootMargin: '600px 0px' });
    observer.observe(sentinel.current);
    return () => { observer.disconnect(); controller.abort(); };
  }, []);

  if (!posts || posts.length === 0) return <div ref={sentinel} aria-hidden="true"/>;
  return <section className="insta-section section-padding" aria-labelledby="insta-heading">
    <div className="insta-intro">
      <a className="insta-brand" href={site.instagram} target="_blank" rel="noopener noreferrer" aria-label="The LIT Stays on Instagram">
        <svg className="insta-glyph" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.4"/><circle className="insta-glyph-dot" cx="17.4" cy="6.6" r="1.15"/></svg>
        <span className="insta-logo" aria-hidden="true"/>
      </a>
      <h2 id="insta-heading">Moments from <em>the villas.</em></h2>
      <p className="insta-subheading">Sunny afternoons, poolside evenings and everything in between.</p>
    </div>
    <ul className="insta-grid">
      {posts.map(post => <li key={post.id}>
        <a href={post.href} target="_blank" rel="noopener noreferrer" className="insta-tile" aria-label={`${post.kind === 'video' ? 'Video' : post.kind === 'album' ? 'Photo album' : 'Photo'} on Instagram${post.caption ? `: ${post.caption.slice(0, 120)}` : ''}`}>
          {/* Instagram images come from the feed's CDN at their own sizes, so they are not resized here. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"/>
          {post.kind !== 'image' && <span className="insta-kind" aria-hidden="true">{post.kind === 'video'
            ? <svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>
            : <svg viewBox="0 0 24 24"><rect x="7" y="7" width="13" height="13" rx="2"/><path d="M4 16V5a1 1 0 0 1 1-1h11" fill="none" strokeWidth="2" stroke="currentColor"/></svg>}</span>}
          {post.caption && <span className="insta-caption" aria-hidden="true">{post.caption}</span>}
        </a>
      </li>)}
    </ul>
    <div className="insta-actions"><a className="button button-green" href={site.instagram} target="_blank" rel="noopener noreferrer">Follow {handle} <Arrow diagonal/></a></div>
  </section>;
}
