import Link from 'next/link';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui';
import { api } from '@/lib/api';
import { ARTFORM_EXHIBITIONS } from '@/lib/artwork-classification';
import { artformDedicatedCoverUrl } from '@/lib/artform-cover';
import { formatDate } from '@/lib/format';
import { requireAdmin } from '@/lib/session';

export const metadata = { title: 'Artforms' };

function exhibitionLabel(exhibition) {
  return ARTFORM_EXHIBITIONS.find((item) => item.id === exhibition)?.name || 'No Exhibition';
}

export default async function AdminArtformsPage() {
  const { token } = await requireAdmin();
  let artforms = [];
  let loadError = null;
  try {
    const data = await api.adminArtforms({ token });
    artforms = Array.isArray(data) ? data : [];
  } catch (error) {
    loadError = error;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="label-sm text-patina">Living traditions</p>
          <h1 className="font-display text-4xl mt-2">Artforms</h1>
        </div>
        <Button href="/admin/artforms/new">Create artform</Button>
      </div>
      {loadError ? (
        <ErrorState error={loadError} retryHref="/admin/artforms" />
      ) : artforms.length === 0 ? (
        <EmptyState
          title="No artforms yet"
          description="Create an artform, then optionally add a dedicated cover for Explore by Artform."
          action={<Button href="/admin/artforms/new">Create artform</Button>}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="admin-table w-full text-left text-sm">
            <thead>
              <tr className="label-md text-patina border-b border-fillet">
                <th className="py-3">Cover</th>
                <th>Name</th>
                <th>Slug</th>
                <th>Exhibition</th>
                <th>Status</th>
                <th>Updated</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {artforms.map((artform) => {
                const coverUrl = artformDedicatedCoverUrl(artform.coverImagePath, artform.updatedAt);
                return (
                  <tr key={artform.id} className="border-b border-fillet">
                    <td className="py-4" data-label="Cover">
                      {coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={coverUrl} alt="" className="h-14 w-20 object-cover bg-surface-container-low" />
                      ) : (
                        <div className="h-14 w-20 bg-surface-container-low" />
                      )}
                    </td>
                    <td data-label="Name">
                      <Link href={`/admin/artforms/${artform.id}/edit`}>{artform.name}</Link>
                    </td>
                    <td data-label="Slug">{artform.slug}</td>
                    <td data-label="Exhibition">{exhibitionLabel(artform.exhibition)}</td>
                    <td data-label="Status">{artform.isActive === false ? 'Inactive' : 'Active'}</td>
                    <td data-label="Updated">{formatDate(artform.updatedAt)}</td>
                    <td className="admin-table-actions">
                      <Link href={`/admin/artforms/${artform.id}/edit`} className="text-link">Edit</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
