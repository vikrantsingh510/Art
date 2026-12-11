'use client';

import { useEffect, useMemo, useState } from 'react';
import { MasterpieceRegionEditor } from '@/components/masterpiece-region-editor';
import { MasterpieceStoryExperience } from '@/components/masterpiece-story-experience';
import { Field, Notice } from '@/components/ui';
import { ApiClientError } from '@/lib/api-client';
import { createBrowserArtApi } from '@/lib/browser-api';
import { artworkStorefrontImageUrl, primaryArtworkImage } from '@/lib/media';
import {
  MASTERPIECE_MAX_STEPS,
  isValidMasterpieceRegion,
} from '@/lib/masterpiece-region';
import {
  MASTERPIECE_STORY_DEFAULT_LABEL,
  emptyMasterpieceStory,
  isMasterpieceStoryComplete,
  masterpiecePublishErrors,
  newMasterpieceStep,
  publicStoryFromEditorState,
  storyFromAdminPayload,
  stepsForApi,
} from '@/lib/masterpiece-story';

export function ArtworkMasterpieceStoryManager({ artwork }) {
  const artworkId = artwork?.id || null;
  const image = primaryArtworkImage(artwork);
  const imageUrl = artworkStorefrontImageUrl(artwork, image);
  const [story, setStory] = useState(() => emptyMasterpieceStory(artworkId));
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(Boolean(artworkId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!artworkId) {
      return undefined;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const client = await createBrowserArtApi();
        const payload = await client.adminArtworkMasterpieceStory(artworkId);
        if (!cancelled) {
          const next = storyFromAdminPayload(payload, artworkId);
          setStory(next);
          setSelectedIndex(0);
        }
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof ApiClientError ? caught.message : 'The story could not be loaded.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [artworkId]);

  const selected = story.steps[selectedIndex] || null;
  const publishErrors = useMemo(() => masterpiecePublishErrors(story), [story]);
  const complete = publishErrors.length === 0;

  function patchStory(partial) {
    setStory((current) => ({ ...current, ...partial }));
    setNote('');
  }

  function patchStep(index, partial) {
    setStory((current) => ({
      ...current,
      steps: current.steps.map((step, stepIndex) => (
        stepIndex === index ? { ...step, ...partial } : step
      )),
    }));
    setNote('');
  }

  function addStep() {
    if (story.steps.length >= MASTERPIECE_MAX_STEPS) {
      setError(`A story can have at most ${MASTERPIECE_MAX_STEPS} steps.`);
      return;
    }
    const next = newMasterpieceStep({ heading: '', description: '' });
    setStory((current) => ({ ...current, steps: [...current.steps, next] }));
    setSelectedIndex(story.steps.length);
    setError('');
    setNote('');
  }

  function removeStep(index) {
    setStory((current) => {
      const steps = current.steps.filter((_, stepIndex) => stepIndex !== index);
      return { ...current, steps };
    });
    setSelectedIndex((current) => Math.max(0, Math.min(current, story.steps.length - 2)));
  }

  function moveStep(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= story.steps.length) {
      return;
    }
    setStory((current) => {
      const steps = [...current.steps];
      const [item] = steps.splice(index, 1);
      steps.splice(target, 0, item);
      return { ...current, steps };
    });
    setSelectedIndex(target);
  }

  async function save(enabledOverride) {
    if (!artworkId || saving) {
      return null;
    }
    const enabled = enabledOverride === undefined ? story.enabled : enabledOverride;
    const incompleteStep = story.steps.find((step, index) => {
      if (!step.heading?.trim() || !step.description?.trim() || !isValidMasterpieceRegion(step.region)) {
        setError(`Step ${index + 1} needs a heading, description, and a valid region before saving.`);
        return true;
      }
      return false;
    });
    if (incompleteStep) {
      return null;
    }
    if (enabled && !isMasterpieceStoryComplete(story)) {
      setError(publishErrors[0] || 'The story is not complete enough to publish.');
      return null;
    }
    setSaving(true);
    setError('');
    setNote('');
    try {
      const client = await createBrowserArtApi();
      const payload = await client.saveArtworkMasterpieceStory(artworkId, {
        enabled,
        introLabel: story.introLabel || MASTERPIECE_STORY_DEFAULT_LABEL,
        introHeading: story.introHeading,
        introDescription: story.introDescription,
        steps: stepsForApi(story.steps),
      });
      const next = storyFromAdminPayload(payload, artworkId);
      setStory(next);
      setNote(enabled ? 'Story saved and published.' : 'Story saved.');
      return next;
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : 'The story could not be saved.');
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function onToggleEnabled(nextEnabled) {
    if (nextEnabled && !complete) {
      setError(publishErrors[0] || 'Complete the story before publishing.');
      return;
    }
    const saved = await save(nextEnabled);
    if (!saved && nextEnabled) {
      return;
    }
  }

  if (!artworkId) {
    return (
      <section className="space-y-3" data-testid="masterpiece-story-admin">
        <h2 className="font-display text-2xl">Inside a Masterpiece</h2>
        <Notice>Save the artwork before adding a story.</Notice>
      </section>
    );
  }

  return (
    <section className="space-y-5" data-testid="masterpiece-story-admin">
      <div>
        <h2 className="font-display text-2xl">Inside a Masterpiece</h2>
        <p className="mt-2 text-sm text-on-surface-variant">
          Select details on the catalogue image and write the story that appears as visitors scroll.
          This is separate from Guided Look, Raking Light, and the artwork gallery.
        </p>
      </div>
      {loading ? <Notice>Loading story…</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {note ? <Notice>{note}</Notice> : null}

      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={story.enabled}
          disabled={saving || loading}
          onChange={(event) => onToggleEnabled(event.target.checked)}
        />
        Publish on the public artwork page
      </label>
      {story.enabled ? (
        <p className="text-xs text-patina">Published stories appear only while this artwork is published and has a catalogue image.</p>
      ) : (
        <p className="text-xs text-patina">Unpublished. Visitors will not see Inside a Masterpiece for this work.</p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Introductory label" htmlFor="masterpiece-intro-label">
          <input
            id="masterpiece-intro-label"
            className="field-input"
            value={story.introLabel}
            onChange={(event) => patchStory({ introLabel: event.target.value })}
            maxLength={80}
          />
        </Field>
        <Field label="Introduction heading" htmlFor="masterpiece-intro-heading">
          <input
            id="masterpiece-intro-heading"
            className="field-input"
            value={story.introHeading}
            onChange={(event) => patchStory({ introHeading: event.target.value })}
            maxLength={160}
            required
          />
        </Field>
      </div>
      <Field label="Introduction" htmlFor="masterpiece-intro-description">
        <textarea
          id="masterpiece-intro-description"
          className="field-input min-h-28"
          value={story.introDescription}
          onChange={(event) => patchStory({ introDescription: event.target.value })}
          maxLength={4000}
        />
      </Field>

      <div className="masterpiece-admin-layout">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-xl">Story steps</h3>
            <button
              type="button"
              className="btn-secondary"
              onClick={addStep}
              disabled={story.steps.length >= MASTERPIECE_MAX_STEPS}
            >
              Add step
            </button>
          </div>
          {story.steps.length === 0 ? (
            <Notice>Add a step, then draw a region on the artwork.</Notice>
          ) : (
            <ol className="masterpiece-step-list">
              {story.steps.map((step, index) => (
                <li key={step.id || step.clientId}>
                  <button
                    type="button"
                    className={`masterpiece-step-item ${index === selectedIndex ? 'is-active' : ''}`}
                    onClick={() => setSelectedIndex(index)}
                  >
                    <span>{index + 1}</span>
                    <strong>{step.heading || 'Untitled step'}</strong>
                    <em>{isValidMasterpieceRegion(step.region) ? 'Region set' : 'No region'}</em>
                  </button>
                  <div className="masterpiece-step-actions">
                    <button type="button" className="btn-secondary" onClick={() => moveStep(index, -1)} disabled={index === 0}>
                      Up
                    </button>
                    <button type="button" className="btn-secondary" onClick={() => moveStep(index, 1)} disabled={index === story.steps.length - 1}>
                      Down
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="space-y-4">
          {selected ? (
            <>
              <p className="label-sm text-patina">Step {selectedIndex + 1} of {story.steps.length}</p>
              <MasterpieceRegionEditor
                key={selected.id || selected.clientId}
                imageUrl={imageUrl}
                imageAlt={image?.altText || artwork?.title || ''}
                region={selected.region}
                onChange={(region) => patchStep(selectedIndex, { region })}
                disabled={saving}
              />
              <Field label="Heading" htmlFor="masterpiece-step-heading">
                <input
                  id="masterpiece-step-heading"
                  className="field-input"
                  value={selected.heading}
                  onChange={(event) => patchStep(selectedIndex, { heading: event.target.value })}
                  maxLength={160}
                />
              </Field>
              <Field label="Description" htmlFor="masterpiece-step-description">
                <textarea
                  id="masterpiece-step-description"
                  className="field-input min-h-28"
                  value={selected.description}
                  onChange={(event) => patchStep(selectedIndex, { description: event.target.value })}
                  maxLength={2000}
                />
              </Field>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => removeStep(selectedIndex)}
              >
                Delete this step
              </button>
            </>
          ) : (
            <Notice>Add a step to open the visual region editor.</Notice>
          )}
        </div>
      </div>

      {!complete ? (
        <Notice>
          {publishErrors[0]} {publishErrors.length > 1 ? `(${publishErrors.length} items to complete)` : ''}
        </Notice>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn-primary" onClick={() => save()} disabled={saving || loading}>
          {saving ? 'Saving…' : 'Save story'}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setPreviewOpen(true)}
          disabled={story.steps.length === 0}
        >
          Preview
        </button>
      </div>

      {previewOpen ? (
        <div className="masterpiece-preview-shell" role="dialog" aria-modal="true" aria-label="Story preview">
          <div className="masterpiece-preview-bar">
            <p>{story.enabled ? 'Published story preview' : 'Unpublished preview'}</p>
            <button type="button" className="btn-secondary" onClick={() => setPreviewOpen(false)}>
              Close preview
            </button>
          </div>
          <MasterpieceStoryExperience
            artwork={artwork}
            story={publicStoryFromEditorState(story)}
            preview
            unpublished={!story.enabled}
          />
        </div>
      ) : null}
    </section>
  );
}
