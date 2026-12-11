import { AdminViewingAvailability } from '@/components/admin-viewing-availability';
import { ErrorState } from '@/components/states';
import { Notice } from '@/components/ui';
import { api } from '@/lib/api';
import { requireAdmin } from '@/lib/session';

export const metadata = { title: 'Viewing availability' };

export default async function AdminViewingAvailabilityPage() {
  const { token } = await requireAdmin();
  let availability = { modes: [], calendarConfigured: false, calendarConnected: false };
  let loadError = null;
  try {
    availability = await api.adminViewingAvailability({ token });
  } catch (error) {
    loadError = error;
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="label-sm text-patina">Live studio viewing</p>
        <h1 className="font-display text-4xl mt-2">Availability</h1>
      </div>
      <Notice>
        Weekly hours and exceptions are managed per viewing mode. Slots are held by pending and confirmed bookings. The salon coordinates who conducts each viewing after approval — the application does not assign hosts.
      </Notice>
      {loadError ? <ErrorState error={loadError} retryHref="/admin/viewings/availability" /> : (
        <AdminViewingAvailability initialAvailability={availability} token={token} />
      )}
    </div>
  );
}
