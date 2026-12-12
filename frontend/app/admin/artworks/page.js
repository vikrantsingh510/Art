import Link from 'next/link';
import { ArchiveArtworkButton } from '@/components/archive-artwork-button';
import { DeleteArtworkButton } from '@/components/delete-artwork-button';
import { Pagination } from '@/components/pagination';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui';
import { api } from '@/lib/api';
import { canShowArchiveAction } from '@/lib/artwork-archive';
import { ARTWORK_COLOUR_LABELS } from '@/lib/artwork-classification';
import { formatInrFromPaise } from '@/lib/money';
import { requireAdmin } from '@/lib/session';

export const metadata = { title: 'Artwork collection' };

function colourClassificationLabel(artwork) {
  const tags = Array.isArray(artwork?.colourTags) ? artwork.colourTags : [];
  if (tags.length === 0) {
    return 'Unclassified';
  }
  return tags.map((id) => ARTWORK_COLOUR_LABELS[id] || id).join(', ');
}

export default async function AdminArtworksPage({ searchParams }) {
  const params = await searchParams;
  const { token } = await requireAdmin();
  const page = params.page || '1';
  const status = params.status || '';
  const q = params.q || '';
  const colourClassification = params.colourClassification || '';
  let data = { items: [], total: 0, page: 1, limit: 20 };
  let loadError = null;
  try {
    data = await api.adminArtworks({
      page,
      limit: 20,
      status,
      q,
      colourClassification,
    }, { token });
  } catch (error) {
    loadError = error;
  }

  function listHref(nextPage) {
    const search = new URLSearchParams();
    if (q) {
      search.set('q', q);
    }
    if (status) {
      search.set('status', status);
    }
    if (colourClassification) {
      search.set('colourClassification', colourClassification);
    }
    search.set('page', String(nextPage));
    return `/admin/artworks?${search.toString()}`;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="label-sm text-patina">Inventory ledger</p>
          <h1 className="font-display text-4xl mt-2">Artwork collection</h1>
        </div>
        <Button href="/admin/artworks/new">Add new artwork</Button>
      </div>
      <form className="flex flex-wrap gap-4 items-end" action="/admin/artworks">
        <label>
          <span className="label-md text-patina">Search</span>
          <input className="field-input" name="q" defaultValue={q} />
        </label>
        <label>
          <span className="label-md text-patina">Status</span>
          <select className="field-input" name="status" defaultValue={status}>
            <option value="">All</option>
            {['draft', 'published', 'reserved', 'sold', 'archived'].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label-md text-patina">Match My Room colours</span>
          <select
            className="field-input"
            name="colourClassification"
            defaultValue={colourClassification}
            data-testid="admin-colour-classification-filter"
          >
            <option value="">All</option>
            <option value="classified">Classified</option>
            <option value="unclassified">Unclassified</option>
          </select>
        </label>
        <button className="btn-secondary" type="submit">Filter</button>
      </form>
      {loadError ? (
        <ErrorState error={loadError} retryHref="/admin/artworks" />
      ) : (data.items || []).length === 0 ? (
        <EmptyState title="No artworks in this filter" />
      ) : (
        <div className="overflow-x-auto">
          <table className="admin-table w-full text-left text-sm">
            <thead>
              <tr className="label-md text-patina border-b border-fillet">
                <th className="py-3">Artwork</th>
                <th>Artist</th>
                <th>Status</th>
                <th>Colours</th>
                <th>Valuation</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((artwork) => (
                <tr key={artwork.id} className="border-b border-fillet">
                  <td className="py-4" data-label="Artwork">
                    <Link href={`/admin/artworks/${artwork.id}/edit`}>{artwork.title}</Link>
                  </td>
                  <td data-label="Artist">{artwork.artistName}</td>
                  <td data-label="Status">{artwork.status}</td>
                  <td data-testid="admin-artwork-colours" data-label="Colours">
                    {colourClassificationLabel(artwork)}
                  </td>
                  <td data-label="Valuation">{formatInrFromPaise(artwork.pricePaise)}</td>
                  <td className="admin-table-actions">
                    <div className="flex flex-col items-end gap-2">
                      {canShowArchiveAction(artwork) ? (
                        <ArchiveArtworkButton artworkId={artwork.id} title={artwork.title} />
                      ) : null}
                      <DeleteArtworkButton artworkId={artwork.id} title={artwork.title} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination
        page={data.page}
        limit={data.limit}
        total={data.total}
        makeHref={(next) => listHref(next)}
      />
    </div>
  );
}
