export const CUSTOMER_VIEWING_ROUTE = '/account/viewings';
export const LIVE_STUDIO_VIEWING_BOOK_ROUTE = '/live-studio-viewing';

const UPCOMING_HOLD_STATUSES = new Set([
  'pending_approval',
  'approved',
  'calendar_failed',
]);

export function viewingStatusLabel(status) {
  switch (status) {
    case 'pending_approval':
    case 'approved':
      return 'Awaiting confirmation';
    case 'calendar_failed':
      return 'Awaiting confirmation';
    case 'confirmed':
      return 'Confirmed';
    case 'rejected':
      return 'Not confirmed';
    case 'cancelled':
      return 'Cancelled';
    case 'completed':
      return 'Complete';
    default:
      return status || 'Unknown';
  }
}

export function isUpcomingCustomerViewing(booking, now = new Date()) {
  if (!booking) {
    return false;
  }
  if (UPCOMING_HOLD_STATUSES.has(booking.status)) {
    return true;
  }
  if (booking.status === 'confirmed') {
    const end = booking.endsAt
      ? new Date(booking.endsAt)
      : new Date(new Date(booking.startsAt).getTime() + 30 * 60 * 1000);
    return end.getTime() > now.getTime();
  }
  return false;
}

export function partitionCustomerViewings(items, now = new Date()) {
  const upcoming = [];
  const past = [];
  for (const booking of items || []) {
    if (isUpcomingCustomerViewing(booking, now)) {
      upcoming.push(booking);
    } else {
      past.push(booking);
    }
  }
  upcoming.sort((left, right) => new Date(left.startsAt) - new Date(right.startsAt));
  past.sort((left, right) => new Date(right.startsAt) - new Date(left.startsAt));
  return { upcoming, past };
}

export function canShowCustomerMeetJoin(booking, now = new Date()) {
  return Boolean(
    booking
    && booking.status === 'confirmed'
    && booking.meetUrl
    && isUpcomingCustomerViewing(booking, now),
  );
}

export function canShowCustomerLocation(booking, now = new Date()) {
  return Boolean(
    booking
    && booking.status === 'confirmed'
    && booking.location
    && isUpcomingCustomerViewing(booking, now),
  );
}
