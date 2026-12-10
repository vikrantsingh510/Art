'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  MATCH_ROOM_CATEGORY_SWATCHES,
  MATCH_ROOM_DEFAULT_HEX,
  colourCategoryLabel,
  createMatchRoomColourSession,
} from '@/lib/match-room-colour';
import { Field, Notice } from './ui';
import { InlineLoader } from './loading';

function PaletteSwatches({ colours, testId }) {
  if (!colours?.length) {
    return null;
  }
  return (
    <div className="match-room-palette" data-testid={testId}>
      {colours.map((colour) => (
        <span key={`${colour.hex}-${colour.category}`} className="match-room-swatch">
          <i style={{ background: colour.hex }} title={colour.hex} />
          <em>{colour.hex}</em>
        </span>
      ))}
    </div>
  );
}

function CategoryList({ categories, testId }) {
  if (!categories?.length) {
    return <p className="text-sm text-on-surface-variant">No colour categories yet.</p>;
  }
  return (
    <ul className="match-room-cats" data-testid={testId}>
      {categories.map((id) => (
        <li key={id}>
          <i style={{ background: MATCH_ROOM_CATEGORY_SWATCHES[id] }} aria-hidden="true" />
          {colourCategoryLabel(id)}
        </li>
      ))}
    </ul>
  );
}

export function MatchRoomColourDetector({ session: injectedSession, ...options } = {}) {
  const inputId = useId();
  const colourId = useId();
  const fileRef = useRef(null);
  const ownsSession = useRef(!injectedSession);
  const [session] = useState(() => injectedSession || createMatchRoomColourSession(options));
  const [view, setView] = useState(() => session.getState());

  useEffect(() => {
    const unsubscribe = session.subscribe(setView);
    const shouldDispose = ownsSession.current;
    return () => {
      unsubscribe();
      if (shouldDispose) {
        session.dispose();
      }
    };
  }, [session]);

  async function onFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    await session.selectPhoto(file);
  }

  return (
    <div className="match-room-detector" data-testid="match-room-detector">
      <div className="match-room-grid">
        <section className="match-room-panel" aria-labelledby={`${inputId}-photo-heading`}>
          <h2 id={`${inputId}-photo-heading`} className="font-display text-2xl">Room photograph</h2>
          <p id={`${inputId}-privacy`} className="mt-2 text-sm text-on-surface-variant">
            JPEG, PNG, WebP or GIF, up to 10 MB. The photograph stays in this browser. It is not uploaded or stored.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              className="btn-primary"
              type="button"
              disabled={view.loading}
              aria-describedby={`${inputId}-privacy`}
              onClick={() => fileRef.current?.click()}
            >
              {view.previewUrl ? 'Replace photograph' : 'Upload room photo'}
            </button>
            {view.previewUrl ? (
              <button
                className="btn-secondary"
                type="button"
                data-testid="match-room-remove-photo"
                disabled={view.loading}
                onClick={() => session.removePhoto()}
              >
                Remove photograph
              </button>
            ) : null}
          </div>
          <input
            ref={fileRef}
            id={inputId}
            className="sr-only"
            data-testid="match-room-photo-input"
            type="file"
            accept="image/*"
            tabIndex={-1}
            aria-label="Upload a room photograph"
            disabled={view.loading}
            onChange={onFileChange}
          />
          {view.loading ? (
            <div className="mt-4" data-testid="match-room-loading" aria-busy="true" aria-live="polite">
              <InlineLoader label="Reading your photograph…" />
            </div>
          ) : null}
          {view.error ? (
            <div className="mt-4" data-testid="match-room-error" role="alert">
              <Notice tone="error">{view.error}</Notice>
            </div>
          ) : null}
          {view.previewUrl ? (
            // Object-URL previews stay in-browser and cannot use next/image.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="match-room-preview"
              data-testid="match-room-photo-preview"
              src={view.previewUrl}
              alt="Your room"
            />
          ) : null}
          {view.photoResult ? (
            <div className="mt-5 space-y-3">
              <p className="label-md text-patina">Detected from your photograph</p>
              <PaletteSwatches colours={view.photoResult.detectedColours} testId="match-room-photo-palette" />
              <p className="text-sm text-on-surface-variant">
                Reads as {view.photoResult.categories.map(colourCategoryLabel).join(', ').toLowerCase() || 'an unknown palette'}.
              </p>
              <CategoryList categories={view.photoResult.categories} testId="match-room-photo-categories" />
            </div>
          ) : null}
        </section>

        <section className="match-room-panel" aria-labelledby={`${colourId}-heading`}>
          <h2 id={`${colourId}-heading`} className="font-display text-2xl">Wall colour</h2>
          <p className="mt-2 text-sm text-on-surface-variant">
            Pick the main wall colour if you would rather not use a photograph.
          </p>
          <div className="mt-5">
            <Field label="Pick a wall colour">
              <span className="match-room-colour-pick">
                <input
                  id={colourId}
                  data-testid="match-room-colour-input"
                  type="color"
                  value={view.hex || MATCH_ROOM_DEFAULT_HEX}
                  onChange={(event) => session.setManualHex(event.target.value)}
                />
                <span>{view.hex || MATCH_ROOM_DEFAULT_HEX}</span>
              </span>
            </Field>
          </div>
          {view.manualError ? (
            <div className="mt-4" data-testid="match-room-manual-error">
              <Notice tone="error">{view.manualError}</Notice>
            </div>
          ) : null}
          {view.manualResult ? (
            <div className="mt-5 space-y-3" data-testid="match-room-manual-result">
              <p className="label-md text-patina">Selected wall colour</p>
              <PaletteSwatches colours={view.manualResult.detectedColours} testId="match-room-manual-palette" />
              <p className="text-sm text-on-surface-variant">
                RGB {view.manualResult.rgb.join(', ')} · {colourCategoryLabel(view.manualResult.categories[0])}
              </p>
              <CategoryList categories={view.manualResult.categories} testId="match-room-manual-categories" />
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
