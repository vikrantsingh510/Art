'use client';

import { useId, useRef, useState } from 'react';
import { ArtworkImageFade } from '@/components/artwork-image-fade';
import {
  HANDMADE_COPY,
  clampHandmadePercent,
  handmadeDividerStyle,
  handmadePercentFromClientX,
  handmadePrintClipPath,
} from '@/lib/handmade';
import { artworkStorefrontImageUrl, primaryArtworkImage } from '@/lib/media';

export function HandmadeCompareSlider({ artwork = null }) {
  const [percent, setPercent] = useState(50);
  const sliderId = useId();
  const stageRef = useRef(null);
  const image = primaryArtworkImage(artwork);
  const src = artworkStorefrontImageUrl(artwork, image);
  const artworkLabel = image?.altText || artwork?.title;
  const alt = artworkLabel
    ? `Educational illustration of a hand-painted surface, using a photograph of ${artworkLabel}`
    : 'Educational illustration of a hand-painted surface';
  const value = clampHandmadePercent(percent);

  function moveSlider(next) {
    setPercent(clampHandmadePercent(next));
  }

  function onKeyDown(event) {
    const key = event.key;
    let next = null;
    if (key === 'ArrowLeft' || key === 'ArrowDown') next = value - 1;
    else if (key === 'ArrowRight' || key === 'ArrowUp') next = value + 1;
    else if (key === 'PageDown') next = value - 10;
    else if (key === 'PageUp') next = value + 10;
    else if (key === 'Home') next = 0;
    else if (key === 'End') next = 100;
    else return;
    event.preventDefault();
    moveSlider(next);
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
    moveSlider(handmadePercentFromClientX(event.clientX, stage.getBoundingClientRect()));
  }

  function onStagePointerMove(event) {
    if (!stageRef.current?.hasPointerCapture?.(event.pointerId)) {
      return;
    }
    moveSlider(handmadePercentFromClientX(event.clientX, stageRef.current.getBoundingClientRect()));
  }

  return (
    <div className="handmade-compare">
      <div
        ref={stageRef}
        className="handmade-compare-stage"
        role="slider"
        tabIndex={0}
        aria-label={HANDMADE_COPY.stageLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        data-testid="handmade-compare-stage"
        onPointerDown={onStagePointerDown}
        onPointerMove={onStagePointerMove}
        onKeyDown={onKeyDown}
      >
        <div className="handmade-compare-layer">
          {src ? (
            <ArtworkImageFade
              src={src}
              alt={alt}
              fill
              sizes="(min-width: 1024px) 42vw, 100vw"
              className="handmade-compare-photo object-cover"
            />
          ) : (
            <div className="handmade-compare-fallback" aria-hidden="true" />
          )}
        </div>
        <div
          className="handmade-compare-layer is-print"
          style={{ clipPath: handmadePrintClipPath(value) }}
          aria-hidden="true"
        >
          {src ? (
            <ArtworkImageFade
              src={src}
              alt=""
              fill
              sizes="(min-width: 1024px) 42vw, 100vw"
              className="handmade-compare-photo object-cover"
            />
          ) : (
            <div className="handmade-compare-fallback" />
          )}
          <div className="handmade-compare-dots" />
        </div>
        <div className="handmade-compare-divider" style={handmadeDividerStyle(value)} />
        <span className="handmade-compare-label is-left">{HANDMADE_COPY.paintedLabel}</span>
        <span className="handmade-compare-label is-right">{HANDMADE_COPY.printLabel}</span>
      </div>
      <label className="handmade-compare-control" htmlFor={sliderId}>
        <span className="sr-only">{HANDMADE_COPY.sliderLabel}</span>
        <input
          id={sliderId}
          type="range"
          min="0"
          max="100"
          step="1"
          value={value}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={value}
          aria-label={HANDMADE_COPY.sliderLabel}
          onChange={(event) => moveSlider(event.target.value)}
          onInput={(event) => moveSlider(event.target.value)}
          onKeyDown={onKeyDown}
        />
      </label>
      <p className="handmade-compare-note">{HANDMADE_COPY.illustrationNote}</p>
    </div>
  );
}
