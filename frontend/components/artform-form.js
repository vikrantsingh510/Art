'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBrowserArtApi, getBrowserAccessToken } from '@/lib/browser-api';
import { ApiClientError } from '@/lib/api-client';
import { useArtworkImageConstraints } from '@/lib/use-artwork-image-constraints';
import { artformCoverStoragePath, isArtformCoverPath } from '@/lib/artform-cover';
import { ARTFORM_EXHIBITIONS, slugifyArtformName } from '@/lib/artwork-classification';
import { getSupabasePublishableKey, getSupabaseUrl, isSupabaseConfigured } from '@/lib/env';
import { explainStorageUploadError } from '@/lib/artwork-image-constraints';
import { deleteArtworkImageFile, uploadArtworkImageFile } from '@/lib/artwork-image-upload';
import { pendingButtonProps } from '@/lib/pending-action';
import { ArtformCoverUpload } from './artform-cover-upload';
import { ActionStatus, ButtonLoader } from './loading';
import { Field } from './ui';

function fieldsFromArtform(artform) {
  return {
    name: artform?.name || '',
    exhibition: artform?.exhibition || '',
  };
}

export function ArtformForm({ artform = null, mode = 'create' }) {
  const router = useRouter();
  const [fields, setFields] = useState(() => fieldsFromArtform(artform));
  const [coverPath, setCoverPath] = useState(artform?.coverImagePath || null);
  const [coverUpdatedAt, setCoverUpdatedAt] = useState(artform?.updatedAt || null);
  const [pendingFile, setPendingFile] = useState(null);
  const [savedId, setSavedId] = useState(artform?.id || null);
  const [isActive, setIsActive] = useState(artform?.isActive !== false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [message, setMessage] = useState('');
  const {
    constraints,
    constraintsError,
    constraintsLoading,
    retryConstraints,
  } = useArtworkImageConstraints();

  function updateField(name, value) {
    setFields((current) => ({ ...current, [name]: value }));
  }

  async function storageSession() {
    return {
      supabaseUrl: getSupabaseUrl(),
      publishableKey: getSupabasePublishableKey(),
      accessToken: await getBrowserAccessToken(),
    };
  }

  async function persistCover(client, artformId, currentPath) {
    if (!pendingFile) {
      return {
        path: currentPath,
        updatedAt: coverUpdatedAt,
        artform: null,
      };
    }
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase is not configured for cover uploads.');
    }
    const path = artformCoverStoragePath(artformId, pendingFile.name);
    const session = await storageSession();
    try {
      await uploadArtworkImageFile({
        ...session,
        path,
        file: pendingFile,
      });
    } catch (uploadError) {
      throw new Error(uploadError?.message || explainStorageUploadError(uploadError));
    }
    const updated = await client.updateArtform(artformId, { coverImagePath: path });
    const nextPath = updated?.coverImagePath || path;
    if (currentPath && currentPath !== nextPath && isArtformCoverPath(artformId, currentPath)) {
      try {
        await deleteArtworkImageFile({ ...session, path: currentPath });
      } catch {
        // Best-effort cleanup after the new cover is saved.
      }
    }
    setPendingFile(null);
    setCoverPath(nextPath);
    setCoverUpdatedAt(updated?.updatedAt || new Date().toISOString());
    return {
      path: nextPath,
      updatedAt: updated?.updatedAt || null,
      artform: updated,
    };
  }

  async function persist() {
    setPending(true);
    setError('');
    setFieldErrors({});
    setMessage('');
    if (!fields.name.trim()) {
      setFieldErrors({ name: 'A name is required.' });
      setPending(false);
      return;
    }
    try {
      const client = await createBrowserArtApi();
      const payload = {
        name: fields.name.trim(),
        exhibition: fields.exhibition || null,
        isActive,
      };

      const hadPendingCover = Boolean(pendingFile);
      let current = null;
      if (savedId) {
        current = await client.updateArtform(savedId, payload);
      } else {
        current = await client.createArtform({
          name: payload.name,
          exhibition: payload.exhibition,
        });
        setSavedId(current.id);
        if (payload.isActive === false) {
          current = await client.updateArtform(current.id, { isActive: false });
        }
      }

      let nextCoverPath = coverPath;
      let nextCoverUpdatedAt = coverUpdatedAt;
      if (hadPendingCover) {
        const uploaded = await persistCover(client, current.id, current.coverImagePath || coverPath);
        nextCoverPath = uploaded.path;
        nextCoverUpdatedAt = uploaded.updatedAt || nextCoverUpdatedAt;
        current = uploaded.artform || current;
      } else if (nextCoverPath !== (current.coverImagePath || null)) {
        const previousPath = current.coverImagePath;
        current = await client.updateArtform(current.id, { coverImagePath: nextCoverPath });
        nextCoverPath = current.coverImagePath || nextCoverPath;
        nextCoverUpdatedAt = current.updatedAt || nextCoverUpdatedAt;
        if (!nextCoverPath && previousPath && isArtformCoverPath(current.id, previousPath)) {
          try {
            await deleteArtworkImageFile({
              ...(await storageSession()),
              path: previousPath,
            });
          } catch {
            // Database reference is already cleared.
          }
        }
      }

      setCoverPath(hadPendingCover ? nextCoverPath : (current.coverImagePath || null));
      setCoverUpdatedAt(
        hadPendingCover
          ? (current.updatedAt || nextCoverUpdatedAt)
          : (current.updatedAt || null),
      );
      setIsActive(current.isActive !== false);
      setMessage('Artform saved.');
      const editHref = `/admin/artforms/${current.id}/edit`;
      if (mode !== 'edit' || savedId !== current.id) {
        router.replace(editHref);
      }
      router.refresh();
    } catch (caught) {
      const details = caught instanceof ApiClientError ? caught.details : null;
      const nextFieldErrors = {};
      if (Array.isArray(details)) {
        details.forEach((detail) => {
          if (detail?.path && detail?.message) {
            nextFieldErrors[detail.path] = detail.message;
          }
        });
      }
      if (caught instanceof ApiClientError && caught.status === 409 && !nextFieldErrors.name) {
        nextFieldErrors.name = caught.message;
      }
      setFieldErrors(nextFieldErrors);
      setError(caught instanceof ApiClientError ? caught.message : caught.message);
    } finally {
      setPending(false);
    }
  }

  const slugPreview = slugifyArtformName(fields.name);

  return (
    <form
      className="space-y-10 max-w-3xl"
      data-testid="artform-form"
      onSubmit={(event) => {
        event.preventDefault();
        persist();
      }}
    >
      <section className="space-y-5">
        <h2 className="font-display text-2xl">Artform</h2>
        <Field label="Name" error={fieldErrors.name}>
          <input
            className="field-input"
            value={fields.name}
            maxLength={150}
            required
            onChange={(event) => updateField('name', event.target.value)}
          />
        </Field>
        <p className="text-xs text-patina">
          Slug: {slugPreview || 'generated from the name'}
        </p>
        <Field label="Exhibition assignment" error={fieldErrors.exhibition}>
          <select
            className="field-input"
            value={fields.exhibition}
            onChange={(event) => updateField('exhibition', event.target.value)}
          >
            <option value="">No Exhibition</option>
            {ARTFORM_EXHIBITIONS.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="h-3.5 w-3.5 accent-charcoal"
            checked={isActive}
            onChange={(event) => setIsActive(event.target.checked)}
          />
          Active
        </label>
      </section>

      <section className="space-y-5">
        <h2 className="font-display text-2xl">Cover</h2>
        <ArtformCoverUpload
          key={`${coverPath || 'none'}::${coverUpdatedAt || 'new'}`}
          coverImagePath={coverPath}
          coverUpdatedAt={coverUpdatedAt}
          constraints={constraints}
          constraintsError={constraintsError}
          constraintsLoading={constraintsLoading}
          onRetryConstraints={retryConstraints}
          onPendingFile={setPendingFile}
          onRemove={() => {
            setPendingFile(null);
            setCoverPath(null);
          }}
        />
      </section>

      <div className="admin-sticky-actions">
      <ActionStatus pending={pending} pendingLabel="Saving artform" message={message} error={error} />

      <div className="flex flex-wrap gap-3">
        <button className="btn-primary" type="submit" {...pendingButtonProps(pending)}>
          {pending ? <ButtonLoader label="Saving" /> : 'Save artform'}
        </button>
        <a className="btn-secondary" href="/admin/artforms">Cancel</a>
      </div>
      </div>
    </form>
  );
}
