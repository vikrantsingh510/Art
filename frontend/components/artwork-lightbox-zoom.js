'use client';

import { useEffect, useRef, useState } from 'react';
import { swipeDirection } from '@/lib/artwork-gallery';
import {
  ZOOM_IN_FACTOR,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_OUT_FACTOR,
  createLightboxGesture,
  createZoomState,
  gesturePointerDown,
  gesturePointerMove,
  gesturePointerUp,
  resetLightboxGesture,
  sanitizeZoomState,
  wheelZoomFactor,
  zoomAt,
  zoomTransformStyle,
} from '@/lib/artwork-zoom';
import { useArtworkOriginalUrl } from '@/lib/use-artwork-original';

export function ArtworkLightboxZoom({
  artwork,
  image,
  onNavigate,
  focusPercent = null,
  children,
}) {
  const surfaceRef = useRef(null);
  const gestureRef = useRef(createLightboxGesture());
  const zoomRef = useRef(createZoomState());
  const onNavigateRef = useRef(onNavigate);
  const [zoom, setZoom] = useState(createZoomState);
  const [zoomIntent, setZoomIntent] = useState(false);
  const [panning, setPanning] = useState(false);
  const originalUrl = useArtworkOriginalUrl(
    artwork,
    image,
    zoom.z > ZOOM_MIN || zoomIntent,
  );

  function commitZoom(next) {
    const sanitized = sanitizeZoomState(next);
    zoomRef.current = sanitized;
    setZoom(sanitized);
    if (sanitized.z > ZOOM_MIN) {
      setZoomIntent(true);
    }
    return sanitized;
  }

  function zoomFromPoint(factor, clientX, clientY) {
    const surface = surfaceRef.current;
    if (!surface) {
      return;
    }
    commitZoom(zoomAt(
      zoomRef.current,
      factor,
      clientX,
      clientY,
      surface.getBoundingClientRect(),
    ));
  }

  function controlZoom(factor) {
    const surface = surfaceRef.current;
    if (!surface) {
      return;
    }
    const viewport = surface.getBoundingClientRect();
    zoomFromPoint(factor, viewport.left + viewport.width / 2, viewport.top + viewport.height / 2);
  }

  function fit() {
    setZoomIntent(false);
    commitZoom(createZoomState());
  }

  useEffect(() => {
    onNavigateRef.current = onNavigate;
  }, [onNavigate]);

  useEffect(() => {
    const xPercent = Number(focusPercent?.x);
    const yPercent = Number(focusPercent?.y);
    const factor = Number(focusPercent?.factor);
    if (!Number.isFinite(xPercent) || !Number.isFinite(yPercent) || !(factor > 0)) {
      return undefined;
    }
    const frame = requestAnimationFrame(() => {
      const surface = surfaceRef.current;
      if (!surface) {
        return;
      }
      const box = surface.getBoundingClientRect();
      if (!(box.width > 0) || !(box.height > 0)) {
        return;
      }
      commitZoom(zoomAt(
        createZoomState(),
        factor,
        box.left + (box.width * xPercent) / 100,
        box.top + (box.height * yPercent) / 100,
        box,
      ));
    });
    return () => cancelAnimationFrame(frame);
  }, [focusPercent?.x, focusPercent?.y, focusPercent?.factor, image?.id]);

  useEffect(() => {
    const surface = surfaceRef.current;
    const gesture = gestureRef.current;
    if (!surface) {
      return undefined;
    }

    function onWheel(event) {
      if (!surface.contains(event.target)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      commitZoom(zoomAt(
        zoomRef.current,
        wheelZoomFactor(event.deltaY),
        event.clientX,
        event.clientY,
        surface.getBoundingClientRect(),
      ));
    }

    function onPointerDown(event) {
      if (event.target.closest('[data-artwork-zoom-control]')) {
        return;
      }
      if (!surface.contains(event.target)) {
        return;
      }
      gesturePointerDown(
        gesture,
        { id: event.pointerId, x: event.clientX, y: event.clientY },
        zoomRef.current,
      );
    }

    function onPointerMove(event) {
      const result = gesturePointerMove(
        gesture,
        { id: event.pointerId, x: event.clientX, y: event.clientY },
        zoomRef.current,
        surface.getBoundingClientRect(),
      );
      if (result.type === 'pan' || result.type === 'pinch') {
        event.preventDefault();
        commitZoom(result.state);
        setPanning(result.type === 'pan');
      }
    }

    function onPointerUp(event) {
      if (!gesture.pointers.has(event.pointerId)) {
        return;
      }
      const current = sanitizeZoomState(zoomRef.current);
      const result = gesturePointerUp(gesture, event.pointerId);
      setPanning(false);
      if (result.type !== 'end') {
        return;
      }
      if (result.pinched || current.z > ZOOM_MIN) {
        return;
      }
      const originX = result.swipeOriginX;
      if (!Number.isFinite(Number(originX))) {
        return;
      }
      const direction = swipeDirection(event.clientX - originX);
      if (direction === 'next') {
        onNavigateRef.current?.(1);
      }
      if (direction === 'previous') {
        onNavigateRef.current?.(-1);
      }
    }

    surface.addEventListener('wheel', onWheel, { passive: false });
    surface.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      surface.removeEventListener('wheel', onWheel);
      surface.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      resetLightboxGesture(gesture);
    };
  }, []);

  const transform = zoomTransformStyle(zoom);

  return (
    <>
      <div
        ref={surfaceRef}
        className={`artwork-lightbox-zoom${panning ? ' is-panning' : ''}${zoom.z > ZOOM_MIN ? ' is-zoomed' : ''}`}
        data-artwork-zoom-surface="true"
        data-zoom-z={String(zoom.z)}
        aria-label={`Artwork image. Scroll or pinch to zoom, up to ${ZOOM_MAX} times. Sharpness depends on the catalogued photograph.`}
      >
        <div className="artwork-lightbox-zoom-inner" style={transform}>
          <div className="artwork-lightbox-zoom-frame">
            {children}
            {originalUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- overlay uses the public original only after a user zoom
              <img
                className="artwork-zoom-original"
                src={originalUrl}
                alt=""
                draggable={false}
                data-zoom-source="original"
              />
            ) : null}
          </div>
        </div>
      </div>
      <div className="artwork-lightbox-zoom-controls" role="group" aria-label="Image zoom">
        <button
          type="button"
          className="btn-secondary min-h-11"
          data-artwork-zoom-control="in"
          aria-label="Zoom in"
          onClick={(event) => {
            event.stopPropagation();
            controlZoom(ZOOM_IN_FACTOR);
          }}
        >
          +
        </button>
        <button
          type="button"
          className="btn-secondary min-h-11"
          data-artwork-zoom-control="out"
          aria-label="Zoom out"
          onClick={(event) => {
            event.stopPropagation();
            controlZoom(ZOOM_OUT_FACTOR);
          }}
        >
          −
        </button>
        <button
          type="button"
          className="btn-secondary min-h-11"
          data-artwork-zoom-control="fit"
          aria-label="Fit"
          onClick={(event) => {
            event.stopPropagation();
            fit();
          }}
        >
          Fit
        </button>
      </div>
    </>
  );
}
