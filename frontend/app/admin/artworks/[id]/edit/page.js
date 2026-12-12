import { notFound } from 'next/navigation';
import { ArtworkCertificatePanel } from '@/components/artwork-certificate-panel';
import { ArtworkForm } from '@/components/artwork-form';
import { ArtworkHandSignsManager } from '@/components/artwork-hand-signs-manager';
import { ArtworkMasterpieceStoryManager } from '@/components/artwork-masterpiece-story-manager';
import { ArtworkRakingLightManager } from '@/components/artwork-raking-light-manager';
import { DeleteArtworkButton } from '@/components/delete-artwork-button';
import { ErrorState } from '@/components/states';
import { Notice } from '@/components/ui';
import { api, ApiClientError } from '@/lib/api';
import { requireAdmin } from '@/lib/session';

export const metadata = { title: 'Edit artwork' };

export default async function EditArtworkPage({ params }) {
  const { id } = await params;
  const { token } = await requireAdmin();

  let artwork;
  try {
    artwork = await api.getArtwork(id, { token });
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) {
      notFound();
    }
    return <ErrorState error={error} />;
  }

  const [categories, collections, artists, artforms, certificateState] = await Promise.all([
    api.adminCategories({ token }),
    api.adminCollections({ token }),
    api.adminArtists({ limit: 100 }, { token }),
    api.listArtforms({ token }).catch(() => []),
    api.adminArtworkCertificate(id, { token }).catch(() => null),
  ]);

  const certificateRecord = certificateState?.activeCertificate || certificateState?.latestCertificate;
  const certificateEvents = certificateRecord?.id
    ? await api.adminCertificateEvents(certificateRecord.id, { token }).catch(() => [])
    : [];

  return (
    <div className="space-y-8">
      <div>
        <p className="label-sm text-patina">{artwork.status}</p>
        <h1 className="font-display text-4xl mt-2">Edit {artwork.title}</h1>
      </div>
      <Notice>
        Up to five public images can be catalogued. Removing an image deletes its Storage object after the catalogue row is removed. Private media cannot be opened without signed URLs.
      </Notice>
      <ArtworkForm
        mode="edit"
        artwork={artwork}
        categories={Array.isArray(categories) ? categories : []}
        collections={Array.isArray(collections) ? collections : []}
        artists={Array.isArray(artists?.items) ? artists.items : []}
        artforms={Array.isArray(artforms) ? artforms : []}
      />
      <ArtworkRakingLightManager artwork={artwork} />
      <ArtworkHandSignsManager artwork={artwork} />
      <ArtworkMasterpieceStoryManager artwork={artwork} />
      <ArtworkCertificatePanel
        artworkId={artwork.id}
        initialState={certificateState}
        initialEvents={Array.isArray(certificateEvents) ? certificateEvents : []}
      />
      <DeleteArtworkButton artworkId={artwork.id} title={artwork.title} />
    </div>
  );
}
