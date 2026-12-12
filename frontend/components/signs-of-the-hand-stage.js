'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArtworkImage } from '@/components/artwork-image';
import { ArtworkImageFade } from '@/components/artwork-image-fade';
import { ArtworkLightboxZoom } from '@/components/artwork-lightbox-zoom';
import { Button } from '@/components/ui';
import { previewAspectRatio } from '@/lib/ar-assets/storefront';
import { artworkStorefrontImageUrl, primaryArtworkImage } from '@/lib/media';
import {
  SIGNS_OF_THE_HAND_COPY,
  clampSignsIndex,
  signsArtworkHref,
  signsLightboxFocus,
  signsOfTheHandAnnotations,
  wrapSignsIndex,
} from '@/lib/signs-of-the-hand';

export function SignsOfTheHandStage({ artwork = null }) {
  const listId = useId();
  const captionId = useId();
  const titleId = useId();
  const annotations = useMemo(() => signsOfTheHandAnnotations(artwork), [artwork]);
  const image = primaryArtworkImage(artwork);
  const src = artworkStorefrontImageUrl(artwork, image);
  const artworkHref = signsArtworkHref(artwork);
  const aspect = previewAspectRatio(artwork);
  const [selected, setSelected] = useState(-1);
  const [lightbox, setLightbox] = useState(false);
  const [imageError, setImageError] = useState(false);
  const active = selected >= 0 ? annotations[selected] : null;
  const focus = signsLightboxFocus(active);
  const alt = image?.altText || artwork?.title
    ? `Catalogue photograph of ${image?.altText || artwork.title}, with educational signs of the hand`
    : 'Catalogue photograph with educational signs of the hand';

  function selectSign(index, { openModal = true } = {}) {
    const next = clampSignsIndex(index, annotations.length);
    if (next < 0) {
      return;
    }
    setSelected(next);
    if (openModal) {
      setLightbox(true);
    }
  }

  function closeLightbox() {
    setLightbox(false);
  }

  function onStageKeyDown(event) {
    if (!annotations.length) {
      return;
    }
    if (event.key === 'Escape') {
      if (lightbox) {
        event.preventDefault();
        closeLightbox();
      }
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      selectSign(0, { openModal: lightbox });
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      selectSign(annotations.length - 1, { openModal: lightbox });
      return;
    }
    const current = selected < 0 ? 0 : selected;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      selectSign(wrapSignsIndex(current + 1, annotations.length), { openModal: lightbox });
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      selectSign(wrapSignsIndex(current - 1, annotations.length), { openModal: lightbox });
    } else if (event.key === 'Enter' || event.key === ' ') {
      if (selected >= 0) {
        event.preventDefault();
        setLightbox(true);
      }
    }
  }

  useEffect(() => {
    if (!lightbox) {
      return undefined;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setLightbox(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightbox]);

  if (!src) {
    return null;
  }

  if (!annotations.length) {
    return (
      <div className="signs-experience" data-testid="signs-of-the-hand-stage">
        <p className="signs-empty-note" data-testid="signs-of-the-hand-empty">
          {SIGNS_OF_THE_HAND_COPY.missingArtworkDescription}
        </p>
      </div>
    );
  }

  return (
    <div className="signs-experience" data-testid="signs-of-the-hand-stage">
      <div
        className="signs-stage"
        style={{ aspectRatio: `${aspect.width} / ${aspect.height}` }}
        onKeyDown={onStageKeyDown}
      >
        <div className="signs-photo-wrap">
          <div className="artwork-image-frame signs-photo">
            {imageError ? (
              <p className="signs-image-error">{SIGNS_OF_THE_HAND_COPY.imageError}</p>
            ) : (
              <ArtworkImageFade
                src={src}
                alt={alt}
                fill
                sizes="(min-width: 1024px) 46vw, 100vw"
                className="object-contain artwork-image-fade"
                onError={() => setImageError(true)}
              />
            )}
          </div>
          {imageError ? null : (
            <div className="signs-hotspots">
              {annotations.map((sign) => (
                <button
                  key={sign.id}
                  type="button"
                  className={`signs-hotspot${selected === sign.index ? ' is-active' : ''}`}
                  style={{ left: `${sign.x}%`, top: `${sign.y}%` }}
                  aria-label={`${SIGNS_OF_THE_HAND_COPY.hotspotLabelPrefix} ${sign.number}: ${sign.title}`}
                  aria-pressed={selected === sign.index}
                  aria-haspopup="dialog"
                  onClick={() => selectSign(sign.index)}
                >
                  {sign.number}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="signs-panel">
        <h2 id={listId} className="font-display">
          {SIGNS_OF_THE_HAND_COPY.listLabel}
        </h2>
        <p className="signs-panel-note">{SIGNS_OF_THE_HAND_COPY.illustrationNote}</p>
        <div
          className="signs-list"
          role="listbox"
          aria-labelledby={listId}
          aria-activedescendant={active ? `${listId}-${active.id}` : undefined}
          tabIndex={0}
          onKeyDown={onStageKeyDown}
        >
          {annotations.map((sign) => (
            <button
              key={sign.id}
              id={`${listId}-${sign.id}`}
              type="button"
              role="option"
              className={selected === sign.index ? 'is-active' : undefined}
              aria-selected={selected === sign.index}
              onClick={() => selectSign(sign.index)}
            >
              <i aria-hidden="true">{sign.number}</i>
              <span>
                <b>{sign.title}</b>
                <span>{sign.body}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="signs-actions">
          {artworkHref ? (
            <Button href={artworkHref}>{SIGNS_OF_THE_HAND_COPY.deepZoomLabel}</Button>
          ) : null}
          <Button href="/handmade" variant="secondary">
            {SIGNS_OF_THE_HAND_COPY.handmadeLabel}
          </Button>
        </div>
      </div>

      {lightbox && active && src ? createPortal(
        <div
          className="artwork-lightbox-backdrop signs-lightbox"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={captionId}
          data-testid="signs-of-the-hand-lightbox"
          onClick={closeLightbox}
        >
          <div
            className="artwork-lightbox-dialog signs-lightbox-dialog"
            style={{ '--artwork-aspect': String(aspect.width / aspect.height) }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="artwork-lightbox-toolbar">
              <p id={titleId} className="sr-only">
                {SIGNS_OF_THE_HAND_COPY.hotspotLabelPrefix} {active.number}: {active.title}
              </p>
              <button className="btn-secondary min-h-11" type="button" onClick={closeLightbox}>
                Close
              </button>
            </div>
            <div className="signs-lightbox-stage">
              <ArtworkLightboxZoom
                key={active.id}
                artwork={artwork}
                image={image}
                focusPercent={focus}
              >
                <ArtworkImage
                  artwork={artwork}
                  image={image}
                  variant="lightbox"
                  fit="physical"
                  hover={false}
                  sizes="90vw"
                />
              </ArtworkLightboxZoom>
              <div className="signs-lightbox-caption" id={captionId} aria-live="polite">
                <b>{active.number}. {active.title}</b>
                <span>{active.body}</span>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}
