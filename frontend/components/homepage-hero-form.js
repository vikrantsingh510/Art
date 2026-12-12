'use client';

import { useEffect, useRef, useState } from 'react';
import { inspectArtworkImageFile } from '@/lib/artwork-image-inspect';
import { createBrowserArtApi, getBrowserAccessToken } from '@/lib/browser-api';
import { ApiClientError } from '@/lib/api-client';
import { getSupabasePublishableKey, getSupabaseUrl, isSupabaseConfigured } from '@/lib/env';
import {
  HOMEPAGE_HERO_ALT_MAX_LENGTH,
  HOMEPAGE_HERO_CTA_HREF_MAX_LENGTH,
  HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH,
  HOMEPAGE_HERO_CTA_OPTIONS,
  HOMEPAGE_HERO_DESCRIPTION_MAX_LENGTH,
  HOMEPAGE_HERO_FALLBACK_IMAGE,
  HOMEPAGE_HERO_HEADING_MAX_LENGTH,
  HOMEPAGE_HERO_KICKER_MAX_LENGTH,
  HOMEPAGE_HERO_MAX_SLIDES,
  HOMEPAGE_HERO_SEED,
  addHomepageHeroSlide,
  canDeleteHomepageHeroSlide,
  explainHomepageHeroUploadError,
  fieldsFromHeroSettings,
  homepageHeroAcceptAttribute,
  homepageHeroHeadingLines,
  homepageHeroSlideStoragePaths,
  isHomepageHeroCtaHref,
  moveHomepageHeroSlide,
  persistHomepageHeroSlides,
  removeHomepageHeroSlide,
  restoreHomepageHeroDefault,
  shouldConfirmHomepageHeroDelete,
  updateHomepageHeroSlide,
  validateHomepageHeroFile,
} from '@/lib/homepage-hero';
import { publicStorageUrl } from '@/lib/media';
import { pendingButtonProps } from '@/lib/pending-action';
import { useArtworkImageConstraints } from '@/lib/use-artwork-image-constraints';
import {
  ArtworkImageConstraintsStatus,
  isArtworkImagePickerBlocked,
} from './artwork-image-constraints-status';
import { ActionStatus, ButtonLoader } from './loading';
import { Field } from './ui';

function ctaSelectValue(href) {
  const value = String(href || '').trim();
  if (!value) {
    return '';
  }
  return HOMEPAGE_HERO_CTA_OPTIONS.some((option) => option.href === value) ? value : '__custom__';
}

function SlidePreview({ slide }) {
  const previewUrl = slide.objectUrl
    || publicStorageUrl(slide.storagePath)
    || HOMEPAGE_HERO_FALLBACK_IMAGE;
  const headingLines = homepageHeroHeadingLines(slide.heading || HOMEPAGE_HERO_SEED.heading);
  const primaryHref = isHomepageHeroCtaHref(slide.ctaHref) ? slide.ctaHref : HOMEPAGE_HERO_SEED.ctaHref;
  const secondaryHref = isHomepageHeroCtaHref(slide.ctaSecondaryHref) ? slide.ctaSecondaryHref : null;

  return (
    <div className="hero-frame hero-admin-preview relative overflow-hidden bg-plum">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={previewUrl}
        alt={slide.altText.trim() || 'Homepage hero preview'}
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="hero-veil" aria-hidden="true" />
      <div className="hero-copy-shell page-shell">
        <div className="hero-copy">
          <p className="hero-kick">{slide.kicker.trim() || HOMEPAGE_HERO_SEED.kicker}</p>
          <h3 className="font-display">
            {headingLines.map((line, index) => (
              <span key={line}>
                {index > 0 ? <br /> : null}
                {line}
              </span>
            ))}
          </h3>
          <p className="hero-lede">{slide.description.trim() || HOMEPAGE_HERO_SEED.description}</p>
          <div className="hero-actions">
            <span className="btn-primary">{slide.ctaLabel.trim() || HOMEPAGE_HERO_SEED.ctaLabel}</span>
            {slide.ctaSecondaryLabel.trim() && secondaryHref ? (
              <span className="btn-secondary">{slide.ctaSecondaryLabel.trim()}</span>
            ) : null}
          </div>
          <p className="sr-only">{primaryHref}</p>
        </div>
      </div>
    </div>
  );
}

export function HomepageHeroForm({ hero = null }) {
  const [fields, setFields] = useState(() => fieldsFromHeroSettings(hero));
  const [savedPaths, setSavedPaths] = useState(() => homepageHeroSlideStoragePaths(hero?.slides || [{ storagePath: hero?.storagePath }]));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [fileErrors, setFileErrors] = useState({});
  const {
    constraints,
    constraintsError,
    constraintsLoading,
    retryConstraints,
  } = useArtworkImageConstraints();
  const atSlideLimit = fields.slides.length >= HOMEPAGE_HERO_MAX_SLIDES;
  const pickerBlocked = isArtworkImagePickerBlocked({ constraints, constraintsLoading });
  const isDefaultHero = fields.slides.length === 0
    || fields.slides.every((slide) => !slide.storagePath && !slide.pendingFile);
  const slidesRef = useRef(fields.slides);
  slidesRef.current = fields.slides;

  useEffect(() => () => {
    slidesRef.current.forEach((slide) => {
      if (slide.objectUrl) {
        URL.revokeObjectURL(slide.objectUrl);
      }
    });
  }, []);

  function updateSlides(nextSlides) {
    setFields({ slides: nextSlides });
  }

  function updateSlide(index, patch) {
    updateSlides(updateHomepageHeroSlide(fields.slides, index, patch));
  }

  function handleAdd() {
    if (pending || atSlideLimit) {
      return;
    }
    updateSlides(addHomepageHeroSlide(fields.slides, `${Date.now()}-${fields.slides.length}`));
    setMessage('');
  }

  function handleMove(index, offset) {
    if (pending) {
      return;
    }
    updateSlides(moveHomepageHeroSlide(fields.slides, index, offset));
  }

  function handleDelete(index) {
    if (pending || !canDeleteHomepageHeroSlide(fields.slides)) {
      return;
    }
    const slide = fields.slides[index];
    if (shouldConfirmHomepageHeroDelete(slide)) {
      const confirmed = window.confirm('Delete this hero slide? This change is saved only after you click Save / Publish. The storefront keeps the remaining slides.');
      if (!confirmed) {
        return;
      }
    }
    if (slide?.objectUrl) {
      URL.revokeObjectURL(slide.objectUrl);
    }
    updateSlides(removeHomepageHeroSlide(fields.slides, index));
    setFileErrors((current) => {
      const next = { ...current };
      delete next[index];
      return next;
    });
  }

  async function onFileChange(index, event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    setFileErrors((current) => ({ ...current, [index]: '' }));
    setError('');
    setMessage('');
    try {
      const inspection = await inspectArtworkImageFile(file);
      const result = validateHomepageHeroFile(file, constraints, inspection);
      if (!result.ok) {
        setFileErrors((current) => ({
          ...current,
          [index]: result.message || 'This file cannot be used as a homepage hero image.',
        }));
        return;
      }
      const slide = fields.slides[index];
      if (slide?.objectUrl) {
        URL.revokeObjectURL(slide.objectUrl);
      }
      updateSlide(index, {
        pendingFile: file,
        objectUrl: URL.createObjectURL(file),
      });
    } catch (caught) {
      setFileErrors((current) => ({
        ...current,
        [index]: caught.message || 'The hero file could not be inspected.',
      }));
    }
  }

  function discardSelectedImage(index) {
    const slide = fields.slides[index];
    if (slide?.objectUrl) {
      URL.revokeObjectURL(slide.objectUrl);
    }
    updateSlide(index, { pendingFile: null, objectUrl: null });
    setFileErrors((current) => ({ ...current, [index]: '' }));
  }

  function restoreSlideFallback(index) {
    const slide = fields.slides[index];
    if (slide?.objectUrl) {
      URL.revokeObjectURL(slide.objectUrl);
    }
    updateSlide(index, {
      pendingFile: null,
      objectUrl: null,
      storagePath: null,
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (pending) {
      return;
    }
    setPending(true);
    setError('');
    setMessage('');
    try {
      const needsUpload = fields.slides.some((slide) => slide.pendingFile);
      if (!isSupabaseConfigured() && needsUpload) {
        throw new Error('Supabase is not configured for hero uploads.');
      }
      const client = await createBrowserArtApi();
      const session = needsUpload || savedPaths.length > 0
        ? {
          supabaseUrl: getSupabaseUrl(),
          publishableKey: getSupabasePublishableKey(),
          accessToken: await getBrowserAccessToken(),
        }
        : {};
      const saved = await persistHomepageHeroSlides({
        slides: fields.slides,
        previousPaths: savedPaths,
        updateSettings: (body) => client.updateAdminHomepageHeroSettings(body),
        storageSession: session,
      });
      fields.slides.forEach((slide) => {
        if (slide.objectUrl) {
          URL.revokeObjectURL(slide.objectUrl);
        }
      });
      const next = fieldsFromHeroSettings(saved);
      setFields(next);
      setSavedPaths(homepageHeroSlideStoragePaths(next.slides));
      setMessage(next.slides.some((slide) => slide.enabled)
        ? 'Homepage hero slides published.'
        : 'Homepage uses the default salon image until a slide is enabled.');
    } catch (saveError) {
      setError(
        saveError instanceof ApiClientError
          ? saveError.message
          : explainHomepageHeroUploadError(saveError),
      );
    } finally {
      setPending(false);
    }
  }

  async function handleRestore() {
    if (pending) {
      return;
    }
    const confirmed = window.confirm(
      'Restore the default salon hero on the homepage? Uploaded slide images will be removed after the default is published.',
    );
    if (!confirmed) {
      return;
    }
    setPending(true);
    setError('');
    setMessage('');
    try {
      const client = await createBrowserArtApi();
      const saved = await restoreHomepageHeroDefault({
        currentStoragePaths: savedPaths,
        altText: null,
        updateSettings: (body) => client.updateAdminHomepageHeroSettings(body),
        storageSession: isSupabaseConfigured()
          ? {
            supabaseUrl: getSupabaseUrl(),
            publishableKey: getSupabasePublishableKey(),
            accessToken: await getBrowserAccessToken(),
          }
          : {},
      });
      fields.slides.forEach((slide) => {
        if (slide.objectUrl) {
          URL.revokeObjectURL(slide.objectUrl);
        }
      });
      const next = fieldsFromHeroSettings(saved);
      setFields(next);
      setSavedPaths(homepageHeroSlideStoragePaths(next.slides));
      setMessage('Default salon hero restored.');
    } catch (restoreError) {
      setError(
        restoreError instanceof ApiClientError
          ? restoreError.message
          : restoreError.message || 'The default hero could not be restored.',
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-8 max-w-3xl" onSubmit={handleSubmit}>
      <ArtworkImageConstraintsStatus
        constraints={constraints}
        constraintsError={constraintsError}
        constraintsLoading={constraintsLoading}
        onRetry={retryConstraints}
      />

      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="label-md text-patina">Hero slides</p>
            <p className="text-sm text-on-surface-variant mt-1">
              {fields.slides.length}/{HOMEPAGE_HERO_MAX_SLIDES} slides. Display order is top to bottom. Save / Publish puts every enabled slide on the homepage.
            </p>
          </div>
          <button
            className="btn-secondary"
            type="button"
            onClick={handleAdd}
            {...pendingButtonProps(pending || atSlideLimit)}
          >
            Add slide
          </button>
        </div>

        {fields.slides.length === 0 ? (
          <p className="text-sm text-on-surface-variant border-t border-fillet pt-4">
            No hero slides yet. The storefront uses the default salon image. Add a slide, then enable it after the copy and image are ready.
          </p>
        ) : (
          <ol className="space-y-10">
            {fields.slides.map((slide, index) => {
              const primarySelect = ctaSelectValue(slide.ctaHref);
              const secondarySelect = ctaSelectValue(slide.ctaSecondaryHref);
              const previewCaption = slide.pendingFile
                ? 'Unpublished preview. Save to publish this image on the homepage.'
                : slide.storagePath
                  ? (slide.enabled ? 'Published on the homepage when this slide is enabled.' : 'Saved image. Enable the slide to show it on the homepage.')
                  : 'Default salon image. This is the storefront fallback for this slide.';

              return (
                <li key={slide.localKey} className="border-t border-fillet pt-6 space-y-6">
                  <p className="label-sm text-patina">Slide {index + 1}</p>

                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-3.5 w-3.5 accent-charcoal"
                      checked={slide.enabled}
                      disabled={pending}
                      onChange={(event) => updateSlide(index, { enabled: event.target.checked })}
                    />
                    <span>
                      <span className="label-md text-patina block">Enabled</span>
                      <span className="block text-sm text-on-surface-variant mt-1">
                        Uncheck to keep a draft off the homepage. Save / Publish only shows enabled slides.
                      </span>
                    </span>
                  </label>

                  <Field
                    label="Hero image"
                    hint="WebP, JPEG or PNG. Stored as settings/homepage/hero-{id}.{ext} in artwork-images."
                    error={fileErrors[index]}
                  >
                    <input
                      className="field-input"
                      type="file"
                      accept={homepageHeroAcceptAttribute(constraints)}
                      disabled={pickerBlocked || pending}
                      onChange={(event) => onFileChange(index, event)}
                    />
                  </Field>

                  <div className="space-y-3">
                    <SlidePreview slide={slide} />
                    <p className="text-sm text-on-surface-variant">{previewCaption}</p>
                    {slide.pendingFile ? (
                      <button
                        className="text-link"
                        type="button"
                        disabled={pending}
                        onClick={() => discardSelectedImage(index)}
                      >
                        Discard selected image
                      </button>
                    ) : slide.storagePath ? (
                      <button
                        className="text-link"
                        type="button"
                        disabled={pending}
                        onClick={() => restoreSlideFallback(index)}
                      >
                        Use default salon image
                      </button>
                    ) : null}
                  </div>

                  <Field
                    label="Alt text"
                    hint={`Optional. Describes the banner for accessibility. At most ${HOMEPAGE_HERO_ALT_MAX_LENGTH} characters.`}
                  >
                    <input
                      className="field-input"
                      maxLength={HOMEPAGE_HERO_ALT_MAX_LENGTH}
                      placeholder="Maison d'Art salon interior"
                      value={slide.altText}
                      disabled={pending}
                      onChange={(event) => updateSlide(index, { altText: event.target.value })}
                    />
                    <span className="block text-xs text-patina">{slide.altText.length}/{HOMEPAGE_HERO_ALT_MAX_LENGTH}</span>
                  </Field>

                  <Field
                    label="Kicker"
                    hint={`Optional. At most ${HOMEPAGE_HERO_KICKER_MAX_LENGTH} characters.`}
                  >
                    <input
                      className="field-input"
                      maxLength={HOMEPAGE_HERO_KICKER_MAX_LENGTH}
                      placeholder={HOMEPAGE_HERO_SEED.kicker}
                      value={slide.kicker}
                      disabled={pending}
                      onChange={(event) => updateSlide(index, { kicker: event.target.value })}
                    />
                    <span className="block text-xs text-patina">{slide.kicker.length}/{HOMEPAGE_HERO_KICKER_MAX_LENGTH}</span>
                  </Field>

                  <Field
                    label="Heading"
                    hint={`Required when the slide is enabled. At most ${HOMEPAGE_HERO_HEADING_MAX_LENGTH} characters. Do not use HTML.`}
                  >
                    <input
                      className="field-input"
                      maxLength={HOMEPAGE_HERO_HEADING_MAX_LENGTH}
                      placeholder={HOMEPAGE_HERO_SEED.heading}
                      value={slide.heading}
                      disabled={pending}
                      onChange={(event) => updateSlide(index, { heading: event.target.value })}
                    />
                    <span className="block text-xs text-patina">{slide.heading.length}/{HOMEPAGE_HERO_HEADING_MAX_LENGTH}</span>
                  </Field>

                  <Field
                    label="Description"
                    hint={`Optional. At most ${HOMEPAGE_HERO_DESCRIPTION_MAX_LENGTH} characters.`}
                  >
                    <textarea
                      className="field-input min-h-24"
                      maxLength={HOMEPAGE_HERO_DESCRIPTION_MAX_LENGTH}
                      placeholder={HOMEPAGE_HERO_SEED.description}
                      value={slide.description}
                      disabled={pending}
                      onChange={(event) => updateSlide(index, { description: event.target.value })}
                    />
                    <span className="block text-xs text-patina">{slide.description.length}/{HOMEPAGE_HERO_DESCRIPTION_MAX_LENGTH}</span>
                  </Field>

                  <Field
                    label="Primary CTA label"
                    hint={`Required when the slide is enabled. At most ${HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH} characters.`}
                  >
                    <input
                      className="field-input"
                      maxLength={HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH}
                      placeholder={HOMEPAGE_HERO_SEED.ctaLabel}
                      value={slide.ctaLabel}
                      disabled={pending}
                      onChange={(event) => updateSlide(index, { ctaLabel: event.target.value })}
                    />
                    <span className="block text-xs text-patina">{slide.ctaLabel.length}/{HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH}</span>
                  </Field>

                  <Field
                    label="Primary CTA destination"
                    hint="Live storefront routes only. Artwork, artist, journal and collection paths can be entered as a custom route."
                  >
                    <select
                      className="field-input"
                      value={primarySelect}
                      disabled={pending}
                      onChange={(event) => {
                        const value = event.target.value;
                        updateSlide(index, { ctaHref: value === '__custom__' ? '' : value });
                      }}
                    >
                      <option value="">Select a destination</option>
                      {HOMEPAGE_HERO_CTA_OPTIONS.map((option) => (
                        <option key={option.href} value={option.href}>{option.label} ({option.href})</option>
                      ))}
                      <option value="__custom__">Custom live route</option>
                    </select>
                    {primarySelect === '__custom__' ? (
                      <input
                        className="field-input mt-2"
                        maxLength={HOMEPAGE_HERO_CTA_HREF_MAX_LENGTH}
                        placeholder="/artwork/{id} or /artists/{slug}"
                        value={slide.ctaHref}
                        disabled={pending}
                        onChange={(event) => updateSlide(index, { ctaHref: event.target.value })}
                      />
                    ) : null}
                  </Field>

                  <Field
                    label="Secondary CTA label"
                    hint="Optional. Leave blank to hide the second button."
                  >
                    <input
                      className="field-input"
                      maxLength={HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH}
                      placeholder={HOMEPAGE_HERO_SEED.ctaSecondaryLabel}
                      value={slide.ctaSecondaryLabel}
                      disabled={pending}
                      onChange={(event) => updateSlide(index, { ctaSecondaryLabel: event.target.value })}
                    />
                  </Field>

                  <Field
                    label="Secondary CTA destination"
                    hint="Required only when a secondary label is set."
                  >
                    <select
                      className="field-input"
                      value={secondarySelect}
                      disabled={pending}
                      onChange={(event) => {
                        const value = event.target.value;
                        updateSlide(index, { ctaSecondaryHref: value === '__custom__' ? '' : value });
                      }}
                    >
                      <option value="">None</option>
                      {HOMEPAGE_HERO_CTA_OPTIONS.map((option) => (
                        <option key={option.href} value={option.href}>{option.label} ({option.href})</option>
                      ))}
                      <option value="__custom__">Custom live route</option>
                    </select>
                    {secondarySelect === '__custom__' ? (
                      <input
                        className="field-input mt-2"
                        maxLength={HOMEPAGE_HERO_CTA_HREF_MAX_LENGTH}
                        placeholder="/journal/{slug}"
                        value={slide.ctaSecondaryHref}
                        disabled={pending}
                        onChange={(event) => updateSlide(index, { ctaSecondaryHref: event.target.value })}
                      />
                    ) : null}
                  </Field>

                  <div className="flex flex-wrap gap-3">
                    <button
                      className="btn-secondary"
                      type="button"
                      onClick={() => handleMove(index, -1)}
                      {...pendingButtonProps(pending || index === 0)}
                    >
                      Move up
                    </button>
                    <button
                      className="btn-secondary"
                      type="button"
                      onClick={() => handleMove(index, 1)}
                      {...pendingButtonProps(pending || index === fields.slides.length - 1)}
                    >
                      Move down
                    </button>
                    <button
                      className="btn-secondary"
                      type="button"
                      onClick={() => handleDelete(index)}
                      {...pendingButtonProps(pending || !canDeleteHomepageHeroSlide(fields.slides))}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <div className="admin-sticky-actions">
      <ActionStatus
        pending={pending}
        pendingLabel={fields.slides.some((slide) => slide.pendingFile) ? 'Publishing hero images' : 'Saving hero settings'}
        message={message}
        error={error}
      />

      <div className="flex flex-wrap gap-3">
        <button className="btn-primary" type="submit" {...pendingButtonProps(pending)}>
          {pending ? <ButtonLoader label="Saving" /> : 'Save / Publish'}
        </button>
        <button
          className="btn-secondary"
          type="button"
          onClick={handleRestore}
          {...pendingButtonProps(pending || isDefaultHero)}
        >
          Restore default
        </button>
      </div>
      </div>
    </form>
  );
}
