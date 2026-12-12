'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArtworkImageFade } from '@/components/artwork-image-fade';
import { IconClose } from '@/components/icons';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { ButtonLoader } from '@/components/loading';
import { ApiClientError } from '@/lib/api-client';
import { createBrowserArtApi } from '@/lib/browser-api';
import { formatDimensions } from '@/lib/format';
import {
  PLANNER_GAP,
  PLANNER_LAYOUTS,
  PLANNER_PRESETS,
  PLANNER_ROUTE,
  PLANNER_SOFA_HEIGHT_CM,
  PLANNER_SOFA_WIDTH_CM,
  PLANNER_WALL_COLOURS,
  PLANNER_WALL_HEIGHT_CM,
  PLANNER_WALL_WIDTH,
  PLANNER_BASEBOARD_CM,
  PLANNER_DARK_WALLS,
  PLANNER_PERSON_HEIGHT_CM,
  addPlannerArtworksToCart,
  arrangePlannerWall,
  arrangePlannerWallDetailed,
  buildPlannerItems,
  cmToPx,
  constrainPlannerPlacement,
  createPlannerState,
  hydratePlannerState,
  movePlannerPlacement,
  plannerArrangementCopy,
  plannerCartFeedback,
  plannerEligibleArtworks,
  plannerContainScale,
  plannerOptionLabel,
  plannerPriceTotalPaise,
  plannerScale,
  pxToCm,
  readPlannerState,
  relayoutPlanner,
  resizePlannerPlacement,
  resolvePlannerPreset,
  writePlannerState,
} from '@/lib/gallery-wall-planner';
import { artworkStorefrontImageUrl, primaryArtworkImage } from '@/lib/media';
import { formatInrFromPaise } from '@/lib/money';
import { pendingButtonProps } from '@/lib/pending-action';
import { requireSession } from '@/lib/require-browser-session';
import { showToast } from '@/lib/toast';
import { wishlistLoginPath } from '@/lib/wishlist-favourite';

function SofaIllustration({ dark }) {
  const body = dark ? '#d8cfc4' : '#5b3a4a';
  const arm = dark ? '#c9bfb3' : '#4c2f3d';
  const seat = dark ? '#e6ddd2' : '#6b4757';
  return (
    <svg viewBox="0 0 220 85" preserveAspectRatio="none" aria-hidden="true">
      <rect x="8" y="22" width="204" height="40" rx="10" fill={body} />
      <rect x="0" y="36" width="26" height="44" rx="8" fill={arm} />
      <rect x="194" y="36" width="26" height="44" rx="8" fill={arm} />
      <rect x="18" y="52" width="184" height="26" rx="6" fill={seat} />
      <rect x="24" y="78" width="6" height="7" fill="#2a1a12" />
      <rect x="190" y="78" width="6" height="7" fill="#2a1a12" />
    </svg>
  );
}

function PersonSilhouette() {
  return (
    <svg viewBox="0 0 60 200" aria-hidden="true">
      <circle cx="30" cy="16" r="13" fill="#000" />
      <path d="M12 36h36l6 70-8 2-4-44v130h-12v-80h0v80H14V64l-4 44-8-2Z" fill="#000" />
    </svg>
  );
}

function PlannerFrameImage({ artwork }) {
  const image = primaryArtworkImage(artwork);
  const url = artworkStorefrontImageUrl(artwork, image);
  if (!url) {
    return <div className="planner-frame-fallback" aria-hidden="true" />;
  }
  return (
    <ArtworkImageFade
      src={url}
      alt={artwork.title}
      fill
      sizes="(min-width: 1024px) 28vw, 70vw"
      className="object-cover planner-frame-image"
    />
  );
}

export function GalleryWallPlanner({ artworks = [] }) {
  const router = useRouter();
  const wallRef = useRef(null);
  const dragRef = useRef(null);
  const frameRefs = useRef(new Map());
  const [state, setState] = useState(createPlannerState);
  const [hydrated, setHydrated] = useState(false);
  const [wallPx, setWallPx] = useState(0);
  const [maxWallHeightPx, setMaxWallHeightPx] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [pendingBag, setPendingBag] = useState(false);
  const [presetNote, setPresetNote] = useState('');

  const catalogue = useMemo(() => plannerEligibleArtworks(artworks), [artworks]);
  const selectedWorks = useMemo(
    () => state.ids.map((id) => catalogue.find((item) => item.id === id)).filter(Boolean),
    [catalogue, state.ids],
  );
  const addable = useMemo(
    () => catalogue.filter((item) => !state.ids.includes(item.id)),
    [catalogue, state.ids],
  );
  const widthScale = plannerScale(wallPx, state.wall);
  const naturalHeightPx = cmToPx(PLANNER_WALL_HEIGHT_CM, widthScale);
  const wallHeightPx = naturalHeightPx > 0 && maxWallHeightPx > 0
    ? Math.min(naturalHeightPx, maxWallHeightPx)
    : naturalHeightPx;
  const scale = plannerContainScale(
    wallPx,
    wallHeightPx || naturalHeightPx,
    state.wall,
    PLANNER_WALL_HEIGHT_CM,
  );
  const sceneWidthPx = cmToPx(state.wall, scale);
  const sceneHeightPx = cmToPx(PLANNER_WALL_HEIGHT_CM, scale);
  const darkWall = PLANNER_DARK_WALLS.has(state.wc);
  const totalPaise = plannerPriceTotalPaise(selectedWorks);
  const layoutFit = useMemo(() => {
    const items = buildPlannerItems(state.ids, catalogue);
    return arrangePlannerWallDetailed(items, {
      layout: state.layout,
      gap: state.gap,
      wallWidthCm: state.wall,
    }).fit;
  }, [catalogue, state.gap, state.ids, state.layout, state.wall]);
  const info = plannerArrangementCopy(state.placements, state.wall, PLANNER_WALL_HEIGHT_CM, layoutFit);

  useLayoutEffect(() => {
    const restored = hydratePlannerState(readPlannerState(window.localStorage), artworks);
    queueMicrotask(() => {
      setState(restored);
      setHydrated(true);
      if (restored.dropped?.length) {
        showToast({
          type: 'warning',
          message: 'Some saved works are no longer in the catalogue and were removed from the wall.',
        });
      }
    });
    // Hydrate once from browser storage; later catalogue refreshes must not reset the wall.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    writePlannerState(window.localStorage, state);
  }, [hydrated, state]);

  useLayoutEffect(() => {
    const node = wallRef.current;
    if (!node || typeof ResizeObserver !== 'function') {
      return undefined;
    }
    const stackedQuery = window.matchMedia('(max-width: 1000px)');
    const sync = () => {
      setWallPx(node.clientWidth);
      const top = node.getBoundingClientRect().top;
      if (stackedQuery.matches) {
        setMaxWallHeightPx(Math.round(Math.min(window.innerHeight * 0.48, 26 * 16)));
      } else {
        setMaxWallHeightPx(Math.max(240, Math.round(window.innerHeight - top - 52)));
      }
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    window.addEventListener('resize', sync);
    stackedQuery.addEventListener('change', sync);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', sync);
      stackedQuery.removeEventListener('change', sync);
    };
  }, []);

  const commitPlacements = useCallback((updater) => {
    setState((current) => ({
      ...current,
      placements: updater(current.placements, current),
    }));
  }, []);

  const applyLayout = useCallback((ids, layout, extra = {}) => {
    setState((current) => {
      const nextIds = ids || current.ids;
      const nextLayout = layout || current.layout;
      const nextWall = extra.wall ?? current.wall;
      const nextGap = extra.gap ?? current.gap;
      const items = buildPlannerItems(nextIds, catalogue);
      return {
        ...current,
        ...extra,
        ids: nextIds,
        layout: nextLayout,
        wall: nextWall,
        gap: nextGap,
        placements: arrangePlannerWall(items, {
          layout: nextLayout,
          gap: nextGap,
          wallWidthCm: nextWall,
        }),
      };
    });
    setSelectedId(null);
  }, [catalogue]);

  function onLayout(nextLayout) {
    applyLayout(state.ids, nextLayout);
  }

  function onWallWidth(value) {
    const wall = Number(value);
    setState((current) => ({
      ...current,
      wall,
      placements: current.placements.map((item) => constrainPlannerPlacement(item, { wallWidthCm: wall })),
    }));
  }

  function onGap(value) {
    const gap = Number(value);
    setState((current) => ({
      ...current,
      gap,
      placements: relayoutPlanner(current.ids, catalogue, {
        layout: current.layout,
        gap,
        wall: current.wall,
        placements: current.placements,
      }),
    }));
  }

  function onColour(colour) {
    setState((current) => ({ ...current, wc: colour }));
  }

  function onPreset(preset) {
    const resolved = resolvePlannerPreset(preset, catalogue);
    applyLayout(resolved.ids, resolved.layout);
    const items = buildPlannerItems(resolved.ids, catalogue);
    const { fit } = arrangePlannerWallDetailed(items, {
      layout: resolved.layout,
      gap: state.gap,
      wallWidthCm: state.wall,
    });
    const notes = [];
    if (resolved.limited) {
      notes.push(`${preset.label} needs ${resolved.requested} catalogued works; ${resolved.found} published original${resolved.found === 1 ? '' : 's'} with dimensions ${resolved.found === 1 ? 'is' : 'are'} on view.`);
    }
    if (fit.tooTall || fit.tooWide) {
      notes.push('This set cannot sit above the sofa at true scale. Frames stay in the wall above the furniture — try fewer or smaller works, or a wider wall.');
    }
    const note = notes.join(' ');
    setPresetNote(note);
    if (note) {
      showToast({ type: 'warning', message: note });
    }
  }

  function onAdd(artworkId) {
    if (!artworkId || state.ids.includes(artworkId)) {
      return;
    }
    setState((current) => {
      const ids = [...current.ids, artworkId];
      return {
        ...current,
        ids,
        placements: relayoutPlanner(ids, catalogue, {
          layout: current.layout,
          gap: current.gap,
          wall: current.wall,
          placements: current.placements,
        }),
      };
    });
  }

  function onRemove(artworkId) {
    setState((current) => {
      const ids = current.ids.filter((id) => id !== artworkId);
      return {
        ...current,
        ids,
        placements: relayoutPlanner(ids, catalogue, {
          layout: current.layout,
          gap: current.gap,
          wall: current.wall,
          placements: current.placements.filter((item) => item.id !== artworkId),
        }),
      };
    });
    if (selectedId === artworkId) {
      setSelectedId(null);
    }
  }

  function onFramePointerDown(event, placement, mode) {
    if (event.button != null && event.button !== 0) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.nativeEvent?.stopImmediatePropagation?.();
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      /* Synthetic or already-released pointers cannot capture. */
    }
    setSelectedId(placement.id);
    dragRef.current = {
      id: placement.id,
      mode,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      origin: { ...placement },
    };
  }

  useEffect(() => {
    let frame = 0;

    function styleFrame(id, placement) {
      const node = frameRefs.current.get(id);
      if (!node || !(scale > 0)) {
        return;
      }
      node.style.left = `${cmToPx(placement.x, scale)}px`;
      node.style.top = `${cmToPx(placement.y, scale)}px`;
      node.style.width = `${cmToPx(placement.w, scale)}px`;
      node.style.height = `${cmToPx(placement.h, scale)}px`;
    }

    function onMove(event) {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId || !(scale > 0)) {
        return;
      }
      event.preventDefault();
      const dx = pxToCm(event.clientX - drag.startX, scale);
      const dy = pxToCm(event.clientY - drag.startY, scale);
      const bounds = { wallWidthCm: state.wall };
      const next = drag.mode === 'resize'
        ? resizePlannerPlacement(drag.origin, drag.origin.w + dx, {
          ...bounds,
          aspect: drag.origin.w / drag.origin.h,
        })
        : movePlannerPlacement(drag.origin, dx, dy, bounds);
      drag.preview = next;
      if (frame) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = 0;
        const live = dragRef.current;
        if (live?.preview) {
          styleFrame(live.id, live.preview);
        }
      });
    }

    function onUp(event) {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) {
        return;
      }
      const next = drag.preview;
      dragRef.current = null;
      if (!next) {
        return;
      }
      commitPlacements((placements) => placements.map((item) => (
        item.id === next.id ? next : item
      )));
    }

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [commitPlacements, scale, state.wall]);

  function onFrameKeyDown(event, placement) {
    const step = event.shiftKey ? 5 : 1;
    const bounds = { wallWidthCm: state.wall };
    let next = null;
    if (event.key === 'ArrowLeft') {
      next = movePlannerPlacement(placement, -step, 0, bounds);
    } else if (event.key === 'ArrowRight') {
      next = movePlannerPlacement(placement, step, 0, bounds);
    } else if (event.key === 'ArrowUp') {
      next = movePlannerPlacement(placement, 0, -step, bounds);
    } else if (event.key === 'ArrowDown') {
      next = movePlannerPlacement(placement, 0, step, bounds);
    } else if (event.key === '=' || event.key === '+') {
      next = resizePlannerPlacement(placement, placement.w + step, {
        ...bounds,
        aspect: placement.w / placement.h,
      });
    } else if (event.key === '-' || event.key === '_') {
      next = resizePlannerPlacement(placement, placement.w - step, {
        ...bounds,
        aspect: placement.w / placement.h,
      });
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      onRemove(placement.id);
      return;
    }
    if (!next) {
      return;
    }
    event.preventDefault();
    commitPlacements((placements) => placements.map((item) => (
      item.id === next.id ? next : item
    )));
  }

  async function onAddAll() {
    if (!selectedWorks.length || pendingBag) {
      return;
    }
    setPendingBag(true);
    try {
      const session = await requireSession(router, PLANNER_ROUTE);
      if (!session) {
        return;
      }
      const client = await createBrowserArtApi();
      const results = await addPlannerArtworksToCart(
        selectedWorks,
        (artworkId) => client.addCartItem(artworkId),
      );
      const feedback = plannerCartFeedback(results);
      showToast(feedback);
      if (results.unauthorized) {
        router.push(wishlistLoginPath(PLANNER_ROUTE));
        return;
      }
      if (results.added.length) {
        router.refresh();
      }
    } catch (error) {
      if (error?.status === 401) {
        router.push(wishlistLoginPath(PLANNER_ROUTE));
        return;
      }
      showToast({
        type: 'error',
        message: error instanceof ApiClientError ? error.message : error.message,
      });
    } finally {
      setPendingBag(false);
    }
  }

  const sofaWidth = cmToPx(PLANNER_SOFA_WIDTH_CM, scale);
  const sofaHeight = cmToPx(PLANNER_SOFA_HEIGHT_CM, scale);
  const baseboard = cmToPx(PLANNER_BASEBOARD_CM, scale);
  const personHeight = cmToPx(PLANNER_PERSON_HEIGHT_CM, scale);
  const borderW = Math.max(2, 3 * scale);

  return (
    <div className="planner-page">
      <div className="page-shell planner-intro">
        <SiteBreadcrumbs items={[{ href: '/', label: 'Home' }, { label: 'Gallery wall planner' }]} />
        <h1 className="font-display planner-title">Gallery wall planner</h1>
        <p className="planner-lede">
          Compose a wall of several works, each drawn at its catalogued size. Choose a layout, set your wall width and colour, and see how the arrangement sits above a 2.2 m sofa. This is a scale-based planning drawing, not a photographically accurate room rendering. Adding works to the bag does not reserve them.
        </p>
      </div>

      <section className="page-shell planner-band">
        <div className="planner-layout">
          <div className="planner-stage">
            <div
              ref={wallRef}
              className="planner-wall"
              style={{
                background: state.wc,
                width: '100%',
                height: wallHeightPx > 0 ? `${wallHeightPx}px` : undefined,
                aspectRatio: wallHeightPx > 0 ? undefined : `${state.wall} / ${PLANNER_WALL_HEIGHT_CM}`,
              }}
              onPointerDown={() => setSelectedId(null)}
            >
              <div
                className="planner-wall-scene"
                style={{
                  width: sceneWidthPx > 0 ? `${sceneWidthPx}px` : '100%',
                  height: sceneHeightPx > 0 ? `${sceneHeightPx}px` : '100%',
                }}
              >
              <div className="planner-baseboard" style={{ height: `${baseboard}px` }} />
              {scale > 0 ? (
                <>
                  <div
                    className="planner-sofa"
                    style={{
                      width: `${sofaWidth}px`,
                      height: `${sofaHeight}px`,
                      bottom: `${baseboard}px`,
                      left: `${(sceneWidthPx - sofaWidth) / 2}px`,
                    }}
                  >
                    <SofaIllustration dark={darkWall} />
                  </div>
                  <div
                    className="planner-person"
                    style={{
                      height: `${personHeight}px`,
                      right: `${12 * scale}px`,
                      bottom: `${baseboard}px`,
                    }}
                  >
                    <PersonSilhouette />
                  </div>
                  {state.placements.map((placement) => {
                    const artwork = selectedWorks.find((item) => item.id === placement.id);
                    if (!artwork) {
                      return null;
                    }
                    const selected = selectedId === placement.id;
                    return (
                      <div
                        key={placement.id}
                        ref={(node) => {
                          if (node) {
                            frameRefs.current.set(placement.id, node);
                          } else {
                            frameRefs.current.delete(placement.id);
                          }
                        }}
                        className={`planner-frame${selected ? ' is-selected' : ''}`}
                        style={{
                          left: `${cmToPx(placement.x, scale)}px`,
                          top: `${cmToPx(placement.y, scale)}px`,
                          width: `${cmToPx(placement.w, scale)}px`,
                          height: `${cmToPx(placement.h, scale)}px`,
                          borderWidth: `${borderW}px`,
                          zIndex: selected ? 4 : 2,
                        }}
                        tabIndex={0}
                        role="button"
                        aria-label={`${artwork.title}. Drag to move, use the handle or plus and minus keys to resize.`}
                        onPointerDown={(event) => onFramePointerDown(event, placement, 'move')}
                        onKeyDown={(event) => onFrameKeyDown(event, placement)}
                        onFocus={() => setSelectedId(placement.id)}
                      >
                        <PlannerFrameImage artwork={artwork} />
                        {selected ? (
                          <span
                            className="planner-resize"
                            aria-hidden="true"
                            onPointerDown={(event) => onFramePointerDown(event, placement, 'resize')}
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </>
              ) : null}
              </div>
            </div>
            <p className="planner-info">{info}</p>
          </div>

          <aside className="planner-side">
            <p className="planner-label">Layout</p>
            <div className="planner-seg" role="group" aria-label="Wall layout">
              {PLANNER_LAYOUTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={state.layout === item.id ? 'is-on' : undefined}
                  onClick={() => onLayout(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <label className="planner-range">
              <span>Wall width: <b>{state.wall} cm</b></span>
              <input
                type="range"
                min={PLANNER_WALL_WIDTH.min}
                max={PLANNER_WALL_WIDTH.max}
                step={PLANNER_WALL_WIDTH.step}
                value={state.wall}
                onChange={(event) => onWallWidth(event.target.value)}
              />
            </label>

            <label className="planner-range">
              <span>Space between frames: <b>{state.gap} cm</b></span>
              <input
                type="range"
                min={PLANNER_GAP.min}
                max={PLANNER_GAP.max}
                step={PLANNER_GAP.step}
                value={state.gap}
                onChange={(event) => onGap(event.target.value)}
              />
            </label>

            <p className="planner-label">Wall colour</p>
            <div className="planner-swatches" role="group" aria-label="Wall colour">
              {PLANNER_WALL_COLOURS.map((colour) => (
                <button
                  key={colour}
                  type="button"
                  className={state.wc === colour ? 'is-on' : undefined}
                  style={{ background: colour }}
                  aria-label={`Wall colour ${colour}`}
                  aria-pressed={state.wc === colour}
                  onClick={() => onColour(colour)}
                />
              ))}
            </div>

            <p className="planner-label">Start from a set</p>
            <div className="planner-seg planner-presets">
              {PLANNER_PRESETS.map((preset) => (
                <button key={preset.id} type="button" onClick={() => onPreset(preset)}>
                  {preset.label}
                </button>
              ))}
            </div>
            {presetNote ? <p className="planner-note">{presetNote}</p> : null}

            <p className="planner-label">On this wall ({selectedWorks.length})</p>
            <div className="planner-list">
              {selectedWorks.map((artwork) => {
                const thumb = artworkStorefrontImageUrl(artwork, primaryArtworkImage(artwork));
                return (
                  <div key={artwork.id} className="planner-list-item">
                    <div className="planner-thumb">
                      {thumb ? (
                        <ArtworkImageFade src={thumb} alt="" fill sizes="44px" className="object-cover" />
                      ) : null}
                    </div>
                    <span>
                      <b>{artwork.title}</b>
                      <br />
                      <span className="planner-mute">
                        {formatDimensions(artwork) || 'Size not catalogued'} · {formatInrFromPaise(artwork.pricePaise)}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="planner-remove"
                      aria-label={`Remove ${artwork.title}`}
                      onClick={() => onRemove(artwork.id)}
                    >
                      <IconClose className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <label className="sr-only" htmlFor="planner-add">Add a work</label>
            <select
              id="planner-add"
              className="planner-add"
              value=""
              aria-label="Add a work"
              onChange={(event) => {
                onAdd(event.target.value);
                event.target.value = '';
              }}
            >
              <option value="">+ Add a work…</option>
              {addable.map((artwork) => (
                <option key={artwork.id} value={artwork.id}>
                  {plannerOptionLabel(artwork)}
                </option>
              ))}
            </select>
            {catalogue.length === 0 ? (
              <p className="planner-note">No published works with catalogued dimensions are available to plan at true scale.</p>
            ) : null}

            <div className="planner-checkout">
              <div className="planner-total">
                <span>Gallery wall total</span>
                <b>{formatInrFromPaise(totalPaise)}</b>
              </div>

              <button
                type="button"
                className="btn-primary planner-bag"
                disabled={!selectedWorks.length}
                {...pendingButtonProps(pendingBag)}
                onClick={onAddAll}
              >
                {pendingBag ? <ButtonLoader label="Adding…" /> : 'Add all to bag'}
              </button>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
