'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createBrowserArtApi, getBrowserAccessToken } from '@/lib/browser-api';
import { ApiClientError } from '@/lib/api-client';
import { artformCoverStoragePath } from '@/lib/artform-cover';
import { explainStorageUploadError } from '@/lib/artwork-image-constraints';
import { uploadArtworkImageFile } from '@/lib/artwork-image-upload';
import { getSupabasePublishableKey, getSupabaseUrl, isSupabaseConfigured } from '@/lib/env';
import { useArtworkImageConstraints } from '@/lib/use-artwork-image-constraints';
import {
  ARTFORM_EXHIBITIONS,
  ARTWORK_COLOUR_OPTIONS,
  ARTWORK_COLOUR_SWATCHES,
  ARTWORK_MEDIUM_OPTIONS,
  ARTWORK_MEDIUM_OTHER,
  addArtformId,
  addColourTag,
  colourOptionLabel,
  filterSelectOptions,
  removeArtformId,
  removeColourTag,
  slugifyArtformName,
  validateNewArtform,
} from '@/lib/artwork-classification';
import { ArtformCoverUpload } from './artform-cover-upload';

function useDismiss(open, onClose) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    function onPointerDown(event) {
      if (ref.current && !ref.current.contains(event.target)) {
        onClose();
      }
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);
  return ref;
}

function ClassificationField({ id, label, hint, error, children }) {
  return (
    <div className="class-field space-y-2">
      <span className="label-md text-patina" id={`${id}-label`}>{label}</span>
      {children}
      {hint ? <span className="block text-xs text-patina">{hint}</span> : null}
      {error ? <span className="block text-xs text-error" role="alert">{error}</span> : null}
    </div>
  );
}

function ArtformComposer({ onCancel, onCreated }) {
  const [name, setName] = useState('');
  const [exhibition, setExhibition] = useState('');
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [pendingFile, setPendingFile] = useState(null);
  const [savedArtform, setSavedArtform] = useState(null);
  const slugPreview = slugifyArtformName(name);
  const {
    constraints,
    constraintsError,
    constraintsLoading,
    retryConstraints,
  } = useArtworkImageConstraints();

  async function persistComposerCover(client, artformId, file) {
    if (!file) {
      return;
    }
    if (!isSupabaseConfigured()) {
      throw new Error('Supabase is not configured for cover uploads.');
    }
    const path = artformCoverStoragePath(artformId, file.name);
    try {
      await uploadArtworkImageFile({
        supabaseUrl: getSupabaseUrl(),
        publishableKey: getSupabasePublishableKey(),
        accessToken: await getBrowserAccessToken(),
        path,
        file,
      });
    } catch (uploadError) {
      throw new Error(uploadError?.message || explainStorageUploadError(uploadError));
    }
    await client.updateArtform(artformId, { coverImagePath: path });
  }

  async function onSubmit(event) {
    event.preventDefault();
    event.stopPropagation();
    if (pending) {
      return;
    }
    const parsed = validateNewArtform({ name, exhibition });
    if (Object.keys(parsed.errors).length > 0) {
      setErrors(parsed.errors);
      setServerError('');
      return;
    }
    setErrors({});
    setServerError('');
    setPending(true);
    try {
      const client = await createBrowserArtApi();
      let created = savedArtform;
      if (!created) {
        created = await client.createArtform({
          name: parsed.name,
          exhibition: parsed.exhibition,
        });
        setSavedArtform(created);
      }
      if (pendingFile) {
        await persistComposerCover(client, created.id, pendingFile);
      }
      onCreated(created);
    } catch (caught) {
      setServerError(caught instanceof ApiClientError ? caught.message : caught.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="class-composer" data-testid="artform-composer">
      <p className="label-md text-patina">New artform</p>
      <label className="block space-y-1">
        <span className="text-xs text-patina">Artform name</span>
        <input
          className="field-input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={150}
          autoFocus
          aria-invalid={Boolean(errors.name)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              onSubmit(event);
            }
          }}
        />
        {errors.name ? <span className="block text-xs text-error" role="alert">{errors.name}</span> : null}
      </label>
      <label className="block space-y-1">
        <span className="text-xs text-patina">Exhibition assignment</span>
        <select
          className="field-input"
          value={exhibition}
          onChange={(event) => setExhibition(event.target.value)}
          aria-invalid={Boolean(errors.exhibition)}
        >
          <option value="">No Exhibition</option>
          {ARTFORM_EXHIBITIONS.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
        {errors.exhibition ? <span className="block text-xs text-error" role="alert">{errors.exhibition}</span> : null}
      </label>
      <p className="text-xs text-patina">
        Slug: {slugPreview || 'generated from the name'}
      </p>
      <ArtformCoverUpload
        coverImagePath={null}
        coverUpdatedAt={null}
        constraints={constraints}
        constraintsError={constraintsError}
        constraintsLoading={constraintsLoading}
        onRetryConstraints={retryConstraints}
        onPendingFile={setPendingFile}
        onRemove={() => setPendingFile(null)}
      />
      {savedArtform ? (
        <p className="text-xs text-patina" role="status">
          Artform saved. Retry the cover upload, or cancel and assign it without a cover.
        </p>
      ) : null}
      {serverError ? <p className="text-xs text-error" role="alert">{serverError}</p> : null}
      <div className="flex flex-wrap gap-3">
        <button className="btn-primary" type="button" disabled={pending} onClick={onSubmit}>
          {pending ? 'Saving…' : savedArtform ? 'Retry cover upload' : 'Save artform'}
        </button>
        <button className="btn-secondary" type="button" disabled={pending} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

export function ArtformMultiSelect({
  artforms,
  value,
  onChange,
  onCreated,
  error,
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const dismissRef = useDismiss(open, () => setOpen(false));

  function openComposer() {
    setOpen(false);
    setComposerOpen(true);
  }

  const selected = useMemo(
    () => artforms.filter((item) => value.includes(item.id)),
    [artforms, value],
  );
  const available = useMemo(
    () => filterSelectOptions(artforms, query, value),
    [artforms, query, value],
  );

  function selectOption(option) {
    onChange(addArtformId(value, option.id));
    setQuery('');
    setActiveIndex(0);
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => Math.min(available.length - 1, current + 1));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => Math.max(0, current - 1));
      return;
    }
    if (event.key === 'Enter' && open && available[activeIndex]) {
      event.preventDefault();
      selectOption(available[activeIndex]);
    }
  }

  return (
    <ClassificationField
      id={id}
      label="Artform"
      hint="Searchable. An artwork may belong to more than one tradition."
      error={error}
    >
      <div className="class-combo" ref={dismissRef}>
        {selected.length > 0 ? (
          <div className="class-chips" data-testid="artform-chips">
            {selected.map((item) => (
              <button
                key={item.id}
                type="button"
                className="class-chip"
                onClick={() => onChange(removeArtformId(value, item.id))}
                aria-label={`Remove ${item.label}`}
              >
                {item.label}
                <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-patina">No artform selected yet.</p>
        )}
        <input
          id={id}
          className="field-input"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-labelledby={`${id}-label`}
          placeholder="Search artforms"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {open ? (
          <ul id={`${id}-list`} role="listbox" className="class-menu" data-testid="artform-menu">
            {available.length === 0 ? (
              <li className="class-empty">No matching artforms</li>
            ) : available.map((option, index) => (
              <li key={option.id} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={index === activeIndex}
                  className={`class-option${index === activeIndex ? ' is-active' : ''}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectOption(option)}
                >
                  {option.label}
                </button>
              </li>
            ))}
            <li role="presentation">
              <button
                type="button"
                className="class-option class-add-option"
                onMouseDown={(event) => event.preventDefault()}
                onClick={openComposer}
              >
                + Add New Artform
              </button>
            </li>
          </ul>
        ) : null}
      </div>
      {composerOpen ? (
        <ArtformComposer
          onCancel={() => setComposerOpen(false)}
          onCreated={(artform) => {
            setComposerOpen(false);
            onCreated?.(artform);
          }}
        />
      ) : (
        <button type="button" className="class-add" onClick={openComposer}>
          + Add New Artform
        </button>
      )}
    </ClassificationField>
  );
}

export function ColourMultiSelect({ value, onChange, error }) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const dismissRef = useDismiss(open, () => setOpen(false));

  const selected = useMemo(
    () => ARTWORK_COLOUR_OPTIONS.filter((item) => value.includes(item.id)),
    [value],
  );
  const available = useMemo(
    () => filterSelectOptions(ARTWORK_COLOUR_OPTIONS, query, value),
    [query, value],
  );

  function selectOption(option) {
    onChange(addColourTag(value, option.id));
    setQuery('');
    setActiveIndex(0);
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => Math.min(available.length - 1, current + 1));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => Math.max(0, current - 1));
      return;
    }
    if (event.key === 'Enter' && open && available[activeIndex]) {
      event.preventDefault();
      selectOption(available[activeIndex]);
    }
  }

  return (
    <ClassificationField
      id={id}
      label="Artwork Colours"
      hint="Palette for Match My Room. An artwork may have more than one colour."
      error={error}
    >
      <div className="class-combo" ref={dismissRef}>
        {selected.length > 0 ? (
          <div className="class-chips" data-testid="colour-chips">
            {selected.map((item) => (
              <button
                key={item.id}
                type="button"
                className="class-chip"
                onClick={() => onChange(removeColourTag(value, item.id))}
                aria-label={`Remove ${item.label}`}
              >
                <i className="class-chip-swatch" style={{ background: ARTWORK_COLOUR_SWATCHES[item.id] }} aria-hidden="true" />
                {item.label}
                <span aria-hidden="true">×</span>
              </button>
            ))}
            <button
              type="button"
              className="class-chip-clear"
              data-testid="colour-clear"
              onClick={() => onChange([])}
            >
              Clear colours
            </button>
          </div>
        ) : (
          <p className="text-xs text-patina">No colours selected yet.</p>
        )}
        <input
          id={id}
          className="field-input"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-labelledby={`${id}-label`}
          placeholder="Search colours"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {open ? (
          <ul id={`${id}-list`} role="listbox" className="class-menu" data-testid="colour-menu">
            {available.length === 0 ? (
              <li className="class-empty">No matching colours</li>
            ) : available.map((option, index) => (
              <li key={option.id} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={index === activeIndex}
                  className={`class-option class-option-colour${index === activeIndex ? ' is-active' : ''}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectOption(option)}
                >
                  <i className="class-chip-swatch" style={{ background: ARTWORK_COLOUR_SWATCHES[option.id] }} aria-hidden="true" />
                  {colourOptionLabel(option.id)}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </ClassificationField>
  );
}

export function MediumSelect({ option, custom, onOptionChange, onCustomChange, error }) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const dismissRef = useDismiss(open, () => setOpen(false));
  const options = useMemo(
    () => ARTWORK_MEDIUM_OPTIONS.map((label) => ({ id: label, label })),
    [],
  );
  const available = useMemo(
    () => filterSelectOptions(options, query),
    [options, query],
  );

  function selectOption(next) {
    onOptionChange(next.id);
    setQuery('');
    setOpen(false);
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => Math.min(available.length - 1, current + 1));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => Math.max(0, current - 1));
      return;
    }
    if (event.key === 'Enter' && open && available[activeIndex]) {
      event.preventDefault();
      selectOption(available[activeIndex]);
    }
  }

  return (
    <ClassificationField
      id={id}
      label="Medium"
      hint="Material used to create the artwork. Choose Other to enter a custom value."
      error={error}
    >
      <div className="class-combo" ref={dismissRef}>
        {option ? (
          <div className="class-chips">
            <button
              type="button"
              className="class-chip"
              onClick={() => {
                onOptionChange('');
                onCustomChange('');
              }}
              aria-label={`Clear ${option}`}
            >
              {option}
              <span aria-hidden="true">×</span>
            </button>
          </div>
        ) : (
          <p className="text-xs text-patina">No medium selected yet.</p>
        )}
        <input
          id={id}
          className="field-input"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-labelledby={`${id}-label`}
          placeholder="Search mediums"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {open ? (
          <ul id={`${id}-list`} role="listbox" className="class-menu" data-testid="medium-menu">
            {available.length === 0 ? (
              <li className="class-empty">No matching mediums</li>
            ) : available.map((item, index) => (
              <li key={item.id} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={item.id === option || index === activeIndex}
                  className={`class-option${item.id === option || index === activeIndex ? ' is-active' : ''}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectOption(item)}
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {option === ARTWORK_MEDIUM_OTHER ? (
        <input
          className="field-input"
          data-testid="medium-custom"
          aria-label="Custom medium"
          placeholder="Describe the medium"
          value={custom}
          onChange={(event) => onCustomChange(event.target.value)}
        />
      ) : null}
    </ClassificationField>
  );
}
