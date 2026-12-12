import { ArtworkCard } from '@/components/artwork-card';
import { Pagination } from '@/components/pagination';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui';
import { api, ApiClientError } from '@/lib/api';
import { clearedExploreQuery, exploreHasActiveFilters, exploreHref, parseExploreQuery } from '@/lib/explore-query';

export const metadata = {
  title: 'Explore',
};

export default async function ExplorePage({ searchParams }) {
  const params = parseExploreQuery(await searchParams);

  let artworks = { items: [], total: 0, page: 1, limit: 18 };
  let error = null;

  try {
    artworks = await api.listArtworks({
      q: params.q,
      artform: params.artform,
      colour: params.colour,
      categoryId: params.categoryId,
      collectionId: params.collectionId,
      minPricePaise: params.minPricePaise,
      maxPricePaise: params.maxPricePaise,
      featured: params.featured,
      page: params.page,
      limit: params.limit,
    });
  } catch (caught) {
    error = caught instanceof ApiClientError ? caught : new ApiClientError(caught.message);
  }

  if (error) {
    return <ErrorState error={error} retryHref="/explore" />;
  }

  if (artworks.items.length === 0) {
    return (
      <EmptyState
        title="No works match this hanging"
        description="Clear filters or inquire with the atelier. Results are never invented."
        action={exploreHasActiveFilters(params) ? (
          <Button href={exploreHref(clearedExploreQuery(params), 1)} variant="secondary">Clear all filters</Button>
        ) : null}
      />
    );
  }

  return (
    <>
      <p className="explore-count">{artworks.total} {artworks.total === 1 ? 'work' : 'works'}</p>
      <div className="artwork-listing-grid">
        {artworks.items.map((artwork) => (
          <ArtworkCard key={artwork.id} artwork={artwork} />
        ))}
      </div>
      <Pagination
        page={artworks.page}
        limit={artworks.limit}
        total={artworks.total}
        makeHref={(page) => exploreHref(params, page)}
      />
    </>
  );
}
