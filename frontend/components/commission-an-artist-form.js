'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ApiClientError } from '@/lib/api';
import { createBrowserArtApi } from '@/lib/browser-api';
import {
  COMMISSION_COLOURS,
  COMMISSION_COPY,
  COMMISSION_ROOMS,
  COMMISSION_SIZES,
  COMMISSION_STEPS,
  artistsForArtform,
  validateCommissionForm,
} from '@/lib/commission-an-artist';
import { artworkStorefrontImageUrl, primaryArtworkImage, publicStorageUrl } from '@/lib/media';

const EMPTY_LIST = [];

function ChipButton({ selected, onClick, children, swatch }) {
  return (
    <button
      type="button"
      className={`commission-chip ${selected ? 'is-on' : ''}`}
      aria-pressed={selected}
      onClick={onClick}
    >
      {swatch ? <i style={{ background: swatch }} aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

export function CommissionAnArtistForm({
  options,
  initialCustomer = null,
}) {
  const artforms = Array.isArray(options?.artforms) ? options.artforms : EMPTY_LIST;
  const allArtists = Array.isArray(options?.artists) ? options.artists : EMPTY_LIST;
  const sizes = Array.isArray(options?.sizes) && options.sizes.length ? options.sizes : COMMISSION_SIZES;
  const rooms = Array.isArray(options?.rooms) && options.rooms.length ? options.rooms : COMMISSION_ROOMS;
  const firstArtform = artforms[0]?.id || '';

  const [artformId, setArtformId] = useState(firstArtform);
  const artists = useMemo(() => artistsForArtform(allArtists, artformId), [allArtists, artformId]);
  const [artistId, setArtistId] = useState(artists[0]?.id || '');
  const artist = allArtists.find((item) => item.id === artistId) || artists[0] || null;
  const artform = artforms.find((item) => item.id === artformId) || null;

  const [description, setDescription] = useState('');
  const [colours, setColours] = useState([]);
  const [size, setSize] = useState(sizes[1]?.id || sizes[0]?.id || 'medium');
  const [displayLocation, setDisplayLocation] = useState(rooms[0]?.id || 'living');
  const [occasion, setOccasion] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [customerName, setCustomerName] = useState(initialCustomer?.fullName || '');
  const [customerEmail, setCustomerEmail] = useState(initialCustomer?.email || '');
  const [customerPhone, setCustomerPhone] = useState(initialCustomer?.phone || '');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [result, setResult] = useState(null);

  function selectArtform(nextId) {
    setArtformId(nextId);
    const nextArtists = artistsForArtform(allArtists, nextId);
    setArtistId((current) => (
      nextArtists.some((item) => item.id === current) ? current : (nextArtists[0]?.id || '')
    ));
  }

  function toggleColour(id) {
    setColours((current) => (
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    ));
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (submitting) {
      return;
    }
    const values = {
      artformId,
      artistId,
      description,
      size,
      displayLocation,
      customerName,
      customerEmail,
      customerPhone,
    };
    const nextErrors = validateCommissionForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError('Please complete the required fields.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const client = await createBrowserArtApi();
      const data = await client.createCommissionRequest({
        artistId,
        artformId,
        description: description.trim(),
        colours,
        size,
        displayLocation,
        occasion: occasion.trim() || null,
        additionalNotes: additionalNotes.trim() || null,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
      });
      setResult(data);
    } catch (error) {
      const details = error instanceof ApiClientError ? error.details : null;
      const existing = Array.isArray(details)
        ? details.find((item) => item.path === 'reference')?.message
        : details?.reference;
      setFormError(
        existing
          ? `This brief was already received. Reference ${existing}.`
          : (error instanceof ApiClientError ? error.message : 'The brief could not be sent. Try again.'),
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (result?.reference) {
    return (
      <section className="commission-confirm notice" data-testid="commission-confirmation">
        <p className="label-sm text-patina">Request received</p>
        <h2 className="font-display text-3xl mt-2">Reference {result.reference}</h2>
        <p className="mt-3 text-sm leading-6">{COMMISSION_COPY.confirmation}</p>
        {result.artist?.name ? (
          <p className="mt-2 text-sm">Artist: {result.artist.name}</p>
        ) : null}
        {result.artform?.name ? (
          <p className="text-sm">Tradition: {result.artform.name}</p>
        ) : null}
        {result.brief ? (
          <blockquote className="commission-brief mt-4">{result.brief}</blockquote>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="btn-primary" href={result.artist?.slug ? `/artists/${result.artist.slug}` : '/artists'}>
            View the artist
          </Link>
          <Link className="btn-secondary" href="/">Return home</Link>
        </div>
      </section>
    );
  }

  const works = Array.isArray(artist?.works) ? artist.works : [];

  return (
    <form className="commission-layout" onSubmit={onSubmit} data-testid="commission-form" noValidate>
      <div className="commission-main">
        <p className="label-sm">1 · Choose a tradition</p>
        {artforms.length === 0 ? (
          <p className="notice mt-3" data-testid="commission-empty-artforms">No active traditions are listed.</p>
        ) : (
          <div className="commission-traditions" role="list">
            {artforms.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`commission-tradition ${item.id === artformId ? 'is-on' : ''}`}
                aria-pressed={item.id === artformId}
                onClick={() => selectArtform(item.id)}
              >
                <span>{item.name}</span>
              </button>
            ))}
          </div>
        )}
        {errors.artformId ? <p className="commission-error">{errors.artformId}</p> : null}

        <p className="label-sm mt-8">2 · Your artist</p>
        {artists.length === 0 ? (
          <p className="notice mt-3" data-testid="commission-empty-artists">
            No published artists currently offer this tradition.
          </p>
        ) : (
          <div className="commission-artists">
            {artists.map((item) => {
              const portrait = publicStorageUrl(item.profileImagePath);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`commission-artist ${item.id === artist?.id ? 'is-on' : ''}`}
                  aria-pressed={item.id === artist?.id}
                  onClick={() => setArtistId(item.id)}
                >
                  <span className="commission-artist-pic">
                    {portrait ? (
                      <Image src={portrait} alt={item.profileImageAlt || item.name} fill unoptimized className="object-cover" />
                    ) : null}
                  </span>
                  <span>
                    <b>{item.name}</b>
                    <span className="sm mute block">
                      {[item.artisticStyle, item.location].filter(Boolean).join(' · ') || 'Published artist'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
        {errors.artistId ? <p className="commission-error">{errors.artistId}</p> : null}

        {artist ? (
          <>
            <p className="label-sm mt-8">
              Past works by {artist.name.split(' ')[0]}: your commission will be painted by the same hand
            </p>
            {works.length === 0 ? (
              <p className="notice mt-3" data-testid="commission-empty-works">
                This artist has no published works in the catalogue yet.
              </p>
            ) : (
              <div className="commission-works">
                {works.map((work) => {
                  const image = primaryArtworkImage(work);
                  const url = artworkStorefrontImageUrl(work, image);
                  return (
                    <Link key={work.id} href={`/artwork/${work.id}`} className="commission-work">
                      <span className="commission-work-art">
                        {url ? (
                          <Image src={url} alt={image?.altText || work.title} fill unoptimized className="object-contain" />
                        ) : null}
                      </span>
                      <span className="sm">{work.title}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        ) : null}

        <p className="label-sm mt-8">3 · How your commission is made</p>
        <ol className="commission-steps">
          {COMMISSION_STEPS.map(([title, copy]) => (
            <li key={title}>
              <b>{title}</b>
              <span className="sm mute">{copy}</span>
            </li>
          ))}
        </ol>
      </div>

      <aside className="commission-side">
        <label className="sm commission-field">
          Describe your idea
          <textarea
            className="field-input"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={4000}
            rows={5}
            placeholder="For example: a calm lotus pond in deep indigo and gold for a double-height foyer"
          />
        </label>
        {errors.description ? <p className="commission-error">{errors.description}</p> : null}

        <p className="label-sm">Colours you love</p>
        <div className="commission-chips">
          {COMMISSION_COLOURS.map((colour) => (
            <ChipButton
              key={colour.id}
              selected={colours.includes(colour.id)}
              swatch={colour.swatch}
              onClick={() => toggleColour(colour.id)}
            >
              {colour.label}
            </ChipButton>
          ))}
        </div>

        <p className="label-sm">Size</p>
        <div className="commission-seg">
          {sizes.map((item) => (
            <ChipButton key={item.id} selected={size === item.id} onClick={() => setSize(item.id)}>
              {item.label}
            </ChipButton>
          ))}
        </div>
        {errors.size ? <p className="commission-error">{errors.size}</p> : null}

        <label className="sm commission-field">
          Where it will hang
          <select
            className="field-input"
            value={displayLocation}
            onChange={(event) => setDisplayLocation(event.target.value)}
          >
            {rooms.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </label>

        <label className="sm commission-field">
          Occasion (optional)
          <input
            className="field-input"
            value={occasion}
            onChange={(event) => setOccasion(event.target.value)}
            maxLength={200}
            placeholder="Anniversary, new home, a family story"
          />
        </label>

        <div className="commission-sum">
          <div><span>Artist</span><b>{artist?.name || '—'}</b></div>
          <div><span>Tradition</span><span>{artform?.name || '—'}</span></div>
          <div><span>Size</span><span>{sizes.find((item) => item.id === size)?.label || '—'}</span></div>
        </div>
        <p className="note commission-note">
          Price and timing are confirmed by the salon with the artist before any payment. This form does not generate a quote.
        </p>

        <p className="label-sm">Your details</p>
        <label className="sm commission-field">
          Name
          <input className="field-input" value={customerName} onChange={(event) => setCustomerName(event.target.value)} required />
        </label>
        {errors.customerName ? <p className="commission-error">{errors.customerName}</p> : null}
        <label className="sm commission-field">
          Email
          <input className="field-input" type="email" value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)} required />
        </label>
        {errors.customerEmail ? <p className="commission-error">{errors.customerEmail}</p> : null}
        <label className="sm commission-field">
          Phone or WhatsApp
          <input className="field-input" value={customerPhone} onChange={(event) => setCustomerPhone(event.target.value)} required />
        </label>
        {errors.customerPhone ? <p className="commission-error">{errors.customerPhone}</p> : null}
        <label className="sm commission-field">
          Anything else the artist should know
          <textarea
            className="field-input"
            value={additionalNotes}
            onChange={(event) => setAdditionalNotes(event.target.value)}
            rows={3}
            maxLength={2000}
          />
        </label>

        {formError ? <p className="commission-error" role="alert">{formError}</p> : null}
        <button className="btn-primary commission-submit" type="submit" disabled={submitting || !artist}>
          {submitting ? 'Sending your brief…' : 'Send my brief'}
        </button>
      </aside>
    </form>
  );
}
