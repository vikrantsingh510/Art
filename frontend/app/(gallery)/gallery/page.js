import { VirtualGallery } from '@/components/virtual-gallery';
import { ErrorState } from '@/components/states';
import { api, ApiClientError } from '@/lib/api';
import { asEntityList } from '@/lib/storefront-nav';
import { VIRTUAL_GALLERY_ROUTE } from '@/lib/virtual-gallery';

export const metadata = {
  title: 'Virtual gallery',
  description: 'Walk through Art Nzuri exhibitions room by room, on any device.',
};

export default async function VirtualGalleryPage() {
  let artworks = [];
  let categories = [];
  let error = null;

  try {
    const [artworkData, categoryData] = await Promise.all([
      api.listArtworks({ limit: 100 }),
      api.listCategories().catch(() => []),
    ]);
    artworks = asEntityList(artworkData);
    categories = asEntityList(categoryData);
  } catch (caught) {
    error = caught instanceof ApiClientError ? caught : new ApiClientError(caught.message);
  }

  if (error) {
    return (
      <div className="page-shell pt-12 md:pt-20 pb-24">
        <ErrorState error={error} retryHref={VIRTUAL_GALLERY_ROUTE} />
      </div>
    );
  }

  return <VirtualGallery artworks={artworks} categories={categories} />;
}
