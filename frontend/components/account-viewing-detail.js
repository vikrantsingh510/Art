'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createBrowserArtApi } from '@/lib/browser-api';
import { ApiClientError } from '@/lib/api-client';
import {
  canShowCustomerLocation,
  canShowCustomerMeetJoin,
  CUSTOMER_VIEWING_ROUTE,
  viewingStatusLabel,
} from '@/lib/account-viewings';
import { VIEWING_MODES } from '@/lib/live-studio-viewing';
import { formatAdminViewingTime, VIEWING_BUSINESS_TIMEZONE } from '@/lib/viewing-time';

export function AccountViewingDetail({ reference, initialBooking }) {
  const timezone = useMemo(
    () => initialBooking?.customerTimezone || VIEWING_BUSINESS_TIMEZONE,
    [initialBooking?.customerTimezone],
  );
  const [booking, setBooking] = useState(initialBooking);
  const [days, setDays] = useState([]);
  const [slot, setSlot] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!booking?.canReschedule) {
      return undefined;
    }
    let cancelled = false;
    createBrowserArtApi()
      .then((client) => client.getViewingAvailability({ mode: booking.mode, timezone, days: 14 }))
      .then((data) => {
        if (!cancelled) {
          setDays(data.days || []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDays([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [booking?.canReschedule, booking?.mode, timezone]);

  async function cancel() {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const client = await createBrowserArtApi();
      const data = await client.cancelMyViewing(reference, {});
      setBooking(data);
      setMessage('This viewing has been cancelled.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Cancellation failed.');
    } finally {
      setBusy(false);
    }
  }

  async function reschedule(event) {
    event.preventDefault();
    if (!slot) {
      return;
    }
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const client = await createBrowserArtApi();
      const data = await client.rescheduleMyViewing(reference, { startsAt: slot });
      setBooking(data);
      setSlot('');
      setMessage('The new time is held. If this was a confirmed session, the salon must confirm it again.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Rescheduling failed.');
    } finally {
      setBusy(false);
    }
  }

  if (!booking) {
    return <p role="status">Loading your viewing…</p>;
  }

  const modeLabel = booking.modeLabel
    || VIEWING_MODES.find((item) => item.id === booking.mode)?.label
    || booking.mode;
  const awaiting = booking.awaitingConfirmation || booking.status === 'calendar_failed';
  const showMeet = canShowCustomerMeetJoin(booking);
  const showLocation = canShowCustomerLocation(booking);

  return (
    <article className="space-y-6" data-testid="account-viewing-detail">
      <p className="label-md text-patina">
        <Link href={CUSTOMER_VIEWING_ROUTE}>Studio viewings</Link>
      </p>
      <p className="home-kick">Reference {booking.reference}</p>
      <h1 className="font-display text-4xl">{viewingStatusLabel(booking.status)}</h1>
      <p>
        {modeLabel}. {formatAdminViewingTime(booking.startsAt, timezone)}
        {timezone !== VIEWING_BUSINESS_TIMEZONE
          ? ` · ${formatAdminViewingTime(booking.startsAt, VIEWING_BUSINESS_TIMEZONE)} IST`
          : ' IST'}
      </p>
      {booking.artworks?.length ? (
        <p>Works: {booking.artworks.map((item) => item.title).join(', ')}</p>
      ) : (
        <p>Any work, or several.</p>
      )}
      {awaiting ? (
        <p role="status">
          The slot is held while the salon reviews the request. No Meet link is issued until confirmation.
        </p>
      ) : null}
      {booking.status === 'calendar_failed' ? (
        <p role="status">This request is still awaiting salon confirmation. It is not a confirmed meeting.</p>
      ) : null}
      {showMeet ? (
        <p>
          <a className="btn-primary" href={booking.meetUrl} rel="noopener noreferrer">Join Google Meet</a>
        </p>
      ) : null}
      {showLocation ? (
        <p>Location: {booking.location}</p>
      ) : null}
      {error ? <p className="text-sm text-error" role="alert">{error}</p> : null}
      {message ? <p role="status">{message}</p> : null}
      {booking.canCancel ? (
        <button className="btn-secondary" type="button" disabled={busy} onClick={cancel}>
          Cancel this viewing
        </button>
      ) : null}
      {booking.canReschedule ? (
        <form className="viewing-form space-y-4" onSubmit={reschedule}>
          <label htmlFor="account-vw-reschedule">
            New time
            <select
              id="account-vw-reschedule"
              className="field-input"
              value={slot}
              onChange={(event) => setSlot(event.target.value)}
            >
              <option value="">Choose a slot</option>
              {days.flatMap((day) => day.slots || []).map((item) => (
                <option key={item.startsAt} value={item.startsAt}>
                  {item.labelIst} / {item.labelLocal}
                </option>
              ))}
            </select>
          </label>
          <button className="btn-primary" type="submit" disabled={busy || !slot}>
            Request a new time
          </button>
        </form>
      ) : null}
    </article>
  );
}
