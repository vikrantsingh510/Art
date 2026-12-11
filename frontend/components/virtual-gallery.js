'use client';

import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArtworkImageFade } from '@/components/artwork-image-fade';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { previewAspectRatio } from '@/lib/ar-assets/storefront';
import { artworkStorefrontImageUrl, primaryArtworkImage } from '@/lib/media';
import { formatInrFromPaise } from '@/lib/money';
import { isTanpuraOn, startTanpura, stopTanpura, subscribeTanpura } from '@/lib/tanpura';
import {
  GALLERY_CAMERA,
  GALLERY_ROOM,
  VIRTUAL_EXHIBITIONS,
  applyGalleryMove,
  artworkDetailHref,
  buildExhibitionRooms,
  clampGalleryRoom,
  createGalleryCamera,
  galleryCameraTransform,
  galleryKeyboardAction,
  galleryPerspective,
  isGildedExhibition,
  nextGalleryRoom,
} from '@/lib/virtual-gallery';

function artistLabel(artwork) {
  return artwork?.artist?.name || artwork?.artistName || '';
}

function plateCaption(artwork) {
  const artist = artistLabel(artwork);
  const price = formatInrFromPaise(artwork?.pricePaise);
  return artist ? `${artist} · ${price}` : price;
}

function plateAspect(artwork) {
  const physical = previewAspectRatio(artwork);
  if (physical?.width > 0 && physical?.height > 0) {
    return `${physical.width} / ${physical.height}`;
  }
  return '4 / 5';
}

function GalleryPlate({ artwork, gilded }) {
  const href = artworkDetailHref(artwork);
  const image = primaryArtworkImage(artwork);
  const url = artworkStorefrontImageUrl(artwork, image);
  const alt = image?.altText || artwork?.title || 'Artwork';
  if (!href || !url) {
    return null;
  }

  return (
    <Link href={href} className="pl" aria-label={`${artwork.title}. ${plateCaption(artwork)}`}>
      <div className={`frm${gilded ? ' gild' : ''}`}>
        <div className="mat">
          <div className="art" style={{ aspectRatio: plateAspect(artwork) }}>
            <ArtworkImageFade
              src={url}
              alt={alt}
              fill
              sizes="(min-width: 900px) 18vw, 30vw"
              className="object-contain"
            />
          </div>
        </div>
      </div>
      <div className="lab">
        <b>{artwork.title}</b>
        <br />
        {plateCaption(artwork)}
      </div>
    </Link>
  );
}

function GalleryWall({ width, height, transform, background, children, decorative = false }) {
  return (
    <div
      className={`wall3${decorative ? ' is-shell' : ''}`}
      aria-hidden={decorative ? 'true' : undefined}
      style={{
        width: `${width}px`,
        height: `${height}px`,
        left: `${-width / 2}px`,
        top: `${-height / 2}px`,
        transform,
        background,
      }}
    >
      {children}
    </div>
  );
}

export function VirtualGallery({ artworks = [], categories = [] }) {
  const rooms = useMemo(
    () => buildExhibitionRooms(artworks, categories),
    [artworks, categories],
  );
  const [roomIndex, setRoomIndex] = useState(0);
  const [tanpuraOn, setTanpuraOn] = useState(false);
  const [tanpuraUnavailable, setTanpuraUnavailable] = useState(false);
  const g3dRef = useRef(null);
  const camElRef = useRef(null);
  const cameraRef = useRef(createGalleryCamera());
  const dragRef = useRef(null);
  const movedRef = useRef(false);

  const exhibition = rooms[roomIndex] || rooms[0] || VIRTUAL_EXHIBITIONS[0];
  const walls = exhibition?.walls || { front: [], right: [], left: [], back: [] };
  const gilded = isGildedExhibition(exhibition);
  const { width: W, depth: D, height: H } = GALLERY_ROOM;
  const wallColor = exhibition?.wallColor || '#173a2d';
  const ink = exhibition?.ink || '#f3e6c4';
  const side = `linear-gradient(90deg,#0003,#0000 40%,#0003),${wallColor}`;

  const applyCam = useCallback(() => {
    const viewport = g3dRef.current;
    const cam = camElRef.current;
    if (!viewport || !cam) {
      return;
    }
    const perspective = galleryPerspective(viewport.clientWidth);
    viewport.style.perspective = `${perspective}px`;
    cam.style.transform = galleryCameraTransform(
      cameraRef.current.yaw,
      cameraRef.current.cz,
      perspective,
    );
  }, []);

  const move = useCallback((key) => {
    if (key === 'next') {
      setRoomIndex((current) => nextGalleryRoom(current, rooms.length));
      return;
    }
    if (typeof key === 'string' && /^r\d+$/.test(key)) {
      setRoomIndex(clampGalleryRoom(key.slice(1), rooms.length));
      return;
    }
    cameraRef.current = applyGalleryMove(cameraRef.current, key);
    applyCam();
  }, [applyCam, rooms.length]);

  useLayoutEffect(() => {
    cameraRef.current = createGalleryCamera();
    applyCam();
  }, [applyCam, roomIndex]);

  useEffect(() => {
    const viewport = g3dRef.current;
    if (!viewport || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(() => applyCam());
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [applyCam]);

  useEffect(() => subscribeTanpura((state) => {
    setTanpuraOn(state.on);
    setTanpuraUnavailable(state.unavailable);
  }), []);

  useEffect(() => {
    function onKey(event) {
      if (document.querySelector('.gl.on')) {
        return;
      }
      const action = galleryKeyboardAction(event.key, { target: event.target });
      if (!action) {
        return;
      }
      event.preventDefault();
      move(action);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  function captureGalleryPointer(event) {
    const node = event.currentTarget;
    const pointerId = event.pointerId;
    if (!node || typeof pointerId !== 'number' || typeof node.setPointerCapture !== 'function') {
      return;
    }
    try {
      node.setPointerCapture(pointerId);
    } catch {
      /* Synthetic or already-released pointers cannot capture. */
    }
  }

  function releaseGalleryPointer(event) {
    const node = event.currentTarget;
    const pointerId = event.pointerId;
    if (!node || typeof pointerId !== 'number' || typeof node.releasePointerCapture !== 'function') {
      return;
    }
    try {
      if (typeof node.hasPointerCapture !== 'function' || node.hasPointerCapture(pointerId)) {
        node.releasePointerCapture(pointerId);
      }
    } catch {
      /* pointercancel or a follow-up mouseup can fire after capture is already gone. */
    }
  }

  function onPointerDown(event) {
    if (event.target.closest('.g3dui')) {
      return;
    }
    if (dragRef.current) {
      return;
    }
    captureGalleryPointer(event);
    dragRef.current = {
      x: event.clientX,
      yaw: cameraRef.current.yaw,
    };
    movedRef.current = false;
    camElRef.current?.classList.add('drag');
  }

  function onPointerMove(event) {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    const dx = event.clientX - drag.x;
    if (Math.abs(dx) > GALLERY_CAMERA.dragClickThreshold) {
      movedRef.current = true;
    }
    cameraRef.current = {
      ...cameraRef.current,
      yaw: drag.yaw + dx * GALLERY_CAMERA.dragSensitivity,
    };
    applyCam();
  }

  function onPointerUp(event) {
    dragRef.current = null;
    camElRef.current?.classList.remove('drag');
    releaseGalleryPointer(event);
  }

  function onClickCapture(event) {
    if (!movedRef.current) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    movedRef.current = false;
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

  return (
    <div className="g3-page">
      <div className="page-shell g3-intro">
        <SiteBreadcrumbs items={[{ href: '/', label: 'Home' }, { label: '3D virtual gallery' }]} />
        <h1 className="font-display g3-title">Virtual gallery</h1>
        <p className="g3-lede mute">
          Walk through our current exhibitions. Drag to look around, use the arrow keys or buttons to move, and select any work to view it.
        </p>
      </div>

      <section className="page-shell g3-band">
        <div
          ref={g3dRef}
          className="g3d"
          aria-label="Virtual gallery room"
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onMouseDown={onPointerDown}
          onMouseMove={onPointerMove}
          onMouseUp={onPointerUp}
          onClickCapture={onClickCapture}
        >
          <div ref={camElRef} className="cam">
            <GalleryWall
              width={W}
              height={H}
              transform={`translateZ(${-D / 2}px)`}
              background={`radial-gradient(ellipse at 50% 0,#fff2,#0000 60%),${wallColor}`}
            >
              {walls.front.map((artwork) => (
                <GalleryPlate key={artwork.id} artwork={artwork} gilded={gilded} />
              ))}
            </GalleryWall>
            <GalleryWall
              width={D}
              height={H}
              transform={`rotateY(90deg) translateZ(${-W / 2}px)`}
              background={side}
            >
              {walls.right.map((artwork) => (
                <GalleryPlate key={artwork.id} artwork={artwork} gilded={gilded} />
              ))}
            </GalleryWall>
            <GalleryWall
              width={D}
              height={H}
              transform={`rotateY(-90deg) translateZ(${-W / 2}px)`}
              background={side}
            >
              {walls.left.map((artwork) => (
                <GalleryPlate key={artwork.id} artwork={artwork} gilded={gilded} />
              ))}
            </GalleryWall>
            <GalleryWall
              width={W}
              height={H}
              transform={`rotateY(180deg) translateZ(${-D / 2}px)`}
              background={wallColor}
            >
              <div className="g3-exh" style={{ color: ink }}>
                <div className="g3-exh-name">{exhibition.name}</div>
                <p>An Art Nzuri exhibition</p>
              </div>
              {walls.back.map((artwork) => (
                <GalleryPlate key={artwork.id} artwork={artwork} gilded={gilded} />
              ))}
            </GalleryWall>
            <GalleryWall
              width={W}
              height={D}
              transform={`rotateX(90deg) translateZ(${-H / 2}px)`}
              background="repeating-linear-gradient(90deg,#5e4029 0 70px,#6b4a32 70px 140px)"
              decorative
            />
            <GalleryWall
              width={W}
              height={D}
              transform={`rotateX(-90deg) translateZ(${-H / 2}px)`}
              background="repeating-linear-gradient(0deg,#1a1417 0 200px,#2a2326 200px 214px)"
              decorative
            />
          </div>
          <div className="g3dui">
            <button type="button" aria-label="Look left" onClick={() => move('left')}>◀</button>
            <button type="button" aria-label="Walk forward" onClick={() => move('fwd')}>▲</button>
            <button type="button" aria-label="Step back" onClick={() => move('back')}>▼</button>
            <button type="button" aria-label="Look right" onClick={() => move('right')}>▶</button>
            <button type="button" onClick={() => move('next')}>Next room</button>
            <button
              type="button"
              className={`sndb${tanpuraOn ? ' on' : ''}`}
              aria-pressed={tanpuraOn}
              onClick={onTanpura}
            >
              {tanpuraOn ? '♪ Stop tanpura' : '♪ Tanpura'}
            </button>
          </div>
        </div>

        <div className="g3-info">
          <div>
            <span className="kick">Room {roomIndex + 1} of {rooms.length}</span>
            <h2 className="font-display">{exhibition.name}</h2>
            {exhibition.empty ? (
              <p className="mute g3-empty">
                No published works in this exhibition yet. Other rooms may still have works from the live catalogue.
              </p>
            ) : null}
            {tanpuraUnavailable ? (
              <p className="mute g3-empty">Tanpura is not available in this browser.</p>
            ) : null}
          </div>
          <div className="g3-rooms" role="group" aria-label="Choose exhibition">
            {rooms.map((room, index) => (
              <button
                key={room.id}
                type="button"
                className={`g3-pill${index === roomIndex ? ' on' : ''}`}
                aria-pressed={index === roomIndex}
                onClick={() => setRoomIndex(index)}
              >
                {room.name}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
