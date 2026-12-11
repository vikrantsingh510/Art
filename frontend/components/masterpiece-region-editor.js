'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { containedImageRect } from '@/lib/artwork-zoom';
import {
  MASTERPIECE_RESIZE_HANDLES,
  clientPointToNormalized,
  constrainRegionToImage,
  isValidMasterpieceRegion,
  masterpieceRegionError,
  moveMasterpieceRegion,
  normalizedToOverlayPercent,
  regionFromDrag,
  resizeMasterpieceRegion,
} from '@/lib/masterpiece-region';

const NUDGE = 0.01;
const MIN_CREATE = 0.012;

function pointerFromEvent(event) {
  if (event.touches?.[0]) {
    return { x: event.touches[0].clientX, y: event.touches[0].clientY };
  }
  if (event.changedTouches?.[0]) {
    return { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY };
  }
  return { x: event.clientX, y: event.clientY };
}

export function MasterpieceRegionEditor({
  imageUrl,
  imageAlt = '',
  region,
  onChange,
  disabled = false,
}) {
  const imageRef = useRef(null);
  const canvasRef = useRef(null);
  const paintedRef = useRef(null);
  const dragRef = useRef(null);
  const liveId = useId();
  const [painted, setPainted] = useState(null);
  const [imageState, setImageState] = useState(imageUrl ? 'loading' : 'empty');
  const [zoom, setZoom] = useState(1);
  const [liveRegion, setLiveRegion] = useState(region || null);

  const shown = liveRegion || region;
  const overlay = shown ? normalizedToOverlayPercent(shown) : null;
  const regionError = shown ? masterpieceRegionError(shown) : 'Draw a region on the artwork.';

  const measure = useCallback(() => {
    const image = imageRef.current;
    const canvas = canvasRef.current;
    if (!image || !canvas) {
      paintedRef.current = null;
      setPainted(null);
      return;
    }
    const next = containedImageRect(image);
    paintedRef.current = next;
    const canvasBox = canvas.getBoundingClientRect();
    setPainted(next ? {
      ...next,
      offsetLeft: next.left - canvasBox.left,
      offsetTop: next.top - canvasBox.top,
    } : null);
  }, []);

  useEffect(() => {
    measure();
    const image = imageRef.current;
    if (!image || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(() => measure());
    observer.observe(image);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure, imageUrl, zoom]);

  function emit(next) {
    setLiveRegion(next);
    onChange?.(next);
  }

  function startDrag(event, mode, handle = null) {
    if (disabled || imageState !== 'ready') {
      return;
    }
    event.preventDefault();
    const paintedBox = paintedRef.current;
    const point = clientPointToNormalized(pointerFromEvent(event), paintedBox);
    if (!point) {
      return;
    }
    if (typeof event.target?.setPointerCapture === 'function' && event.pointerId != null) {
      event.target.setPointerCapture(event.pointerId);
    }
    dragRef.current = {
      mode,
      handle,
      startPoint: point,
      lastPoint: point,
      origin: shown,
    };
    if (mode === 'create') {
      setLiveRegion(null);
    }
  }

  function onPointerMove(event) {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    const point = clientPointToNormalized(pointerFromEvent(event), paintedRef.current);
    if (!point) {
      return;
    }
    if (drag.mode === 'create') {
      const next = constrainRegionToImage(regionFromDrag(drag.startPoint, point));
      setLiveRegion(next);
      drag.lastPoint = point;
      return;
    }
    const dx = point.x - drag.lastPoint.x;
    const dy = point.y - drag.lastPoint.y;
    const current = liveRegion || drag.origin;
    const next = drag.mode === 'move'
      ? moveMasterpieceRegion(current, dx, dy)
      : resizeMasterpieceRegion(current, drag.handle, dx, dy);
    setLiveRegion(next);
    drag.lastPoint = point;
  }

  function endDrag(event) {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    dragRef.current = null;
    const point = clientPointToNormalized(pointerFromEvent(event), paintedRef.current) || drag.lastPoint;
    let next = liveRegion;
    if (drag.mode === 'create') {
      next = constrainRegionToImage(regionFromDrag(drag.startPoint, point));
      if (!next || next.width < MIN_CREATE || next.height < MIN_CREATE) {
        next = drag.origin || null;
      }
    }
    emit(next);
  }

  function onKeyDown(event) {
    if (disabled) {
      return;
    }
    const current = shown;
    if (!current) {
      return;
    }
    const step = event.shiftKey ? NUDGE * 2 : NUDGE;
    let next = current;
    if (event.key === 'ArrowLeft') {
      next = event.altKey
        ? resizeMasterpieceRegion(current, 'w', -step, 0)
        : moveMasterpieceRegion(current, -step, 0);
    } else if (event.key === 'ArrowRight') {
      next = event.altKey
        ? resizeMasterpieceRegion(current, 'e', step, 0)
        : moveMasterpieceRegion(current, step, 0);
    } else if (event.key === 'ArrowUp') {
      next = event.altKey
        ? resizeMasterpieceRegion(current, 'n', 0, -step)
        : moveMasterpieceRegion(current, 0, -step);
    } else if (event.key === 'ArrowDown') {
      next = event.altKey
        ? resizeMasterpieceRegion(current, 's', 0, step)
        : moveMasterpieceRegion(current, 0, step);
    } else if (event.key === 'Escape') {
      emit(null);
      return;
    } else {
      return;
    }
    event.preventDefault();
    emit(next);
  }

  if (!imageUrl) {
    return (
      <div className="masterpiece-editor-empty" data-testid="masterpiece-region-editor">
        Add a catalogue image before selecting story regions.
      </div>
    );
  }

  return (
    <div className="masterpiece-editor" data-testid="masterpiece-region-editor">
      <div className="masterpiece-editor-toolbar">
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => setZoom(1)} disabled={zoom === 1}>
            100%
          </button>
          <button type="button" className="btn-secondary" onClick={() => setZoom(1.5)} disabled={zoom === 1.5}>
            150%
          </button>
          <button type="button" className="btn-secondary" onClick={() => setZoom(2)} disabled={zoom === 2}>
            200%
          </button>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => emit(null)}
          disabled={disabled || !shown}
        >
          Reset selection
        </button>
      </div>
      <div className="masterpiece-editor-frame" style={{ '--masterpiece-editor-zoom': zoom }}>
        <div
          ref={canvasRef}
          className="masterpiece-editor-canvas"
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imageRef}
            src={imageUrl}
            alt={imageAlt}
            className="masterpiece-editor-image"
            draggable={false}
            onLoad={() => {
              setImageState('ready');
              measure();
            }}
            onError={() => setImageState('error')}
          />
          {imageState === 'loading' ? (
            <p className="masterpiece-editor-status">Loading artwork…</p>
          ) : null}
          {imageState === 'error' ? (
            <p className="masterpiece-editor-status" role="alert">The artwork image could not be loaded.</p>
          ) : null}
          {imageState === 'ready' && painted ? (
            <div
              className="masterpiece-editor-hit"
              style={{
                left: painted.offsetLeft,
                top: painted.offsetTop,
                width: painted.width,
                height: painted.height,
              }}
              onPointerDown={(event) => startDrag(event, 'create')}
            >
              {overlay ? (
                <div
                  role="slider"
                  tabIndex={disabled ? -1 : 0}
                  aria-label="Selected story region"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round((shown.width || 0) * 100)}
                  aria-describedby={liveId}
                  className={`masterpiece-region ${isValidMasterpieceRegion(shown) ? '' : 'is-invalid'}`}
                  style={overlay}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    startDrag(event, 'move');
                  }}
                  onKeyDown={onKeyDown}
                >
                  {MASTERPIECE_RESIZE_HANDLES.map((handle) => (
                    <button
                      key={handle}
                      type="button"
                      tabIndex={-1}
                      aria-label={`Resize ${handle}`}
                      className={`masterpiece-handle masterpiece-handle-${handle}`}
                      onPointerDown={(event) => {
                        event.stopPropagation();
                        startDrag(event, 'resize', handle);
                      }}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      <p id={liveId} className="masterpiece-editor-meta">
        {shown
          ? `x ${shown.x.toFixed(3)} · y ${shown.y.toFixed(3)} · width ${shown.width.toFixed(3)} · height ${shown.height.toFixed(3)}`
          : 'Click and drag on the artwork to select a detail.'}
        {regionError ? ` ${regionError}` : ''}
      </p>
      <p className="text-xs text-patina">
        Arrow keys move the region. Alt + arrows resize. Coordinates are stored as fractions of the original image, not pixels.
      </p>
    </div>
  );
}
