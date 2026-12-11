'use client';

import { useState } from 'react';
import { ArtworkImageConstraintsStatus, isArtworkImagePickerBlocked } from '@/components/artwork-image-constraints-status';
import { Field, Notice } from '@/components/ui';
import { acceptAttributeFromConstraints, validateArtworkImageFile } from '@/lib/artwork-image-constraints';
import { inspectArtworkImageFile } from '@/lib/artwork-image-inspect';
import { explainImagePersistError, persistArtworkDisplayDerivative, persistPendingArtworkImage, purgeCatalogueImage } from '@/lib/artwork-image-upload';
import { createBrowserArtApi, getBrowserAccessToken } from '@/lib/browser-api';
import { getSupabasePublishableKey, getSupabaseUrl, isSupabaseConfigured } from '@/lib/env';
import { publicStorageUrl } from '@/lib/media';
import {
  RAKING_LIGHT_ANGLES,
  RAKING_LIGHT_COPY,
  RAKING_LIGHT_POSITION_HINTS,
  RAKING_LIGHT_POSITION_LABELS,
  adminRakingLightSlots,
  buildRakingLightStoragePath,
} from '@/lib/raking-light';
import { useArtworkImageConstraints } from '@/lib/use-artwork-image-constraints';
import { ApiClientError } from '@/lib/api-client';

export function ArtworkRakingLightManager({ artwork }) {
  const artworkId = artwork?.id || null;
  const {
    constraints,
    constraintsError,
    constraintsLoading,
    retryConstraints,
  } = useArtworkImageConstraints();
  const initial = adminRakingLightSlots(artwork);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [slots, setSlots] = useState(initial.images);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [pendingAngle, setPendingAngle] = useState(null);
  const [toggleBusy, setToggleBusy] = useState(false);
  const accept = acceptAttributeFromConstraints(constraints);
  const pickerBlocked = isArtworkImagePickerBlocked({ constraints, constraintsLoading });
  const completeCount = RAKING_LIGHT_ANGLES.filter((angle) => slots[angle]?.storagePath).length;
  const setComplete = completeCount === 3;
  const busy = Boolean(pendingAngle || toggleBusy);

  function applyRakingLight(payload) {
    const next = adminRakingLightSlots({ rakingLight: payload });
    setEnabled(next.enabled);
    setSlots(next.images);
  }

  async function onToggle(nextEnabled) {
    if (!artworkId || toggleBusy) {
      return;
    }
    const previous = enabled;
    setEnabled(nextEnabled);
    setError('');
    setNote('');
    setToggleBusy(true);
    try {
      const client = await createBrowserArtApi();
      const updated = await client.updateArtworkRakingLightEnabled(artworkId, { enabled: nextEnabled });
      applyRakingLight(updated.rakingLight);
      setNote(nextEnabled ? RAKING_LIGHT_COPY.adminToggleOn : RAKING_LIGHT_COPY.adminToggleOff);
    } catch (caught) {
      setEnabled(previous);
      setError(caught instanceof ApiClientError ? caught.message : explainImagePersistError(caught));
    } finally {
      setToggleBusy(false);
    }
  }

  async function storageSession() {
    const accessToken = await getBrowserAccessToken();
    return {
      supabaseUrl: getSupabaseUrl(),
      publishableKey: getSupabasePublishableKey(),
      accessToken,
    };
  }

  async function onFileSelected(angle, fileList) {
    const file = fileList?.[0];
    if (!file || !artworkId || !enabled || busy) {
      return;
    }
    setError('');
    setNote('');
    const inspection = await inspectArtworkImageFile(file);
    const validation = validateArtworkImageFile(file, constraints, inspection);
    if (!validation.ok) {
      setError(validation.message);
      return;
    }
    if (!isSupabaseConfigured()) {
      setError('Raking-light upload needs Supabase browser configuration.');
      return;
    }

    const previous = slots[angle];
    const path = buildRakingLightStoragePath(artworkId, angle, file.name);
    setPendingAngle(angle);
    try {
      const session = await storageSession();
      const client = await createBrowserArtApi();
      const created = await persistPendingArtworkImage({
        storageSession: session,
        artworkId,
        path,
        file,
        registerCatalogue: () => client.upsertArtworkRakingImage(artworkId, angle, {
          storagePath: path,
          altText: `${RAKING_LIGHT_POSITION_LABELS[angle]} raking-light photograph of ${artwork?.title || 'this artwork'}`,
          mimeType: file.type || null,
          fileSizeBytes: file.size,
        }),
      });
      applyRakingLight(created.rakingLight);
      setNote(RAKING_LIGHT_COPY.adminUploadSuccess);
      await persistArtworkDisplayDerivative({
        originalPath: path,
        file,
        storageSession: session,
        createDerivative: async (source) => {
          const body = new FormData();
          body.append('file', source);
          const response = await fetch('/api/admin/artwork-display', {
            method: 'POST',
            headers: session.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {},
            body,
          });
          if (!response.ok) {
            return null;
          }
          const blob = await response.blob();
          if (!blob?.size) {
            return null;
          }
          return new File([blob], 'display.webp', { type: 'image/webp' });
        },
      });
      const stalePath = created.previousStoragePath || (previous?.storagePath && previous.storagePath !== path
        ? previous.storagePath
        : null);
      if (stalePath) {
        try {
          await purgeCatalogueImage({
            storagePath: stalePath,
            storageSession: session,
            removeCatalogue: async () => ({ skipped: true }),
          });
        } catch {
          setNote('The new photograph is registered. The previous Storage object could not be removed automatically.');
        }
      }
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : explainImagePersistError(caught));
    } finally {
      setPendingAngle(null);
    }
  }

  async function onRemove(angle) {
    const current = slots[angle];
    if (!current?.storagePath || !artworkId || busy) {
      return;
    }
    setError('');
    setNote('');
    setPendingAngle(angle);
    try {
      const session = await storageSession();
      const client = await createBrowserArtApi();
      const removed = await purgeCatalogueImage({
        storagePath: current.storagePath,
        storageSession: session,
        removeCatalogue: () => client.removeArtworkRakingImage(artworkId, angle),
      });
      if (removed?.rakingLight) {
        applyRakingLight(removed.rakingLight);
      } else {
        setSlots((currentSlots) => ({ ...currentSlots, [angle]: null }));
      }
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : explainImagePersistError(caught));
    } finally {
      setPendingAngle(null);
    }
  }

  if (!artworkId) {
    return (
      <section className="space-y-3" data-testid="raking-light-admin">
        <h2 className="font-display text-2xl">{RAKING_LIGHT_COPY.adminTitle}</h2>
        <Notice>{RAKING_LIGHT_COPY.adminSaveFirst}</Notice>
      </section>
    );
  }

  return (
    <section className="space-y-5" data-testid="raking-light-admin">
      <div className="space-y-2">
        <h2 className="font-display text-2xl">{RAKING_LIGHT_COPY.adminTitle}</h2>
        <p className="text-sm text-patina">{RAKING_LIGHT_COPY.adminHint}</p>
        <p className="text-sm text-patina">{RAKING_LIGHT_COPY.adminToggleHint}</p>
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="h-3.5 w-3.5 accent-charcoal"
            checked={enabled}
            disabled={busy}
            aria-busy={toggleBusy}
            data-testid="raking-light-enabled-toggle"
            aria-checked={enabled}
            onChange={(event) => onToggle(event.target.checked)}
          />
          {RAKING_LIGHT_COPY.adminToggle}
        </label>
        <p className="text-sm text-patina" data-testid="raking-light-set-status">
          {setComplete ? 'Complete set' : `Incomplete · ${completeCount} of 3 angles`}
        </p>
      </div>
      {enabled ? (
        <Notice>{setComplete ? RAKING_LIGHT_COPY.adminComplete : RAKING_LIGHT_COPY.adminIncomplete}</Notice>
      ) : (
        <Notice>{RAKING_LIGHT_COPY.adminDisabledNote}</Notice>
      )}
      {enabled ? (
        <>
      <ArtworkImageConstraintsStatus
        constraints={constraints}
        constraintsError={constraintsError}
        constraintsLoading={constraintsLoading}
        onRetry={retryConstraints}
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4" data-testid="raking-light-upload-slots">
        {RAKING_LIGHT_ANGLES.map((angle) => {
          const item = slots[angle];
          const previewUrl = item?.storagePath
            ? publicStorageUrl(item.storagePath)
            : null;
          const angleBusy = pendingAngle === angle;
          const slotBlocked = busy || pickerBlocked;
          return (
            <article key={angle} className="border border-fillet bg-stone p-4 space-y-3" data-raking-angle={angle}>
              <div className="flex items-center justify-between gap-2">
                <p className="label-sm text-bronze">{RAKING_LIGHT_POSITION_LABELS[angle]}</p>
                <p className="label-sm text-patina">{item ? 'Uploaded' : 'Missing'}</p>
              </div>
              <p className="text-sm text-patina">{RAKING_LIGHT_POSITION_HINTS[angle]}</p>
              <div className="h-36 bg-surface-container-low overflow-hidden">
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={previewUrl} alt="" className="h-full w-full object-contain" />
                ) : (
                  <div className="h-full w-full flex items-end p-2">
                    <p className="label-sm text-patina">{angleBusy ? RAKING_LIGHT_COPY.adminWorking : 'No photograph'}</p>
                  </div>
                )}
              </div>
              <Field label={`Upload ${RAKING_LIGHT_POSITION_LABELS[angle].toLowerCase()} photograph`}>
                <input
                  className="field-input"
                  type="file"
                  accept={accept}
                  disabled={slotBlocked}
                  onChange={(event) => {
                    onFileSelected(angle, event.target.files);
                    event.target.value = '';
                  }}
                />
              </Field>
              {item ? (
                <button
                  className="text-link min-h-11 inline-flex items-center"
                  type="button"
                  disabled={busy}
                  onClick={() => onRemove(angle)}
                >
                  {angleBusy ? RAKING_LIGHT_COPY.adminWorking : 'Remove'}
                </button>
              ) : null}
            </article>
          );
        })}
      </div>
        </>
      ) : null}
      {note ? <p className="text-sm text-patina">{note}</p> : null}
      {error ? <p className="text-sm text-error">{error}</p> : null}
    </section>
  );
}

export default ArtworkRakingLightManager;
