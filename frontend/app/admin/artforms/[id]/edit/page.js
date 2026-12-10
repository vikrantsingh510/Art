import { notFound } from 'next/navigation';
import { ArtformForm } from '@/components/artform-form';
import { ErrorState } from '@/components/states';
import { api, ApiClientError } from '@/lib/api';
import { requireAdmin } from '@/lib/session';

export const metadata = { title: 'Edit artform' };

export default async function EditArtformPage({ params }) {
  const { id } = await params;
  const { token } = await requireAdmin();

  let artform;
  try {
    artform = await api.adminArtform(id, { token });
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) {
      notFound();
    }
    return <ErrorState error={error} />;
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="label-sm text-patina">{artform.isActive === false ? 'Inactive' : 'Active'}</p>
        <h1 className="font-display text-4xl mt-2">Edit {artform.name}</h1>
      </div>
      <ArtformForm mode="edit" artform={artform} />
    </div>
  );
}
