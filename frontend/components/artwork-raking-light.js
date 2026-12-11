'use client';

import Link from 'next/link';
import { useId, useMemo, useState } from 'react';
import { ArtworkImage } from '@/components/artwork-image';
import {
  RAKING_LIGHT_ANGLES,
  RAKING_LIGHT_COPY,
  RAKING_LIGHT_POSITION_LABELS,
  RAKING_LIGHT_VIEWING_HREF,
  completeRakingLight,
  rakingLightAlt,
  rakingLightAngleAtIndex,
  rakingLightSliderIndex,
  rakingLightVisibleAngles,
} from '@/lib/raking-light';

export function ArtworkRakingLight({ artwork, children }) {
  const set = completeRakingLight(artwork);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(1);
  const [failed, setFailed] = useState({});
  const sliderId = useId();
  const headingId = useId();
  const selectedIndex = rakingLightSliderIndex(index);
  const selectedAngle = rakingLightAngleAtIndex(selectedIndex);

  const visibleAngles = useMemo(() => {
    if (!set || !open) {
      return [];
    }
    return rakingLightVisibleAngles(selectedAngle);
  }, [open, selectedAngle, set]);

  if (!set) {
    return children;
  }

  function moveSlider(next) {
    setIndex(rakingLightSliderIndex(next));
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown' || event.key === 'Home') {
      event.preventDefault();
      moveSlider(event.key === 'Home' ? 0 : selectedIndex - 1);
      return;
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'End') {
      event.preventDefault();
      moveSlider(event.key === 'End' ? 2 : selectedIndex + 1);
    }
  }

  function exit() {
    setOpen(false);
    setIndex(1);
    setFailed({});
  }

  return (
    <div className="space-y-4" id="raking-light">
      {open ? (
        <section
          className="raking-light"
          id="raking-light-inspector"
          aria-labelledby={headingId}
          data-testid="raking-light-inspector"
        >
          <div className="raking-light-copy">
            <p className="label-sm text-patina">Buy with confidence</p>
            <h2 id={headingId} className="font-display text-2xl italic">{RAKING_LIGHT_COPY.heading}</h2>
            <p className="raking-light-disclosure">{RAKING_LIGHT_COPY.disclosure}</p>
          </div>
          <div className="raking-light-stage">
            {RAKING_LIGHT_ANGLES.map((angle) => {
              const image = set.images[angle];
              const active = angle === selectedAngle;
              const shouldRender = visibleAngles.includes(angle);
              if (!shouldRender) {
                return null;
              }
              return (
                <div
                  key={image.id || angle}
                  className={`raking-light-layer${active ? ' is-active' : ''}`}
                  aria-hidden={!active}
                >
                  {failed[angle] ? (
                    <div className="raking-light-fallback" role={active ? 'alert' : undefined}>
                      {active ? RAKING_LIGHT_COPY.error : null}
                    </div>
                  ) : (
                    <ArtworkImage
                      artwork={artwork}
                      image={{
                        ...image,
                        altText: rakingLightAlt(artwork, angle),
                      }}
                      variant="detail"
                      fit="physical"
                      hover={false}
                      priority={active}
                      sizes="(min-width: 768px) 55vw, 100vw"
                      onError={() => setFailed((current) => ({ ...current, [angle]: true }))}
                    />
                  )}
                </div>
              );
            })}
            <span className="sr-only" aria-live="polite">
              {failed[selectedAngle] ? RAKING_LIGHT_COPY.error : `${RAKING_LIGHT_POSITION_LABELS[selectedAngle]} lighting photograph`}
            </span>
          </div>
          <div className="raking-light-control">
            <label className="raking-light-slider" htmlFor={sliderId}>
              <span className="sr-only">{RAKING_LIGHT_COPY.sliderLabel}</span>
              <input
                id={sliderId}
                type="range"
                min="0"
                max="2"
                step="1"
                value={selectedIndex}
                aria-valuemin={0}
                aria-valuemax={2}
                aria-valuenow={selectedIndex}
                aria-valuetext={RAKING_LIGHT_POSITION_LABELS[selectedAngle]}
                aria-label={RAKING_LIGHT_COPY.sliderLabel}
                onChange={(event) => moveSlider(event.target.value)}
                onInput={(event) => moveSlider(event.target.value)}
                onKeyDown={onKeyDown}
              />
            </label>
            <div className="raking-light-ticks" role="group" aria-label={RAKING_LIGHT_COPY.sliderLabel}>
              {RAKING_LIGHT_ANGLES.map((angle, angleIndex) => (
                <button
                  key={angle}
                  type="button"
                  className={`raking-light-tick${angle === selectedAngle ? ' is-active' : ''}`}
                  aria-pressed={angle === selectedAngle}
                  onClick={() => moveSlider(angleIndex)}
                >
                  {RAKING_LIGHT_POSITION_LABELS[angle]}
                </button>
              ))}
            </div>
          </div>
          <p className="raking-light-viewing">
            For live side lighting on a call,{' '}
            <Link href={RAKING_LIGHT_VIEWING_HREF} className="text-link">{RAKING_LIGHT_COPY.viewingCta}</Link>.
          </p>
        </section>
      ) : children}
      <button
        type="button"
        className="btn-secondary w-full"
        aria-pressed={open}
        aria-controls="raking-light"
        data-testid="raking-light-toggle"
        onClick={() => (open ? exit() : setOpen(true))}
      >
        {open ? RAKING_LIGHT_COPY.exit : RAKING_LIGHT_COPY.control}
      </button>
    </div>
  );
}

export default ArtworkRakingLight;
