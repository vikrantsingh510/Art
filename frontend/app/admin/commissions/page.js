import Link from 'next/link';
import { Pagination } from '@/components/pagination';
import { EmptyState, ErrorState } from '@/components/states';
import { api } from '@/lib/api';
import { COMMISSION_STATUSES, statusLabel } from '@/lib/commission-an-artist';
import { requireAdmin } from '@/lib/session';

export const metadata = { title: 'Commissions' };

export default async function AdminCommissionsPage({ searchParams }) {
  const params = await searchParams;
  const { token } = await requireAdmin();
  const status = params.status || '';
  const artistId = params.artistId || '';
  const q = params.q || '';
  const page = params.page || '1';
  let data = { items: [], total: 0, page: 1, limit: 20 };
  let artists = { items: [] };
  let loadError = null;
  try {
    [data, artists] = await Promise.all([
      api.adminCommissions({ status, artistId, q, page, limit: 20 }, { token }),
      api.adminArtists({ limit: 100 }, { token }).catch(() => ({ items: [] })),
    ]);
  } catch (error) {
    loadError = error;
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="label-sm text-patina">Commission an artist</p>
        <h1 className="font-display text-4xl mt-2">Commission requests</h1>
      </div>
      <form className="flex flex-wrap gap-4 items-end" action="/admin/commissions">
        <label>
          <span className="label-md text-patina">Status</span>
          <select className="field-input" name="status" defaultValue={status}>
            <option value="">All</option>
            {COMMISSION_STATUSES.map((value) => (
              <option key={value} value={value}>{statusLabel(value)}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label-md text-patina">Artist</span>
          <select className="field-input" name="artistId" defaultValue={artistId}>
            <option value="">All</option>
            {(artists.items || []).map((artist) => (
              <option key={artist.id} value={artist.id}>{artist.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label-md text-patina">Search</span>
          <input className="field-input" name="q" defaultValue={q} placeholder="Reference, name, email" />
        </label>
        <button className="btn-secondary" type="submit">Filter</button>
      </form>
      {loadError ? <ErrorState error={loadError} retryHref="/admin/commissions" /> : null}
      {!loadError && data.items.length === 0 ? (
        <EmptyState title="No commission requests" description="Collector briefs will appear here." />
      ) : null}
      {!loadError && data.items.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="admin-table w-full text-left">
            <thead>
              <tr className="border-b border-fillet label-sm text-patina">
                <th className="py-3 pr-4">Reference</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">Artist</th>
                <th className="py-3 pr-4">Collector</th>
                <th className="py-3">Received</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id} className="border-b border-fillet">
                  <td className="py-4 pr-4" data-label="Reference">
                    <Link href={`/admin/commissions/${item.id}`} className="text-link">{item.reference}</Link>
                  </td>
                  <td className="py-4 pr-4" data-label="Status">{statusLabel(item.status)}</td>
                  <td className="py-4 pr-4" data-label="Artist">{item.artist?.name || '—'}</td>
                  <td className="py-4 pr-4" data-label="Collector">{item.customerName}</td>
                  <td className="py-4" data-label="Received">{item.createdAt ? new Date(item.createdAt).toLocaleString() : '—'}</td>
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
        makeHref={(next) => {
          const query = new URLSearchParams();
          if (status) query.set('status', status);
          if (artistId) query.set('artistId', artistId);
          if (q) query.set('q', q);
          query.set('page', String(next));
          return `/admin/commissions?${query.toString()}`;
        }}
      />
    </div>
  );
}
