import { Suspense } from 'react';
import { ExploreFilters, ExploreFiltersFallback } from '@/components/explore-filters';
import { ExplorePendingProvider, ExploreResults } from '@/components/explore-pending';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { PageIntro } from '@/components/ui';
import { api } from '@/lib/api';
import { asEntityList } from '@/lib/storefront-nav';

async function loadExploreTaxonomy() {
  const [categoryList, collectionList, artformList] = await Promise.all([
    api.listCategories().catch(() => []),
    api.listCollections().catch(() => []),
    api.listArtforms().catch(() => []),
  ]);
  return {
    categories: asEntityList(categoryList),
    collections: asEntityList(collectionList),
    artforms: asEntityList(artformList),
  };
}

export default async function ExploreLayout({ children }) {
  const { categories, collections, artforms } = await loadExploreTaxonomy();

  return (
    <div>
      <div className="page-shell pt-6">
        <SiteBreadcrumbs items={[{ href: '/', label: 'Home' }, { label: 'Shop' }]} />
      </div>
      <PageIntro
        eyebrow="The collection"
        title="Original works, on view."
        description="Browse published one-of-one paintings. Refine by search, artform, colour, series, collection, budget or featured lots. Results are never invented."
      />
      <div className="page-shell pb-20">
        <ExplorePendingProvider>
          <Suspense
            fallback={(
              <ExploreFiltersFallback>
                <ExploreResults>{children}</ExploreResults>
              </ExploreFiltersFallback>
            )}
          >
            <ExploreFilters categories={categories} collections={collections} artforms={artforms}>
              <ExploreResults>{children}</ExploreResults>
            </ExploreFilters>
          </Suspense>
        </ExplorePendingProvider>
      </div>
    </div>
  );
}
