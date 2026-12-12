'use client';

import { useMemo, useState } from 'react';
import { ArtworkImageFade } from '@/components/artwork-image-fade';
import { Field, Notice } from '@/components/ui';
import { ButtonLoader } from '@/components/loading';
import { createBrowserArtApi } from '@/lib/browser-api';
import { ApiClientError } from '@/lib/api-client';
import { artworkStorefrontImageUrl, primaryArtworkImage } from '@/lib/media';
import { previewAspectRatio } from '@/lib/ar-assets/storefront';
import {
  SIGNS_OF_THE_HAND_COPY,
  clampSignsPercent,
} from '@/lib/signs-of-the-hand';

function blankPoint(index) {
  return {
    key: `point-${index + 1}`,
    title: '',
    body: '',
    x: 50,
    y: 50,
    published: false,
    detailStoragePath: '',
  };
}

function pointsFromArtwork(artwork) {
  const points = artwork?.handSigns?.points;
  if (!Array.isArray(points) || points.length === 0) {
    return [];
  }
  return points.map((point, index) => ({
    id: point.id,
    key: point.key || `point-${index + 1}`,
    title: point.title || '',
    body: point.body || '',
    x: clampSignsPercent(point.x),
    y: clampSignsPercent(point.y),
    published: point.published === true,
    detailStoragePath: point.detailStoragePath || '',
  }));
}

export function ArtworkHandSignsManager({ artwork }) {
  const artworkId = artwork?.id || null;
  const image = primaryArtworkImage(artwork);
  const src = artworkStorefrontImageUrl(artwork, image);
  const aspect = previewAspectRatio(artwork);
  const [points, setPoints] = useState(() => pointsFromArtwork(artwork));
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const galleryPaths = useMemo(
    () => (artwork?.images || []).map((item) => item.storagePath).filter(Boolean),
    [artwork],
  );

  function updatePoint(index, patch) {
    setPoints((current) => current.map((point, itemIndex) => (
      itemIndex === index ? { ...point, ...patch } : point
    )));
  }

  function addPoint() {
    setPoints((current) => {
      const next = [...current, blankPoint(current.length)];
      setSelected(next.length - 1);
      return next;
    });
  }

  function removePoint(index) {
    setPoints((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setSelected((current) => Math.max(0, Math.min(current, points.length - 2)));
  }

  function onStageClick(event) {
    if (!points.length) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const x = clampSignsPercent(((event.clientX - rect.left) / rect.width) * 100);
    const y = clampSignsPercent(((event.clientY - rect.top) / rect.height) * 100);
    updatePoint(selected, { x, y });
  }

  async function onSave() {
    if (!artworkId || pending) {
      return;
    }
    setPending(true);
    setError('');
    setNote('');
    try {
      const client = await createBrowserArtApi();
      const updated = await client.replaceArtworkHandSigns(artworkId, {
        points: points.map((point, index) => ({
          id: point.id,
          key: point.key,
          title: point.title,
          body: point.body,
          x: Number(point.x),
          y: Number(point.y),
          published: point.published === true,
          detailStoragePath: point.detailStoragePath || null,
          sortOrder: index,
        })),
      });
      setPoints(pointsFromArtwork(updated));
      setNote(SIGNS_OF_THE_HAND_COPY.adminSaved);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : 'Inspection points could not be saved.');
    } finally {
      setPending(false);
    }
  }

  if (!artworkId) {
    return <Notice>{SIGNS_OF_THE_HAND_COPY.adminSaveFirst}</Notice>;
  }

  return (
    <section className="space-y-5" data-testid="artwork-hand-signs-manager">
      <div>
        <h2 className="font-display text-2xl">{SIGNS_OF_THE_HAND_COPY.adminTitle}</h2>
        <p className="text-sm text-on-surface-variant mt-2">{SIGNS_OF_THE_HAND_COPY.adminHint}</p>
      </div>
      {src ? (
        <button
          type="button"
          className="signs-admin-stage"
          style={{ aspectRatio: `${aspect.width} / ${aspect.height}` }}
          onClick={onStageClick}
          aria-label="Place the selected inspection point on the photograph"
          data-testid="artwork-hand-signs-stage"
        >
          <ArtworkImageFade
            src={src}
            alt={image?.altText || artwork?.title || ''}
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-contain"
          />
          {points.map((point, index) => (
            <span
              key={point.id || point.key || index}
              className={`signs-hotspot${selected === index ? ' is-active' : ''}`}
              style={{ left: `${clampSignsPercent(point.x)}%`, top: `${clampSignsPercent(point.y)}%` }}
            >
              {index + 1}
            </span>
          ))}
        </button>
      ) : (
        <Notice>A catalogue photograph is required before inspection points can be placed.</Notice>
      )}
      {points.length === 0 ? (
        <p className="text-sm text-on-surface-variant">{SIGNS_OF_THE_HAND_COPY.adminEmpty}</p>
      ) : null}
      <ol className="signs-admin-list">
        {points.map((point, index) => (
          <li key={point.id || point.key || index} className={selected === index ? 'is-active' : undefined}>
            <button type="button" className="signs-admin-select" onClick={() => setSelected(index)}>
              Point {index + 1}
            </button>
            <Field label="Title">
              <input
                className="field-input"
                value={point.title}
                onChange={(event) => updatePoint(index, { title: event.target.value })}
                onFocus={() => setSelected(index)}
              />
            </Field>
            <Field label="Explanation">
              <textarea
                className="field-input min-h-24"
                value={point.body}
                onChange={(event) => updatePoint(index, { body: event.target.value })}
                onFocus={() => setSelected(index)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="X %">
                <input
                  className="field-input"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={point.x}
                  onChange={(event) => updatePoint(index, { x: clampSignsPercent(event.target.value) })}
                />
              </Field>
              <Field label="Y %">
                <input
                  className="field-input"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={point.y}
                  onChange={(event) => updatePoint(index, { y: clampSignsPercent(event.target.value) })}
                />
              </Field>
            </div>
            {galleryPaths.length ? (
              <Field label="Optional detail image">
                <select
                  className="field-input"
                  value={point.detailStoragePath}
                  onChange={(event) => updatePoint(index, { detailStoragePath: event.target.value })}
                >
                  <option value="">None</option>
                  {galleryPaths.map((path) => (
                    <option key={path} value={path}>{path}</option>
                  ))}
                </select>
              </Field>
            ) : null}
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="h-3.5 w-3.5 accent-charcoal"
                checked={point.published === true}
                onChange={(event) => updatePoint(index, { published: event.target.checked })}
              />
              Published
            </label>
            <button type="button" className="text-link text-sm" onClick={() => removePoint(index)}>
              Remove
            </button>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-secondary" onClick={addPoint} disabled={pending || points.length >= 12}>
          Add inspection point
        </button>
        <button type="button" className="btn-primary" onClick={onSave} disabled={pending} aria-busy={pending}>
          {pending ? <ButtonLoader label={SIGNS_OF_THE_HAND_COPY.adminWorking} /> : 'Save inspection points'}
        </button>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {note ? <Notice>{note}</Notice> : null}
    </section>
  );
}

export default ArtworkHandSignsManager;
