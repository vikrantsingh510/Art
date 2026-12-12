'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { artworkStorefrontImageUrl, primaryArtworkImage } from '@/lib/media';
import {
  lerpMasterpieceRegion,
  masterpieceActiveIndex,
  masterpieceScrollProgress,
  masterpieceSectionHeightVh,
  masterpieceTransformStyle,
} from '@/lib/masterpiece-region';
import { artworkAspectRatio } from '@/lib/masterpiece-story';

const EMPTY_STEPS = [];

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
}

export function MasterpieceStoryExperience({
  artwork,
  story,
  preview = false,
  unpublished = false,
}) {
  const steps = Array.isArray(story?.steps) ? story.steps : EMPTY_STEPS;
  const sectionRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [manual, setManual] = useState(null);
  const [imageState, setImageState] = useState('loading');
  const reducedMotion = usePrefersReducedMotion();
  const image = primaryArtworkImage(artwork);
  const imageUrl = artworkStorefrontImageUrl(artwork, image);
  const aspect = artworkAspectRatio(artwork);
  const imageRef = useRef(null);

  useEffect(() => {
    const node = imageRef.current;
    if (node?.complete && node.naturalWidth > 0) {
      setImageState('ready');
    }
  }, [imageUrl]);

  const updateFromScroll = useCallback(() => {
    const section = sectionRef.current;
    if (!section || steps.length === 0) {
      return;
    }
    const next = masterpieceScrollProgress({
      sectionTop: section.getBoundingClientRect().top,
      sectionHeight: section.offsetHeight,
      viewportHeight: window.innerHeight,
      stepCount: steps.length,
    });
    setProgress(next);
  }, [steps.length]);

  useEffect(() => {
    updateFromScroll();
    window.addEventListener('scroll', updateFromScroll, { passive: true });
    window.addEventListener('resize', updateFromScroll);
    return () => {
      window.removeEventListener('scroll', updateFromScroll);
      window.removeEventListener('resize', updateFromScroll);
    };
  }, [updateFromScroll]);

  const effectiveProgress = manual == null ? progress : manual;
  const activeIndex = masterpieceActiveIndex(effectiveProgress, steps.length);
  const active = steps[activeIndex] || null;
  const fromIndex = Math.min(Math.max(steps.length - 2, 0), Math.floor(effectiveProgress));
  const region = useMemo(() => {
    if (steps.length === 0) {
      return null;
    }
    if (steps.length === 1 || reducedMotion) {
      return steps[activeIndex]?.region;
    }
    const start = steps[fromIndex];
    const end = steps[fromIndex + 1] || start;
    return lerpMasterpieceRegion(start.region, end.region, effectiveProgress - fromIndex);
  }, [activeIndex, effectiveProgress, fromIndex, reducedMotion, steps]);

  function goToStep(index) {
    const nextIndex = Math.min(steps.length - 1, Math.max(0, index));
    const section = sectionRef.current;
    if (!section) {
      setManual(nextIndex);
      return;
    }
    const tot = Math.max(1, section.offsetHeight - window.innerHeight * 0.85);
    const top = section.getBoundingClientRect().top + window.scrollY;
    const ratio = steps.length <= 1 ? 0 : nextIndex / (steps.length - 1);
    window.scrollTo({
      top: top + tot * ratio,
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
    setManual(null);
  }

  if (steps.length === 0) {
    return (
      <p className="notice" data-testid="masterpiece-story-empty">
        This story has no steps to preview yet.
      </p>
    );
  }

  const transform = region ? masterpieceTransformStyle(region) : null;

  return (
    <div className={`masterpiece-story ${preview ? 'is-preview' : ''}`} data-testid="masterpiece-story">
      {unpublished ? (
        <p className="masterpiece-unpublished" role="status">
          Unpublished preview — this story is not visible on the public artwork page.
        </p>
      ) : null}
      <section
        ref={sectionRef}
        className="masterpiece-story-scroll"
        style={{ height: `${masterpieceSectionHeightVh(steps.length)}vh` }}
        aria-label="Inside a masterpiece story"
      >
        <div className="masterpiece-story-sticky">
          <div className="masterpiece-story-art" data-testid="masterpiece-story-art">
            <div
              className="masterpiece-story-frame"
              style={aspect ? { aspectRatio: String(aspect) } : undefined}
            >
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  ref={imageRef}
                  src={imageUrl}
                  alt={image?.altText || artwork?.title || ''}
                  className={`masterpiece-story-image ${reducedMotion ? 'is-reduced' : ''}`}
                  style={imageState === 'ready' ? transform : undefined}
                  onLoad={() => setImageState('ready')}
                  onError={() => setImageState('error')}
                />
              ) : (
                <p className="masterpiece-story-status">No catalogue image is available.</p>
              )}
              {imageState === 'loading' && imageUrl ? (
                <p className="masterpiece-story-status">Loading the artwork…</p>
              ) : null}
              {imageState === 'error' ? (
                <p className="masterpiece-story-status" role="alert">
                  The artwork image could not be loaded.
                </p>
              ) : null}
            </div>
          </div>
          <div className="masterpiece-story-copy" aria-live="polite">
            <p className="masterpiece-story-kicker">
              {activeIndex + 1} / {steps.length}
            </p>
            <h2 className="masterpiece-story-heading">{active?.heading}</h2>
            <p className="masterpiece-story-body">{active?.description}</p>
            <div className="masterpiece-story-nav" role="navigation" aria-label="Story steps">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => goToStep(activeIndex - 1)}
                disabled={activeIndex === 0}
              >
                Previous detail
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => goToStep(activeIndex + 1)}
                disabled={activeIndex >= steps.length - 1}
              >
                Next detail
              </button>
            </div>
            <ol className="masterpiece-story-dots">
              {steps.map((step, index) => (
                <li key={`${step.heading}-${index}`}>
                  <button
                    type="button"
                    className={index === activeIndex ? 'is-active' : ''}
                    aria-current={index === activeIndex ? 'step' : undefined}
                    onClick={() => goToStep(index)}
                  >
                    {index + 1}. {step.heading}
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
