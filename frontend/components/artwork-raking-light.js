'use client';

import Link from 'next/link';
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ArtworkImage } from '@/components/artwork-image';
import {
  RAKING_LIGHT_ANGLES,
  RAKING_LIGHT_COPY,
  RAKING_LIGHT_POSITION_LABELS,
  RAKING_LIGHT_VIEWING_HREF,
  completeRakingLight,
  rakingLayerOpacities,
  rakingLightAlt,
  rakingLightAngleAtIndex,
  rakingLightSliderIndex,
  rakingPositionFromClientX,
  rakingPositionFromGamma,
  rakingVisibleAnglesForPosition,
  snapRakingPosition,
} from '@/lib/raking-light';

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function deviceOrientationSupported() {
  return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
}

function subscribeReducedMotion(callback) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener?.('change', callback);
  return () => media.removeEventListener?.('change', callback);
}

function subscribeOrientation(callback) {
  if (typeof window === 'undefined') {
    return () => {};
  }
  window.addEventListener('orientationchange', callback);
  return () => window.removeEventListener('orientationchange', callback);
}

export function ArtworkRakingLight({ artwork, children }) {
  const set = completeRakingLight(artwork);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(1);
  const [failed, setFailed] = useState({});
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    () => false,
  );
  const orientationAvailable = useSyncExternalStore(
    subscribeOrientation,
    deviceOrientationSupported,
    () => false,
  );
  const [tiltEnabled, setTiltEnabled] = useState(false);
  const [tiltMessage, setTiltMessage] = useState('');
  const sliderId = useId();
  const headingId = useId();
  const stageRef = useRef(null);
  const livePosition = snapRakingPosition(position, { reducedMotion });
  const selectedIndex = rakingLightSliderIndex(livePosition);
  const selectedAngle = rakingLightAngleAtIndex(selectedIndex);
  const opacities = rakingLayerOpacities(livePosition);

  const visibleAngles = useMemo(() => {
    if (!set || !open) {
      return [];
    }
    if (reducedMotion) {
      return [selectedAngle];
    }
    return rakingVisibleAnglesForPosition(livePosition);
  }, [livePosition, open, reducedMotion, selectedAngle, set]);

  useEffect(() => {
    if (!tiltEnabled || reducedMotion) {
      return undefined;
    }
    function onOrient(event) {
      const next = rakingPositionFromGamma(event.gamma);
      if (next == null) {
        return;
      }
      setPosition(next);
    }
    window.addEventListener('deviceorientation', onOrient);
    return () => window.removeEventListener('deviceorientation', onOrient);
  }, [reducedMotion, tiltEnabled]);

  if (!set) {
    return children;
  }

  function moveSlider(next) {
    setPosition(snapRakingPosition(next, { reducedMotion }));
  }

  function onKeyDown(event) {
    const step = reducedMotion ? 1 : 0.1;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      moveSlider(livePosition - step);
      return;
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveSlider(livePosition + step);
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      moveSlider(0);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      moveSlider(2);
    }
  }

  function onStagePointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    event.preventDefault();
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    stage.setPointerCapture?.(event.pointerId);
    moveSlider(rakingPositionFromClientX(event.clientX, stage.getBoundingClientRect()));
  }

  function onStagePointerMove(event) {
    if (!stageRef.current?.hasPointerCapture?.(event.pointerId)) {
      return;
    }
    moveSlider(rakingPositionFromClientX(event.clientX, stageRef.current.getBoundingClientRect()));
  }

  async function onTiltToggle() {
    if (tiltEnabled) {
      setTiltEnabled(false);
      setTiltMessage('');
      return;
    }
    if (!deviceOrientationSupported()) {
      setTiltMessage(RAKING_LIGHT_COPY.tiltUnsupported);
      return;
    }
    try {
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        const result = await DeviceOrientationEvent.requestPermission();
        if (result !== 'granted') {
          setTiltEnabled(false);
          setTiltMessage(RAKING_LIGHT_COPY.tiltDenied);
          return;
        }
      }
      setTiltEnabled(true);
      setTiltMessage('');
    } catch {
      setTiltEnabled(false);
      setTiltMessage(RAKING_LIGHT_COPY.tiltDenied);
    }
  }

  function exit() {
    setOpen(false);
    setPosition(1);
    setFailed({});
    setTiltEnabled(false);
    setTiltMessage('');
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
            {reducedMotion ? (
              <p className="raking-light-disclosure">{RAKING_LIGHT_COPY.reducedMotionNote}</p>
            ) : null}
          </div>
          <div
            ref={stageRef}
            className="raking-light-stage is-interactive"
            role="slider"
            tabIndex={0}
            aria-label={RAKING_LIGHT_COPY.stageLabel}
            aria-valuemin={0}
            aria-valuemax={2}
            aria-valuenow={Number(livePosition.toFixed(2))}
            aria-valuetext={RAKING_LIGHT_POSITION_LABELS[selectedAngle]}
            data-testid="raking-light-stage"
            onPointerDown={onStagePointerDown}
            onPointerMove={onStagePointerMove}
            onKeyDown={onKeyDown}
          >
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
                  style={{ opacity: failed[angle] ? 0 : opacities[angle] }}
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
                step={reducedMotion ? '1' : '0.01'}
                value={livePosition}
                aria-valuemin={0}
                aria-valuemax={2}
                aria-valuenow={Number(livePosition.toFixed(2))}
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
            {orientationAvailable && !reducedMotion ? (
              <button
                type="button"
                className="btn-secondary w-full"
                aria-pressed={tiltEnabled}
                data-testid="raking-light-tilt"
                onClick={onTiltToggle}
              >
                {tiltEnabled ? RAKING_LIGHT_COPY.tiltDisable : RAKING_LIGHT_COPY.tiltEnable}
              </button>
            ) : null}
            {tiltMessage ? <p className="raking-light-tilt-note">{tiltMessage}</p> : null}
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
