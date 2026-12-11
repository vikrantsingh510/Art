'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiClientError } from '@/lib/api';
import {
  businessDatetimeLocalToUtcIso,
  parseViewingTimeZone,
  utcIsoToBusinessDatetimeLocal,
} from '@/lib/viewing-time';

export function AdminViewingActions({ booking, token }) {
  const router = useRouter();
  const businessTimeZone = parseViewingTimeZone(booking.businessTimezone);
  const [reason, setReason] = useState('');
  const [startsAt, setStartsAt] = useState(
    () => utcIsoToBusinessDatetimeLocal(booking.startsAt, businessTimeZone),
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pendingLike = ['pending_approval', 'approved', 'calendar_failed'].includes(booking.status);
  const changeable = ['pending_approval', 'approved', 'confirmed', 'calendar_failed'].includes(booking.status);
  const retryCalendar = booking.status === 'calendar_failed'
    || (booking.status === 'confirmed' && Boolean(booking.calendarError));

  async function run(action) {
    setBusy(true);
    setError('');
    try {
      await action();
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'The action failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-viewing-actions space-y-4">
      {error ? <p className="text-sm text-error" role="alert">{error}</p> : null}
      {pendingLike || retryCalendar ? (
        <button
          className="btn-primary"
          type="button"
          disabled={busy}
          onClick={() => run(() => api.approveViewingBooking(booking.id, { token }))}
        >
          {retryCalendar ? 'Retry calendar confirmation' : 'Approve and confirm'}
        </button>
      ) : null}
      {changeable ? (
        <label className="block space-y-2">
          <span className="label-md text-patina">Rejection or cancellation note</span>
          <textarea className="field-input" value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
      ) : null}
      {pendingLike ? (
        <button className="btn-secondary" type="button" disabled={busy} onClick={() => run(() => api.rejectViewingBooking(booking.id, { reason }, { token }))}>
          Reject and release slot
        </button>
      ) : null}
      {changeable ? (
        <button className="btn-secondary" type="button" disabled={busy} onClick={() => run(() => api.cancelAdminViewingBooking(booking.id, { reason }, { token }))}>
          Cancel
        </button>
      ) : null}
      {booking.status === 'confirmed' ? (
        <button className="btn-secondary" type="button" disabled={busy} onClick={() => run(() => api.completeViewingBooking(booking.id, { token }))}>
          Mark completed
        </button>
      ) : null}
      {changeable ? (
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            const iso = businessDatetimeLocalToUtcIso(startsAt, businessTimeZone);
            if (!iso) {
              setError('Choose a valid time in the salon timezone.');
              return;
            }
            run(() => api.rescheduleAdminViewingBooking(booking.id, { startsAt: iso }, { token }));
          }}
        >
          <label className="block space-y-2">
            <span className="label-md text-patina">Reschedule ({businessTimeZone} wall time)</span>
            <input className="field-input" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} />
          </label>
          <button className="btn-secondary" type="submit" disabled={busy}>Reschedule</button>
        </form>
      ) : null}
    </div>
  );
}
