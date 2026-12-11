'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, ApiClientError } from '@/lib/api';
import { createBrowserArtApi } from '@/lib/browser-api';
import { LIVE_STUDIO_VIEWING_COPY, VIEWING_MODES } from '@/lib/live-studio-viewing';

function customerTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

function formatZoned(iso, timeZone, options = {}) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    weekday: options.weekday || 'short',
    day: 'numeric',
    month: 'short',
    hour: options.dateOnly ? undefined : 'numeric',
    minute: options.dateOnly ? undefined : '2-digit',
  }).format(new Date(iso));
}

export function LiveStudioViewingBooking({
  initialArtwork = null,
  artworks = [],
  initialCustomer = null,
}) {
  const timezone = useMemo(() => customerTimezone(), []);
  const signedInEmail = String(initialCustomer?.email || '').trim();
  const [artworkId, setArtworkId] = useState(initialArtwork?.id || '');
  const [mode, setMode] = useState('curator_video');
  const [days, setDays] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [availabilityMeta, setAvailabilityMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [name, setName] = useState(initialCustomer?.fullName || '');
  const [email, setEmail] = useState(signedInEmail);
  const [phone, setPhone] = useState(initialCustomer?.phone || '');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.getViewingAvailability({
          mode,
          timezone,
          days: 14,
        });
        if (cancelled) {
          return;
        }
        const nextDays = Array.isArray(data.days) ? data.days : [];
        setDays(nextDays);
        setAvailabilityMeta(data);
        setSelectedDate(nextDays[0]?.date || '');
        setError('');
      } catch (err) {
        if (cancelled) {
          return;
        }
        setDays([]);
        setSelectedDate('');
        setError(err instanceof ApiClientError ? err.message : 'Availability could not be loaded.');
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, timezone]);

  const selectedArtwork = artworks.find((item) => item.id === artworkId) || (artworkId === initialArtwork?.id ? initialArtwork : null);
  const daySlots = days.find((day) => day.date === selectedDate)?.slots || [];
  const inPerson = mode === 'in_person';

  async function onSubmit(event) {
    event.preventDefault();
    setFormError('');
    if (!selectedSlot) {
      setFormError('Choose a day and a 30-minute time.');
      return;
    }
    setSubmitting(true);
    try {
      const client = await createBrowserArtApi();
      const data = await client.createViewingBooking({
        mode,
        startsAt: selectedSlot.startsAt,
        artworkIds: artworkId ? [artworkId] : [],
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        customerTimezone: timezone,
        notes: notes || undefined,
      });
      setResult(data);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'The viewing could not be requested.');
    } finally {
      setSubmitting(false);
    }
  }

  if (result) {
    return (
      <div className="viewing-result" data-testid="live-studio-viewing-pending" role="status">
        <h2 className="font-display">Your viewing request is awaiting confirmation.</h2>
        <p>
          Reference <strong>{result.reference}</strong>. The selected slot is held while the salon reviews the request.
          No video link is issued until confirmation.
        </p>
        {result.manageUrl ? (
          <p>
            <a className="btn-primary" href={result.manageUrl}>Manage this request</a>
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="viewing-booking" data-testid="live-studio-viewing-booking">
      <div className="viewing-booking-main">
        <label className="viewing-field" htmlFor="vwart">
          <span>Artwork</span>
          <select
            id="vwart"
            className="field-input"
            value={artworkId}
            onChange={(event) => setArtworkId(event.target.value)}
          >
            <option value="">Any work, or several</option>
            {artworks.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
                {item.artistName ? ` — ${item.artistName}` : ''}
              </option>
            ))}
          </select>
        </label>
        {selectedArtwork ? (
          <p className="viewing-selected-work">
            Selected: <strong>{selectedArtwork.title}</strong>
            {' '}
            <button type="button" className="viewing-clear" onClick={() => setArtworkId('')}>
              Remove
            </button>
          </p>
        ) : (
          <p className="sm mute">You can request a viewing without naming a specific work.</p>
        )}

        <p className="viewing-label" id="viewing-mode-label">How would you like to see it?</p>
        <div className="viewing-seg" role="group" aria-labelledby="viewing-mode-label">
          {VIEWING_MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={mode === item.id ? 'on' : ''}
              aria-pressed={mode === item.id}
              onClick={() => {
                setMode(item.id);
                setLoading(true);
                setSelectedSlot(null);
                setError('');
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <p className="viewing-label" id="viewing-day-label">Choose a day</p>
        {loading ? <p role="status">Loading available days…</p> : null}
        {error ? <p className="viewing-error" role="alert">{error}</p> : null}
        {!loading && !error && days.length === 0 ? (
          <p role="status">No bookable times are published for this mode yet.</p>
        ) : null}
        <div className="viewing-seg" role="group" aria-labelledby="viewing-day-label">
          {days.map((day) => (
            <button
              key={day.date}
              type="button"
              className={selectedDate === day.date ? 'on' : ''}
              aria-pressed={selectedDate === day.date}
              onClick={() => {
                setSelectedDate(day.date);
                setSelectedSlot(null);
              }}
            >
              {formatZoned(day.slots[0]?.startsAt || `${day.date}T00:00:00.000Z`, 'Asia/Kolkata', { dateOnly: true })}
            </button>
          ))}
        </div>

        <p className="viewing-label" id="viewing-slot-label">
          Choose a time
          {' '}
          {inPerson ? '(IST)' : (
            <span className="mute">· India time and yours ({timezone})</span>
          )}
        </p>
        <div className="viewing-slots" role="group" aria-labelledby="viewing-slot-label">
          {daySlots.map((slot) => (
            <button
              key={slot.startsAt}
              type="button"
              className={selectedSlot?.startsAt === slot.startsAt ? 'on' : ''}
              aria-pressed={selectedSlot?.startsAt === slot.startsAt}
              onClick={() => setSelectedSlot(slot)}
            >
              <b>{formatZoned(slot.startsAt, 'Asia/Kolkata')}</b>
              {inPerson ? null : <span className="mute">{formatZoned(slot.startsAt, timezone)} your time</span>}
            </button>
          ))}
        </div>
        {availabilityMeta ? (
          <p className="sm mute">
            Sessions are {availabilityMeta.sessionMinutes} minutes. Times shown use {timezone}.
            Business hours use {availabilityMeta.businessTimezone}. Bookings need {availabilityMeta.minAdvanceHours} hours’ notice.
          </p>
        ) : null}
      </div>

      <aside className="viewing-booking-side">
        <div className="svc">
          <h3>On the call you will see</h3>
          <ul>
            <li>The work in natural daylight</li>
            <li>Raking light across the surface and gold</li>
            <li>Close-ups of brushwork, edges and signature</li>
            <li>The reverse, the certificate and the ledger record</li>
            <li>Answers from the curator or the artist</li>
          </ul>
        </div>
        {selectedSlot ? (
          <div className="ok">
            <b>{selectedSlot.labelIst}</b>
            <span className="sm">
              {VIEWING_MODES.find((item) => item.id === mode)?.label}
              {selectedArtwork ? ` · ${selectedArtwork.title}` : ''}
            </span>
          </div>
        ) : (
          <p className="sm mute">Choose a day and time to continue.</p>
        )}
        <form className="viewing-form" onSubmit={onSubmit} data-testid="live-studio-viewing-form">
          <label htmlFor="vw-name">
            Full name
            <input id="vw-name" className="field-input" required value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
          </label>
          <label htmlFor="vw-email">
            Email
            <input
              id="vw-email"
              className="field-input"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
            />
          </label>
          <label htmlFor="vw-phone">
            WhatsApp / contact number
            <input id="vw-phone" className="field-input" required value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" />
          </label>
          <label htmlFor="vw-notes">
            Anything you would like us to show you
            <textarea id="vw-notes" className="field-input" rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
          {formError ? <p className="viewing-error" role="alert">{formError}</p> : null}
          <button className="btn-primary" type="submit" disabled={submitting}>
            {submitting ? 'Sending request…' : selectedSlot ? LIVE_STUDIO_VIEWING_COPY.bookCta : 'Request a viewing'}
          </button>
        </form>
      </aside>
    </div>
  );
}
