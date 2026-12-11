import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminViewingActions } from '@/components/admin-viewing-actions';
import { ErrorState } from '@/components/states';
import { Notice } from '@/components/ui';
import { ApiClientError, api } from '@/lib/api';
import { requireAdmin } from '@/lib/session';
import { formatAdminViewingTime, parseViewingTimeZone } from '@/lib/viewing-time';

export const metadata = { title: 'Viewing booking' };

export default async function AdminViewingDetailPage({ params }) {
  const { id } = await params;
  const { token } = await requireAdmin();
  let booking;
  try {
    booking = await api.adminViewingBooking(id, { token });
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) {
      notFound();
    }
    return <ErrorState error={error} retryHref={`/admin/viewings/${id}`} />;
  }

  const calendarWarning = booking.status === 'calendar_failed' || Boolean(booking.calendarError);

  return (
    <div className="admin-viewing-detail space-y-8">
      <p className="label-sm text-patina">
        <Link href="/admin/viewings">Viewings</Link>
      </p>
      <h1 className="font-display text-4xl">{booking.reference}</h1>
      {booking.status === 'pending_approval' ? (
        <Notice>Pending for {booking.pendingAge}. This slot stays reserved until you act.</Notice>
      ) : null}
      {calendarWarning ? (
        <Notice tone="error">
          Calendar integration failed{booking.calendarError ? `: ${booking.calendarError}` : ''}.
          {booking.status === 'confirmed'
            ? ' The booking stays confirmed. The slot is held. Retry when Calendar is connected.'
            : ' The slot is still held.'}
        </Notice>
      ) : null}
      <AdminViewingActions booking={booking} token={token} />
      <dl className="grid md:grid-cols-2 gap-4 text-sm">
        <div><dt className="text-patina">Status</dt><dd>{booking.status}</dd></div>
        <div><dt className="text-patina">Mode</dt><dd>{booking.modeLabel}</dd></div>
        <div><dt className="text-patina">Starts</dt><dd>{formatAdminViewingTime(booking.startsAt, booking.businessTimezone)} ({parseViewingTimeZone(booking.businessTimezone)})</dd></div>
        <div><dt className="text-patina">Collector timezone</dt><dd>{booking.customerTimezone}</dd></div>
        <div><dt className="text-patina">Name</dt><dd>{booking.customerName}</dd></div>
        <div><dt className="text-patina">Email</dt><dd>{booking.customerEmail}</dd></div>
        <div><dt className="text-patina">Phone</dt><dd>{booking.customerPhone}</dd></div>
        <div><dt className="text-patina">Calendar</dt><dd>{booking.calendarEventId || 'None'}</dd></div>
        <div><dt className="text-patina">Meet</dt><dd>{booking.meetUrl || 'None'}</dd></div>
      </dl>
      <p><span className="text-patina">Collector notes:</span> {booking.customerNotes || '—'}</p>
      <p><span className="text-patina">Works:</span> {booking.artworks?.length ? booking.artworks.map((item) => item.title).join(', ') : 'Any work'}</p>
      <section>
        <h2 className="font-display text-2xl mb-3">History</h2>
        <ol className="space-y-2 text-sm">
          {(booking.events || []).map((event) => (
            <li key={event.id}>
              {new Date(event.createdAt).toLocaleString()} — {event.eventType} ({event.actorType})
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
