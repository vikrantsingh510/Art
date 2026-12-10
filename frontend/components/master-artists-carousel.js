'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  artistTraditionRegionLabel,
  isArtistVerified,
} from '@/lib/homepage-artists';
import { publicStorageUrl } from '@/lib/media';

function prefersReducedMotion() {
  return Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

function Chevron({ direction }) {
  const isPrev = direction === 'prev';
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d={isPrev ? 'M14.5 6.5 9 12l5.5 5.5' : 'M9.5 6.5 15 12l-5.5 5.5'}
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MasterArtistCard({ artist }) {
  const href = `/artists/${artist.slug}`;
  const portraitUrl = publicStorageUrl(artist.profileImagePath);
  const meta = artistTraditionRegionLabel(artist);
  const verified = isArtistVerified(artist);
  const alt = artist.profileImageAlt || `Portrait of ${artist.name}`;

  return (
    <article className="master-artists-card">
      <Link href={href} className="master-artists-link">
        <span className="master-artists-pic">
          {portraitUrl ? (
            <Image
              src={portraitUrl}
              alt={alt}
              fill
              unoptimized
              sizes="(min-width: 1280px) 280px, (min-width: 768px) 220px, 180px"
              className="object-cover"
            />
          ) : (
            <span className="master-artists-pic-empty" aria-hidden="true" />
          )}
        </span>
        <h3 className="font-display">{artist.name}</h3>
        {meta ? <p>{meta}</p> : null}
        {verified ? <span className="master-artists-verified">✓ Verified artist</span> : null}
      </Link>
    </article>
  );
}

export function MasterArtistsCarousel({ artists = [] } = {}) {
  const items = Array.isArray(artists) ? artists : [];
  const scrollerRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateEdges = useCallback(() => {
    const node = scrollerRef.current;
    if (!node) {
      setCanPrev(false);
      setCanNext(false);
      return;
    }
    const max = Math.max(0, node.scrollWidth - node.clientWidth);
    const left = node.scrollLeft;
    setCanPrev(left > 8);
    setCanNext(left < max - 8);
  }, []);

  useEffect(() => {
    const node = scrollerRef.current;
    if (!node) {
      return undefined;
    }
    updateEdges();
    node.addEventListener('scroll', updateEdges, { passive: true });
    const observer = typeof ResizeObserver === 'function'
      ? new ResizeObserver(updateEdges)
      : null;
    observer?.observe(node);
    window.addEventListener('resize', updateEdges);
    return () => {
      node.removeEventListener('scroll', updateEdges);
      observer?.disconnect();
      window.removeEventListener('resize', updateEdges);
    };
  }, [updateEdges, items.length]);

  function scrollByDirection(direction) {
    const node = scrollerRef.current;
    if (!node) {
      return;
    }
    const amount = Math.max(node.clientWidth * 0.8, 240);
    node.scrollBy({
      left: direction * amount,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }

  return (
    <div className="master-artists">
      <header className="home-hd master-artists-hd">
        <div>
          <p className="home-kick">The hands behind the work</p>
          <h2 id="master-artists-heading" className="font-display">
            Master artists
          </h2>
        </div>
        <div className="master-artists-toolbar">
          <div className="master-artists-arrows" data-testid="master-artists-controls">
            <button
              type="button"
              className="master-artists-arrow"
              aria-label="Previous artists"
              disabled={!canPrev}
              onClick={() => scrollByDirection(-1)}
            >
              <Chevron direction="prev" />
            </button>
            <button
              type="button"
              className="master-artists-arrow"
              aria-label="Next artists"
              disabled={!canNext}
              onClick={() => scrollByDirection(1)}
            >
              <Chevron direction="next" />
            </button>
          </div>
          <Link href="/artists" className="home-hd-link">
            All artists
          </Link>
        </div>
      </header>
      <div
        ref={scrollerRef}
        className="master-artists-row"
        data-testid="master-artists-row"
        tabIndex={0}
        role="region"
        aria-labelledby="master-artists-heading"
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') {
            event.preventDefault();
            scrollByDirection(-1);
          }
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            scrollByDirection(1);
          }
        }}
      >
        {items.map((artist) => (
          <MasterArtistCard key={artist.id} artist={artist} />
        ))}
      </div>
    </div>
  );
}
