import Link from 'next/link';
import { Pagination } from '@/components/pagination';
import { EmptyState, ErrorState } from '@/components/states';
import { Notice } from '@/components/ui';
import { api } from '@/lib/api';
import { requireAdmin } from '@/lib/session';
import { formatAdminViewingTime } from '@/lib/viewing-time';

export const metadata = { title: 'Studio viewings' };

const STATUSES = [
  'pending_approval',
  'approved',
  'confirmed',
  'calendar_failed',
  'rejected',
  'cancelled',
  'completed',
];

export default async function AdminViewingsPage({ searchParams }) {
  const params = await searchParams;
  const { token } = await requireAdmin();
  const status = params.status || '';
  const page = params.page || '1';
  let data = { items: [], total: 0, page: 1, limit: 20 };
  let loadError = null;
  try {
    data = await api.adminViewingBookings({ status, page, limit: 20 }, { token });
  } catch (error) {
    loadError = error;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label-sm text-patina">Live studio viewing</p>
          <h1 className="font-display text-4xl mt-2">Viewing bookings</h1>
        </div>
        <Link className="btn-secondary" href="/admin/viewings/availability">Availability</Link>
      </div>
      <Notice>
        Pending requests hold their slot until you approve, reject or cancel them. They do not expire automatically.
      </Notice>
      <form className="flex flex-wrap gap-4 items-end" action="/admin/viewings">
        <label>
          <span className="label-md text-patina">Status</span>
          <select className="field-input" name="status" defaultValue={status}>
            <option value="">All</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>
            ))}
          </select>
        </label>
        <button className="btn-secondary" type="submit">Filter</button>
      </form>
      {loadError ? <ErrorState error={loadError} retryHref="/admin/viewings" /> : null}
      {!loadError && data.items.length === 0 ? (
        <EmptyState title="No viewing bookings" description="New collector requests will appear here." />
      ) : null}
      {!loadError && data.items.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="admin-table w-full text-left">
            <thead>
              <tr className="border-b border-fillet label-sm text-patina">
                <th className="py-3 pr-4">Reference</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">When</th>
                <th className="py-3 pr-4">Waiting</th>
                <th className="py-3">Collector</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((booking) => (
                <tr key={booking.id} className={`border-b border-fillet ${booking.status === 'pending_approval' ? 'viewing-pending-row' : ''}`}>
                  <td className="py-4 pr-4" data-label="Reference">
                    <Link href={`/admin/viewings/${booking.id}`} className="text-link">{booking.reference}</Link>
                  </td>
                  <td className="py-4 pr-4" data-label="Status">{booking.status.replaceAll('_', ' ')}</td>
                  <td className="py-4 pr-4" data-label="When">{formatAdminViewingTime(booking.startsAt, booking.businessTimezone)}</td>
                  <td className="py-4 pr-4" data-label="Waiting">{booking.pendingAge || '—'}</td>
                  <td className="py-4" data-label="Collector">{booking.customerName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Pagination
        page={data.page}
        total={data.total}
        limit={data.limit}
        makeHref={(next) => `/admin/viewings?status=${encodeURIComponent(status)}&page=${next}`}
      />
    </div>
  );
}
