'use client';

import Image from 'next/image';
import { useCallback, useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui';
import {
  HOMEPAGE_HERO_AUTOPLAY_MS,
  homepageHeroHeadingLines,
  nextHomepageHeroIndex,
  resolveHomepageHeroSlides,
  shouldHomepageHeroAutoplay,
} from '@/lib/homepage-hero';

function prefersReducedMotion() {
  return Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

export function HomepageHeroCarousel({ slides: incomingSlides = [] } = {}) {
  const slides = Array.isArray(incomingSlides) && incomingSlides.length > 0
    ? incomingSlides
    : resolveHomepageHeroSlides(null);
  const count = slides.length;
  const multi = count > 1;
  const labelId = useId();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const safeIndex = count > 0 ? ((index % count) + count) % count : 0;
  const preloadIndexes = new Set([
    0,
    safeIndex,
    nextHomepageHeroIndex(safeIndex, count, 1),
    nextHomepageHeroIndex(safeIndex, count, -1),
  ]);

  const go = useCallback((delta) => {
    setIndex((current) => nextHomepageHeroIndex(current, count, delta));
  }, [count]);

  const goTo = useCallback((nextIndex) => {
    if (nextIndex < 0 || nextIndex >= count) {
      return;
    }
    setIndex(nextIndex);
  }, [count]);

  useEffect(() => {
    const media = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(Boolean(media?.matches) || prefersReducedMotion());
    sync();
    media?.addEventListener?.('change', sync);
    return () => media?.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    const onVisibility = () => setHidden(Boolean(document.hidden));
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (!shouldHomepageHeroAutoplay({
      slideCount: count,
      reducedMotion,
      paused,
      hidden,
    })) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setIndex((current) => nextHomepageHeroIndex(current, count, 1));
    }, HOMEPAGE_HERO_AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [count, reducedMotion, paused, hidden, safeIndex]);

  function handleKeyDown(event) {
    if (!multi) {
      return;
    }
    const target = event.target;
    if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]')) {
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      go(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      go(-1);
    }
  }

  const current = slides[safeIndex] || slides[0];

  return (
    <section
      className="hero-frame relative w-full -mt-[7.5rem] overflow-hidden bg-plum"
      aria-roledescription="carousel"
      aria-labelledby={labelId}
      tabIndex={multi ? 0 : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setPaused(false);
        }
      }}
      onKeyDown={handleKeyDown}
    >
      <p id={labelId} className="sr-only">Homepage exhibition banner</p>
      <div className="sr-only" aria-live="polite">
        {multi ? `Slide ${safeIndex + 1} of ${count}: ${current?.heading || ''}` : current?.heading || ''}
      </div>

      <div className="hero-slides">
        {slides.map((slide, slideIndex) => {
          const active = slideIndex === safeIndex;
          const shouldRenderImage = active || preloadIndexes.has(slideIndex);
          const headingLines = homepageHeroHeadingLines(slide.heading);
          return (
            <div
              key={slide.id || slideIndex}
              className={`hero-slide${active ? ' is-active' : ''}`}
              aria-hidden={active ? undefined : 'true'}
            >
              {shouldRenderImage ? (
                <Image
                  src={slide.src}
                  alt={slide.alt}
                  fill
                  priority={slideIndex === 0}
                  loading={slideIndex === 0 ? 'eager' : 'lazy'}
                  sizes="100vw"
                  {...(slide.unoptimized ? { unoptimized: true } : {})}
                  className="object-cover object-center"
                />
              ) : (
                <div className="absolute inset-0 bg-plum" aria-hidden="true" />
              )}
              <div className="hero-veil" aria-hidden="true" />
              <div className="hero-copy-shell page-shell">
                <div className="hero-copy">
                  {slide.kicker ? <p className="hero-kick">{slide.kicker}</p> : null}
                  <h1 className="font-display">
                    {headingLines.map((line, lineIndex) => (
                      <span key={`${slide.id}-line-${lineIndex}`}>
                        {lineIndex > 0 ? <br /> : null}
                        {line}
                      </span>
                    ))}
                  </h1>
                  {slide.description ? <p className="hero-lede">{slide.description}</p> : null}
                  <div className="hero-actions">
                    <Button href={slide.ctaHref}>{slide.ctaLabel}</Button>
                    {slide.ctaSecondaryLabel && slide.ctaSecondaryHref ? (
                      <Button href={slide.ctaSecondaryHref} variant="secondary">
                        {slide.ctaSecondaryLabel}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {multi ? (
        <>
          <div className="hero-dots" role="tablist" aria-label="Hero slides">
            {slides.map((slide, slideIndex) => (
              <button
                key={`dot-${slide.id || slideIndex}`}
                type="button"
                role="tab"
                className={slideIndex === safeIndex ? 'is-active' : undefined}
                aria-label={`Show slide ${slideIndex + 1} of ${count}: ${slide.heading}`}
                aria-selected={slideIndex === safeIndex}
                onClick={() => goTo(slideIndex)}
              />
            ))}
          </div>
          <div className="hero-nav">
            <button type="button" aria-label="Previous slide" onClick={() => go(-1)}>
              ‹
            </button>
            <button type="button" aria-label="Next slide" onClick={() => go(1)}>
              ›
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}
