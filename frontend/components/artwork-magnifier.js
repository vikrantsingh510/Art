'use client';

import { useEffect, useState } from 'react';
import {
  LENS_SIZE,
  LENS_ZOOM,
  MAGNIFIER_HOVER_QUERY,
  canHoverMagnifier,
  containedImageRect,
  isHoverPointer,
  isMagnifierBlocked,
  magnifierPlacement,
} from '@/lib/artwork-zoom';
import { artworkStorefrontImageUrl } from '@/lib/media';
import { useArtworkOriginalUrl } from '@/lib/use-artwork-original';

export function ArtworkMagnifier({
  artwork,
  image,
  stageRef,
  enabled = true,
}) {
  const [hoverCapable, setHoverCapable] = useState(false);
  const [placement, setPlacement] = useState(null);
  const [blocked, setBlocked] = useState(false);
  const hovering = Boolean(placement);
  const originalUrl = useArtworkOriginalUrl(
    artwork,
    image,
    hoverCapable && enabled && hovering && !blocked,
  );
  const previewUrl = artworkStorefrontImageUrl(artwork, image);
  const lensSrc = originalUrl || previewUrl;

  useEffect(() => {
    const media = globalThis.matchMedia?.(MAGNIFIER_HOVER_QUERY);
    function apply() {
      setHoverCapable(canHoverMagnifier());
    }
    const frame = requestAnimationFrame(apply);
    if (!media) {
      return () => cancelAnimationFrame(frame);
    }
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', apply);
      return () => {
        cancelAnimationFrame(frame);
        media.removeEventListener('change', apply);
      };
    }
    media.addListener?.(apply);
    return () => {
      cancelAnimationFrame(frame);
      media.removeListener?.(apply);
    };
  }, []);

  useEffect(() => {
    if (!hoverCapable || !enabled) {
      return undefined;
    }
    function apply() {
      setBlocked(isMagnifierBlocked());
    }
    const frame = requestAnimationFrame(apply);
    const observer = typeof MutationObserver === 'function'
      ? new MutationObserver(apply)
      : null;
    observer?.observe(document.body, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [hoverCapable, enabled]);

  useEffect(() => {
    const stage = stageRef?.current;
    if (!hoverCapable || !enabled || !stage) {
      return undefined;
    }

    function hide() {
      setPlacement(null);
    }

    function onPointerMove(event) {
      if (!isHoverPointer(event) || isMagnifierBlocked()) {
        hide();
        return;
      }
      const frame = stage.querySelector('.artwork-detail-frame img, .artwork-image-frame img');
      const imageRect = containedImageRect(frame);
      const stageRect = stage.getBoundingClientRect();
      setPlacement(magnifierPlacement({
        clientX: event.clientX,
        clientY: event.clientY,
        stageRect,
        imageRect,
        lensSize: LENS_SIZE,
        zoom: LENS_ZOOM,
      }));
    }

    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointerleave', hide);
    stage.addEventListener('pointercancel', hide);
    return () => {
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerleave', hide);
      stage.removeEventListener('pointercancel', hide);
    };
  }, [hoverCapable, enabled, stageRef, image?.id]);

  if (!hoverCapable || !enabled || blocked || !placement || !lensSrc) {
    return null;
  }

  return (
    <div
      className="artwork-lens"
      data-artwork-lens="true"
      aria-hidden="true"
      style={{
        width: LENS_SIZE,
        height: LENS_SIZE,
        left: placement.left,
        top: placement.top,
      }}
    >
      <div
        className="artwork-lens-inner"
        style={{
          width: placement.innerWidth,
          height: placement.innerHeight,
          left: placement.innerLeft,
          top: placement.innerTop,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- lens copy is positioned independently of next/image */}
        <img
          src={lensSrc}
          alt=""
          draggable={false}
          data-zoom-source={originalUrl ? 'original' : 'display'}
        />
      </div>
    </div>
  );
}
