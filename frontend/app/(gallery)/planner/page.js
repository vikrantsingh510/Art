import { GalleryWallPlanner } from '@/components/gallery-wall-planner';
import { ErrorState } from '@/components/states';
import { api, ApiClientError } from '@/lib/api';

export const metadata = {
  title: 'Gallery wall planner',
};

export default async function PlannerPage() {
  let artworks = [];
  let error = null;

  try {
    const data = await api.listArtworks({ limit: 100 });
    artworks = Array.isArray(data?.items) ? data.items : [];
  } catch (caught) {
    error = caught instanceof ApiClientError ? caught : new ApiClientError(caught.message);
  }

  if (error) {
    return (
      <div className="page-shell pt-12 md:pt-20 pb-24">
        <ErrorState error={error} retryHref="/planner" />
      </div>
    );
  }

  return <GalleryWallPlanner artworks={artworks} />;
}
