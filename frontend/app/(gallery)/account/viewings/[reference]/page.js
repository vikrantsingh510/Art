import { notFound } from 'next/navigation';
import { AccountViewingDetail } from '@/components/account-viewing-detail';
import { ErrorState } from '@/components/states';
import { api, ApiClientError } from '@/lib/api';
import { CUSTOMER_VIEWING_ROUTE } from '@/lib/account-viewings';
import { requireUser } from '@/lib/session';

export const metadata = { title: 'Viewing' };

export default async function AccountViewingDetailPage({ params }) {
  const { reference } = await params;
  const { token } = await requireUser();

  let booking;
  try {
    booking = await api.getMyViewing(reference, { token });
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) {
      notFound();
    }
    return <ErrorState error={error} retryHref={`${CUSTOMER_VIEWING_ROUTE}/${encodeURIComponent(reference)}`} />;
  }

  return <AccountViewingDetail reference={reference} initialBooking={booking} />;
}
