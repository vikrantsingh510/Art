import Link from 'next/link';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui';
import {
  canShowCustomerLocation,
  canShowCustomerMeetJoin,
  CUSTOMER_VIEWING_ROUTE,
  LIVE_STUDIO_VIEWING_BOOK_ROUTE,
  partitionCustomerViewings,
  viewingStatusLabel,
} from '@/lib/account-viewings';
import { api } from '@/lib/api';
import { requireUser } from '@/lib/session';
import { formatAdminViewingTime, VIEWING_BUSINESS_TIMEZONE } from '@/lib/viewing-time';

export const metadata = { title: 'Studio viewings' };

function ViewingListItem({ booking }) {
  const timezone = booking.customerTimezone || VIEWING_BUSINESS_TIMEZONE;
  const showMeet = canShowCustomerMeetJoin(booking);
  const showLocation = canShowCustomerLocation(booking);
  const awaiting = booking.awaitingConfirmation || booking.status === 'calendar_failed';

  return (
    <li className="border border-fillet p-5 space-y-3">
      <Link href={`${CUSTOMER_VIEWING_ROUTE}/${encodeURIComponent(booking.reference)}`} className="salon-title-link font-display text-2xl">
        {booking.reference}
      </Link>
      <p className="text-sm text-on-surface-variant">
        {viewingStatusLabel(booking.status)}
        {' · '}
        {booking.modeLabel || booking.mode}
      </p>
      <p>
        {formatAdminViewingTime(booking.startsAt, timezone)}
        {timezone !== VIEWING_BUSINESS_TIMEZONE ? (
          <span className="text-sm text-on-surface-variant">
            {` · ${formatAdminViewingTime(booking.startsAt, VIEWING_BUSINESS_TIMEZONE)} IST`}
          </span>
        ) : (
          <span className="text-sm text-on-surface-variant"> IST</span>
        )}
      </p>
      {booking.artworks?.length ? (
        <p className="text-sm">Works: {booking.artworks.map((item) => item.title).join(', ')}</p>
      ) : (
        <p className="text-sm text-on-surface-variant">Any work, or several.</p>
      )}
      {awaiting ? (
        <p className="text-sm" role="status">
          The slot is held while the salon reviews the request. No Meet link is issued until confirmation.
        </p>
      ) : null}
      {booking.status === 'calendar_failed' ? (
        <p className="text-sm" role="status">
          This request is still awaiting salon confirmation. It is not a confirmed meeting.
        </p>
      ) : null}
      {showMeet ? (
        <p>
          <a className="btn-primary" href={booking.meetUrl} rel="noopener noreferrer">Join Google Meet</a>
        </p>
      ) : null}
      {showLocation ? (
        <p>Location: {booking.location}</p>
      ) : null}
    </li>
  );
}

export default async function AccountViewingsPage() {
  const { token } = await requireUser();
  let data;
  try {
    data = await api.listMyViewings({ token });
  } catch (error) {
    return <ErrorState error={error} retryHref="/account/viewings" />;
  }
  const { upcoming, past } = partitionCustomerViewings(data?.items || []);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="font-display text-4xl">Studio viewings</h1>
        <p className="text-on-surface-variant mt-3">
          Private appointments to see a work live, with confirmation held by the salon.
        </p>
      </div>
      {upcoming.length === 0 && past.length === 0 ? (
        <EmptyState
          title="No studio viewings yet"
          description="Request a private 30-minute viewing. The salon will confirm the time before a meeting link is issued."
          action={<Button href={LIVE_STUDIO_VIEWING_BOOK_ROUTE} variant="secondary">Book a Private Viewing</Button>}
        />
      ) : (
        <>
          <section className="space-y-4" aria-labelledby="upcoming-viewings-heading">
            <h2 id="upcoming-viewings-heading" className="font-display text-2xl">Upcoming viewings</h2>
            {upcoming.length === 0 ? (
              <p className="text-sm text-on-surface-variant">No upcoming appointments.</p>
            ) : (
              <ul className="space-y-4">
                {upcoming.map((booking) => (
                  <ViewingListItem key={booking.reference} booking={booking} />
                ))}
              </ul>
            )}
          </section>
          <section className="space-y-4" aria-labelledby="past-viewings-heading">
            <h2 id="past-viewings-heading" className="font-display text-2xl">Past viewings</h2>
            {past.length === 0 ? (
              <p className="text-sm text-on-surface-variant">No past viewings.</p>
            ) : (
              <ul className="space-y-4">
                {past.map((booking) => (
                  <li key={booking.reference} className="border border-fillet p-5 space-y-2">
                    <Link href={`${CUSTOMER_VIEWING_ROUTE}/${encodeURIComponent(booking.reference)}`} className="salon-title-link font-display text-2xl">
                      {booking.reference}
                    </Link>
                    <p className="text-sm text-on-surface-variant">
                      {viewingStatusLabel(booking.status)}
                      {' · '}
                      {booking.modeLabel || booking.mode}
                      {' · '}
                      {formatAdminViewingTime(booking.startsAt, booking.customerTimezone || VIEWING_BUSINESS_TIMEZONE)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
