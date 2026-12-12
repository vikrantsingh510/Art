'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArtworkImageFade } from '@/components/artwork-image-fade';
import { IconClose } from '@/components/icons';
import { previewAspectRatio } from '@/lib/ar-assets/storefront.js';
import {
  GUIDED_LOOK_AUTO_ADVANCE_MS,
  GUIDED_LOOK_NARRATE_GAP_MS,
  GUIDED_LOOK_FULL_REGION,
  buildGuidedLookSteps,
  guidedLookDurationMs,
  guidedLookNarrationText,
  guidedLookTransformStyle,
  lerpGuidedLookRegion,
  searchGuidedLookArtworks,
  resolveGuidedLookIndex,
} from '@/lib/guided-look';
import { canSpeakGuidedLook, speakGuidedLookLine, stopGuidedLookSpeech } from '@/lib/guided-look-speech';
import { artworkStorefrontImageUrl, primaryArtworkImage } from '@/lib/media';
import { isTanpuraOn, startTanpura, stopTanpura, subscribeTanpura } from '@/lib/tanpura';

function artistLabel(artwork) {
  return artwork?.artist?.name || artwork?.artistName || '';
}

function aspectForArtwork(artwork) {
  const physical = previewAspectRatio(artwork);
  if (physical?.width > 0 && physical?.height > 0) {
    return physical.width / physical.height;
  }
  return 4 / 5;
}

export function GuidedLookModal({
  open,
  onClose,
  artwork,
  catalogue = [],
  loadingCatalogue = false,
  onSelectArtwork,
}) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const pickerRef = useRef(null);
  const rafRef = useRef(0);
  const timerRef = useRef(0);
  const regionRef = useRef(GUIDED_LOOK_FULL_REGION);
  const titleId = useId();
  const [stepIndex, setStepIndex] = useState(0);
  const [region, setRegion] = useState(GUIDED_LOOK_FULL_REGION);
  const [narrate, setNarrate] = useState(false);
  const [tanpuraOn, setTanpuraOn] = useState(false);
  const [tanpuraUnavailable, setTanpuraUnavailable] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [speechUnavailable, setSpeechUnavailable] = useState(false);

  const steps = useMemo(() => (artwork ? buildGuidedLookSteps(artwork) : []), [artwork]);
  const step = steps[stepIndex] || null;
  const matches = useMemo(
    () => searchGuidedLookArtworks(catalogue, query),
    [catalogue, query],
  );
  const image = artwork ? primaryArtworkImage(artwork) : null;
  const imageUrl = artwork ? artworkStorefrontImageUrl(artwork, image) : null;
  const zoomStyle = guidedLookTransformStyle(region);

  const clearTimers = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    clearTimeout(timerRef.current);
    timerRef.current = 0;
  }, []);

  const animateTo = useCallback((nextRegion, motionOff) => {
    const from = regionRef.current;
    const to = nextRegion;
    const duration = guidedLookDurationMs(motionOff);
    cancelAnimationFrame(rafRef.current);
    const started = performance.now();
    const tick = (now) => {
      const t = duration <= 1 ? 1 : Math.min(1, (now - started) / duration);
      const live = lerpGuidedLookRegion(from, to, t);
      regionRef.current = live;
      setRegion(live);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const stepIndexRef = useRef(0);
  const openRef = useRef(open);
  const goToRef = useRef(() => {});
  const goTo = useCallback((index) => {
    if (!openRef.current || !steps.length) {
      return;
    }
    const nextIndex = resolveGuidedLookIndex(index, steps.length);
    const next = steps[nextIndex];
    stepIndexRef.current = nextIndex;
    setStepIndex(nextIndex);
    animateTo(next.region, reducedMotion);
    clearTimeout(timerRef.current);
    stopGuidedLookSpeech();
    const advance = () => {
      if (nextIndex < steps.length - 1) {
        timerRef.current = setTimeout(() => goToRef.current(nextIndex + 1), GUIDED_LOOK_NARRATE_GAP_MS);
      }
    };
    if (narrate) {
      const ok = speakGuidedLookLine(guidedLookNarrationText(next), (finished) => {
        if (finished) {
          advance();
        }
      });
      if (!ok) {
        setSpeechUnavailable(true);
        if (nextIndex < steps.length - 1) {
          timerRef.current = setTimeout(() => goToRef.current(nextIndex + 1), GUIDED_LOOK_AUTO_ADVANCE_MS);
        }
      }
      return;
    }
    if (nextIndex < steps.length - 1) {
      timerRef.current = setTimeout(() => goToRef.current(nextIndex + 1), GUIDED_LOOK_AUTO_ADVANCE_MS);
    }
  }, [animateTo, narrate, reducedMotion, steps]);

  useEffect(() => {
    openRef.current = open;
    goToRef.current = goTo;
  }, [open, goTo]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [open]);

  useEffect(() => {
    return subscribeTanpura((state) => {
      setTanpuraOn(state.on);
      setTanpuraUnavailable(state.unavailable);
    });
  }, []);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    regionRef.current = GUIDED_LOOK_FULL_REGION;
    queueMicrotask(() => {
      setRegion(GUIDED_LOOK_FULL_REGION);
      setStepIndex(0);
      setNarrate(false);
      setSpeechUnavailable(false);
      setPickerOpen(!artwork);
      setQuery('');
      if (artwork) {
        goToRef.current(0);
      }
    });

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'ArrowRight' && artwork) {
        event.preventDefault();
        goTo(stepIndexRef.current + 1);
        return;
      }
      if (event.key === 'ArrowLeft' && artwork) {
        event.preventDefault();
        goTo(stepIndexRef.current - 1);
        return;
      }
      if (event.key !== 'Tab') {
        return;
      }
      const root = dialogRef.current;
      if (!root) {
        return;
      }
      const focusable = [...root.querySelectorAll(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      )];
      if (!focusable.length) {
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      clearTimers();
      stopGuidedLookSpeech();
    };
    // Opening resets the tour; step handlers attach to the live goTo after artwork loads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !artwork) {
      return;
    }
    regionRef.current = GUIDED_LOOK_FULL_REGION;
    queueMicrotask(() => {
      setRegion(GUIDED_LOOK_FULL_REGION);
      setStepIndex(0);
      setPickerOpen(false);
      goToRef.current(0);
    });
    // Reset only when the selected artwork changes while the modal is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artwork?.id]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  function onNarrate() {
    const next = !narrate;
    setNarrate(next);
    clearTimeout(timerRef.current);
    timerRef.current = 0;
    if (!next) {
      stopGuidedLookSpeech();
      return;
    }
    if (!step) {
      return;
    }
    if (!canSpeakGuidedLook()) {
      setSpeechUnavailable(true);
      if (stepIndex < steps.length - 1) {
        timerRef.current = setTimeout(() => goTo(stepIndex + 1), GUIDED_LOOK_AUTO_ADVANCE_MS);
      }
      return;
    }
    const ok = speakGuidedLookLine(guidedLookNarrationText(step), (finished) => {
      if (finished && stepIndex < steps.length - 1) {
        timerRef.current = setTimeout(() => goTo(stepIndex + 1), GUIDED_LOOK_NARRATE_GAP_MS);
      }
    });
    if (!ok) {
      setSpeechUnavailable(true);
    }
  }

  function onTanpura() {
    if (isTanpuraOn()) {
      stopTanpura();
      return;
    }
    const started = startTanpura();
    if (!started) {
      setTanpuraUnavailable(true);
    }
  }

  function chooseArtwork(next) {
    onSelectArtwork?.(next);
    setQuery('');
    setPickerOpen(false);
  }

  return createPortal(
    <div className="gl" role="presentation">
      <div
        ref={dialogRef}
        className="glin"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div
          className="glart"
          style={{
            '--gl-ar': artwork ? aspectForArtwork(artwork) : 0.8,
            aspectRatio: artwork ? aspectForArtwork(artwork) : '4 / 5',
          }}
        >
          {imageUrl ? (
            <div className="gl-zoom" style={zoomStyle} data-guided-step={step?.id}>
              <ArtworkImageFade
                src={imageUrl}
                alt={artwork.title}
                fill
                sizes="(min-width: 1000px) 50vw, 90vw"
                className="object-contain gl-zoom-image"
                priority
              />
            </div>
          ) : (
            <p className="gl-empty">
              {artwork
                ? 'This work does not yet have a published guided look.'
                : 'Choose a published work with a recorded guided look.'}
            </p>
          )}
        </div>

        <div className="glcap">
          <span className="kick" id={titleId}>Guided look</span>

          <div className="gl-pick" ref={pickerRef}>
            <button
              type="button"
              className="gl-pick-toggle"
              aria-expanded={pickerOpen}
              onClick={() => setPickerOpen((value) => !value)}
            >
              {artwork ? `${artwork.title}${artistLabel(artwork) ? ` · ${artistLabel(artwork)}` : ''}` : 'Choose a work'}
            </button>
            {pickerOpen ? (
              <div className="gl-pick-panel">
                <label className="sr-only" htmlFor="gl-pick-search">Search artworks</label>
                <input
                  id="gl-pick-search"
                  className="gl-pick-search"
                  type="search"
                  placeholder="Search title or artist"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
                {loadingCatalogue ? (
                  <p className="gl-pick-empty">Loading the collection…</p>
                ) : matches.length === 0 ? (
                  <p className="gl-pick-empty">No published guided looks match that search.</p>
                ) : (
                  <ul className="gl-pick-list">
                    {matches.map((item) => {
                      const thumb = artworkStorefrontImageUrl(item, primaryArtworkImage(item));
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            className={item.id === artwork?.id ? 'is-on' : undefined}
                            onClick={() => chooseArtwork(item)}
                          >
                            <span className="gl-pick-thumb">
                              {thumb ? (
                                <ArtworkImageFade src={thumb} alt="" fill sizes="40px" className="object-cover" />
                              ) : null}
                            </span>
                            <span>
                              <b>{item.title}</b>
                              <span className="gl-pick-artist">{artistLabel(item)}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ) : null}
          </div>

          {step ? (
            <>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </>
          ) : (
            <p data-testid="guided-look-empty">
              {artwork
                ? 'A guided look has not been published for this work. The salon does not invent tour stops from catalogue copy or from the prototype.'
                : 'Select a work that has a published guided look. Tours are artwork-specific and are not generated automatically.'}
            </p>
          )}

          <div className="glctl">
            <button
              type="button"
              className="gl-btn"
              aria-label="Previous"
              disabled={!artwork || !steps.length || stepIndex === 0}
              onClick={() => goTo(stepIndex - 1)}
            >
              ‹
            </button>
            <span className="gl-step" aria-live="polite">
              {artwork && steps.length ? `${stepIndex + 1} / ${steps.length}` : '—'}
            </span>
            <button
              type="button"
              className="gl-btn gl-btn-gold"
              disabled={!artwork || !steps.length || stepIndex >= steps.length - 1}
              onClick={() => goTo(stepIndex + 1)}
            >
              Next ›
            </button>
            <button
              type="button"
              className="gl-btn"
              disabled={!artwork || !steps.length || stepIndex === 0}
              onClick={() => goTo(0)}
            >
              Restart
            </button>
            <button
              type="button"
              className={`gl-btn${narrate ? ' is-on' : ''}`}
              aria-pressed={narrate}
              disabled={!artwork || !steps.length}
              onClick={onNarrate}
            >
              Narrate
            </button>
            <button
              type="button"
              className={`gl-btn${tanpuraOn ? ' is-on' : ''}`}
              aria-pressed={tanpuraOn}
              onClick={onTanpura}
            >
              {tanpuraOn ? '♪ Stop tanpura' : '♪ Tanpura'}
            </button>
            <button
              ref={closeRef}
              type="button"
              className="gl-btn"
              onClick={onClose}
            >
              Close
            </button>
          </div>
          {speechUnavailable ? (
            <p className="gl-note">Spoken narration is not available in this browser. You can still move through the stops by hand.</p>
          ) : null}
          {tanpuraUnavailable ? (
            <p className="gl-note">Tanpura is not available in this browser.</p>
          ) : null}
        </div>

        <button
          type="button"
          className="gl-dismiss"
          aria-label="Close guided look"
          onClick={onClose}
        >
          <IconClose className="h-5 w-5" />
        </button>
      </div>
    </div>,
    document.body,
  );
}
