'use client';

import { useMemo, useState } from 'react';
import { createBrowserArtApi } from '@/lib/browser-api';
import { ApiClientError } from '@/lib/api-client';
import { pendingButtonProps } from '@/lib/pending-action';
import { SITE_SOCIAL_LABELS } from '@/lib/site-settings';
import { showToast } from '@/lib/toast';
import { ActionStatus, ButtonLoader } from './loading';
import { Field } from './ui';

const SOCIAL_KEYS = Object.keys(SITE_SOCIAL_LABELS);

function fieldsFromSettings(settings) {
  const social = settings?.social && typeof settings.social === 'object' ? settings.social : {};
  return {
    announcements: Array.isArray(settings?.announcements) ? settings.announcements.join('\n') : '',
    contactEmail: settings?.contactEmail || '',
    contactPhone: settings?.contactPhone || '',
    studioCity: settings?.studioCity || '',
    studioAddress: settings?.studioAddress || '',
    hours: settings?.hours || '',
    social: Object.fromEntries(SOCIAL_KEYS.map((key) => [key, social[key] || ''])),
    featuredArtworkId: settings?.featuredArtworkId || settings?.featuredArtwork?.id || '',
    rakingLightHomepageVisible: settings?.rakingLightHomepageVisible === true,
  };
}

export function SiteSettingsForm({ settings = null, artworks = [] }) {
  const [fields, setFields] = useState(() => fieldsFromSettings(settings));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const artworkOptions = useMemo(() => {
    const items = Array.isArray(artworks) ? artworks : artworks?.items || [];
    return items.filter((item) => item?.id && item?.title);
  }, [artworks]);

  function updateField(name, value) {
    setFields((current) => ({ ...current, [name]: value }));
  }

  function updateSocial(name, value) {
    setFields((current) => ({
      ...current,
      social: { ...current.social, [name]: value },
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setPending(true);
    setError('');
    setMessage('');

    try {
      const client = await createBrowserArtApi();
      const saved = await client.updateAdminSiteSettings({
        announcements: fields.announcements
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
        contactEmail: fields.contactEmail.trim() || null,
        contactPhone: fields.contactPhone.trim() || null,
        studioCity: fields.studioCity.trim() || null,
        studioAddress: fields.studioAddress.trim() || null,
        hours: fields.hours.trim() || null,
        social: Object.fromEntries(
          SOCIAL_KEYS.map((key) => [key, fields.social[key].trim() || null]),
        ),
        featuredArtworkId: fields.featuredArtworkId || null,
        rakingLightHomepageVisible: fields.rakingLightHomepageVisible === true,
      });
      setFields(fieldsFromSettings(saved));
      const nextMessage = 'Site settings saved.';
      setMessage(nextMessage);
      showToast({ type: 'success', message: nextMessage });
    } catch (saveError) {
      const nextError = saveError instanceof ApiClientError
        ? saveError.message
        : 'Site settings could not be saved.';
      setError(nextError);
      showToast({ type: 'error', message: nextError });
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-8 max-w-2xl" onSubmit={handleSubmit}>
      <Field
        label="Announcement lines"
        hint="One line per row. At most five lines. Empty keeps the rotating house messages."
      >
        <textarea
          className="field-input min-h-28"
          name="announcements"
          rows={5}
          maxLength={800}
          value={fields.announcements}
          onChange={(event) => updateField('announcements', event.target.value)}
        />
      </Field>

      <Field label="Contact email" hint="Public storefront email. Leave empty to omit.">
        <input
          className="field-input"
          name="contactEmail"
          type="email"
          autoComplete="email"
          value={fields.contactEmail}
          onChange={(event) => updateField('contactEmail', event.target.value)}
        />
      </Field>

      <Field label="Contact phone" hint="Public storefront phone. Leave empty to omit. Prototype placeholders are rejected.">
        <input
          className="field-input"
          name="contactPhone"
          type="tel"
          autoComplete="tel"
          value={fields.contactPhone}
          onChange={(event) => updateField('contactPhone', event.target.value)}
        />
      </Field>

      <Field label="Studio city">
        <input
          className="field-input"
          name="studioCity"
          value={fields.studioCity}
          onChange={(event) => updateField('studioCity', event.target.value)}
        />
      </Field>

      <Field label="Studio address">
        <input
          className="field-input"
          name="studioAddress"
          value={fields.studioAddress}
          onChange={(event) => updateField('studioAddress', event.target.value)}
        />
      </Field>

      <Field label="Business hours">
        <input
          className="field-input"
          name="hours"
          value={fields.hours}
          onChange={(event) => updateField('hours', event.target.value)}
        />
      </Field>

      {SOCIAL_KEYS.map((network) => (
        <Field
          key={network}
          label={SITE_SOCIAL_LABELS[network]}
          hint="Full https profile URL with a path. Empty omits the link. Generic homepages are rejected."
        >
          <input
            className="field-input"
            name={`social-${network}`}
            type="url"
            inputMode="url"
            value={fields.social[network]}
            onChange={(event) => updateSocial(network, event.target.value)}
          />
        </Field>
      ))}

      <Field
        label="Featured mega artwork"
        hint="Published production artwork shown in the Shop and Artists panels. Empty hides the panel."
      >
        <select
          className="field-input"
          name="featuredArtworkId"
          value={fields.featuredArtworkId}
          onChange={(event) => updateField('featuredArtworkId', event.target.value)}
        >
          <option value="">None</option>
          {artworkOptions.map((artwork) => (
            <option key={artwork.id} value={artwork.id}>
              {artwork.title}
            </option>
          ))}
        </select>
      </Field>

      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 h-3.5 w-3.5 accent-charcoal"
          name="rakingLightHomepageVisible"
          checked={fields.rakingLightHomepageVisible === true}
          onChange={(event) => updateField('rakingLightHomepageVisible', event.target.checked)}
        />
        <span>
          Show the Raking Light tile on the Buy with Confidence homepage.
          <span className="block text-on-surface-variant mt-1">
            The homepage already shows this tile when a published artwork has Raking Light enabled with left, centre and right photographs. This checkbox is kept for records and does not hide that tile. It never claims gold-leaf detection.
          </span>
        </span>
      </label>

      <div className="admin-sticky-actions">
        <ActionStatus pending={pending} pendingLabel="Saving site settings" message={message} error={error} />
        <button className="btn-primary" type="submit" {...pendingButtonProps(pending)}>
          {pending ? <ButtonLoader label="Saving" /> : 'Save site settings'}
        </button>
      </div>
    </form>
  );
}
