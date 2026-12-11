'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, ApiClientError } from '@/lib/api';
import { VIEWING_MODES } from '@/lib/live-studio-viewing';

export function LiveStudioViewingManage({ reference, token }) {
  const timezone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
    } catch {
      return 'Asia/Kolkata';
    }
  }, []);
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [days, setDays] = useState([]);
  const [slot, setSlot] = useState(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.getViewingBooking(reference, { token });
        if (!cancelled) {
          setBooking(data);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof ApiClientError ? err.message : 'This viewing could not be found.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reference, token]);

  useEffect(() => {
    if (!booking?.canReschedule) {
      return undefined;
    }
    let cancelled = false;
    api.getViewingAvailability({ mode: booking.mode, timezone, days: 14 })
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
    try {
      const data = await api.cancelViewingBooking(reference, { token });
      setBooking(data);
      setMessage('This viewing has been cancelled.');
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : 'Cancellation failed.');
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
    try {
      const data = await api.rescheduleViewingBooking(reference, { token, startsAt: slot });
      setBooking(data);
      setMessage('The new time is held. If this was a confirmed session, the salon must confirm it again.');
    } catch (err) {
      setMessage(err instanceof ApiClientError ? err.message : 'Rescheduling failed.');
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return <p className="viewing-error" role="alert">{error}</p>;
  }
  if (!booking) {
    return <p role="status">Loading your viewing…</p>;
  }

  const modeLabel = VIEWING_MODES.find((item) => item.id === booking.mode)?.label || booking.mode;
  const pending = booking.awaitingConfirmation || booking.status === 'pending_approval';
  const confirmed = booking.status === 'confirmed';

  return (
    <article className="viewing-manage" data-testid="live-studio-viewing-manage">
      <p className="home-kick">Reference {booking.reference}</p>
      <h1 className="font-display">
        {pending ? 'Your viewing request is awaiting confirmation.' : null}
        {confirmed ? 'Your viewing is confirmed.' : null}
        {booking.status === 'rejected' ? 'This viewing was not confirmed.' : null}
        {booking.status === 'cancelled' ? 'This viewing was cancelled.' : null}
        {booking.status === 'completed' ? 'This viewing is complete.' : null}
        {booking.status === 'calendar_failed' ? 'Your viewing request is awaiting confirmation.' : null}
      </h1>
      <p>
        {modeLabel}. {new Date(booking.startsAt).toLocaleString(undefined, { timeZone: booking.customerTimezone })}
        {' '}
        ({booking.customerTimezone}).
      </p>
      {booking.artworks?.length ? (
        <p>Works: {booking.artworks.map((item) => item.title).join(', ')}</p>
      ) : (
        <p>Any work, or several.</p>
      )}
      {pending ? (
        <p role="status">
          The slot is held while the team reviews the request. No Meet link is issued until confirmation.
        </p>
      ) : null}
      {confirmed && booking.meetUrl ? (
        <p>
          <a className="btn-primary" href={booking.meetUrl} rel="noopener noreferrer">Join Google Meet</a>
        </p>
      ) : null}
      {confirmed && booking.location ? (
        <p>Location: {booking.location}</p>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
      {booking.canCancel ? (
        <button className="btn-secondary" type="button" disabled={busy} onClick={cancel}>
          Cancel this viewing
        </button>
      ) : null}
      {booking.canReschedule ? (
        <form className="viewing-form" onSubmit={reschedule}>
          <label htmlFor="vw-reschedule">
            New time
            <select
              id="vw-reschedule"
              className="field-input"
              value={slot || ''}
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
