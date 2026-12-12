import { ArtistInFocus } from '@/components/artist-in-focus';
import { ArtistsToKnow } from '@/components/artists-to-know';
import { ArtworkCard } from '@/components/artwork-card';
import { HomepageAdvisory } from '@/components/homepage-advisory';
import { HomepageArtformTiles } from '@/components/homepage-artform-tiles';
import { HomepageShadeSwatches } from '@/components/homepage-shade-swatches';
import { HomepageBudgetBands } from '@/components/homepage-budget-bands';
import { HomepageCategoryTiles } from '@/components/homepage-category-tiles';
import { HomepageCollectionShowcase } from '@/components/homepage-collection-showcase';
import { HomepageCuratorChoice } from '@/components/homepage-curator-choice';
import { HomepageFaq } from '@/components/homepage-faq';
import { HomepageBuyWithConfidence } from '@/components/homepage-buy-with-confidence';
import { HomepageGalleryTechnology } from '@/components/homepage-gallery-technology';
import { HomepageHeroCarousel } from '@/components/homepage-hero-carousel';
import { HomepageJournalTeaser } from '@/components/homepage-journal-teaser';
import { HomepageSectionHeading } from '@/components/homepage-section-heading';
import { HomepageTrustStrip } from '@/components/homepage-trust-strip';
import { Reveal } from '@/components/reveal';
import { ErrorState, EmptyState } from '@/components/states';
import { Button } from '@/components/ui';
import { api, ApiClientError } from '@/lib/api';
import {
  loadArtistBySlug,
  loadHomepageFaq,
  loadHomepageFeaturedArtist,
  loadHomepageHero,
  loadArtDnaAvailable,
  loadCommissionAvailable,
  loadLiveStudioViewingOffered,
} from '@/lib/gallery-entity-loaders';
import {
  selectHomepageArtworks,
  selectSpotlightArtworks,
  takeHomepageArtworkGrid,
  takeHomepageCuratorArtwork,
} from '@/lib/homepage-artworks';
import {
  HOMEPAGE_MASTER_ARTISTS_LIMIT,
  hydrateHomepageFeaturedArtist,
  selectHomepageArtists,
  selectMasterArtists,
} from '@/lib/homepage-artists';
import { shouldRenderHomepageFaq } from '@/lib/homepage-faq';
import {
  handSignsHomepageHref,
  masterpieceStoryHomepageHref,
  rakingLightHomepageHref,
} from '@/lib/homepage-buy-with-confidence';
import {
  deepZoomArtworkHref,
  selectDeepZoomArtwork,
} from '@/lib/homepage-gallery-technology';
import { selectPublicArtforms } from '@/lib/homepage-artforms';
import { selectHomepageJournal } from '@/lib/homepage-journal';

export const metadata = {
  title: 'Exhibition',
};

async function loadHome() {
  try {
    const [featuredLots, latest, categories, collections, artistList, pinnedArtist, artformList, rakingLots, masterpieceLots, handSignLots] = await Promise.all([
      api.listArtworks({ featured: 'true', limit: 8 }),
      api.listArtworks({ limit: 8 }),
      api.listCategories(),
      api.listCollections(),
      api.listArtists({ limit: HOMEPAGE_MASTER_ARTISTS_LIMIT }),
      loadHomepageFeaturedArtist(),
      api.listArtforms().catch(() => []),
      api.listArtworks({ rakingLight: 'available', limit: 1 }).catch(() => ({ items: [] })),
      api.listArtworks({ masterpieceStory: 'available', limit: 1 }).catch(() => ({ items: [] })),
      api.listArtworks({ handSigns: 'available', limit: 1 }).catch(() => ({ items: [] })),
    ]);
    const listedArtists = artistList?.items || [];
    const { featured } = selectHomepageArtists(listedArtists, {
      featuredArtist: pinnedArtist,
    });
    const featuredArtist = await hydrateHomepageFeaturedArtist(
      featured,
      pinnedArtist,
      loadArtistBySlug,
    );
    return {
      artworks: selectHomepageArtworks(featuredLots?.items, latest?.items, { limit: 8 }),
      total: latest?.total || 0,
      categories: Array.isArray(categories) ? categories : [],
      collections: Array.isArray(collections) ? collections : [],
      featuredArtist,
      knownArtists: selectMasterArtists(listedArtists),
      artforms: selectPublicArtforms(artformList),
      rakingLightArtwork: Array.isArray(rakingLots?.items) ? rakingLots.items[0] || null : null,
      masterpieceStoryArtwork: Array.isArray(masterpieceLots?.items) ? masterpieceLots.items[0] || null : null,
      handSignsArtwork: Array.isArray(handSignLots?.items) ? handSignLots.items[0] || null : null,
      error: null,
    };
  } catch (error) {
    return {
      artworks: [],
      total: 0,
      categories: [],
      collections: [],
      featuredArtist: null,
      knownArtists: [],
      artforms: [],
      rakingLightArtwork: null,
      masterpieceStoryArtwork: null,
      handSignsArtwork: null,
      error: error instanceof ApiClientError ? error : new ApiClientError(error.message),
    };
  }
}

async function loadHomeJournal() {
  try {
    const data = await api.listBlogs({ limit: 3 });
    return selectHomepageJournal(data?.items);
  } catch {
    return [];
  }
}

async function loadSpotlightArtworks(artist) {
  if (!artist?.id) {
    return [];
  }
  try {
    const data = await api.listArtworks({ artistId: artist.id, limit: 3 });
    return selectSpotlightArtworks(data?.items, { artist });
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const [{ artworks, total, categories, collections, featuredArtist, knownArtists, artforms, rakingLightArtwork, masterpieceStoryArtwork, handSignsArtwork, error }, hero, faq, journal, viewingRequestAvailable, commissionAvailable, artDnaAvailable] = await Promise.all([
    loadHome(),
    loadHomepageHero(),
    loadHomepageFaq(),
    loadHomeJournal(),
    loadLiveStudioViewingOffered(),
    loadCommissionAvailable(),
    loadArtDnaAvailable(),
  ]);
  const spotlightWorks = await loadSpotlightArtworks(featuredArtist);
  const curatorArtwork = takeHomepageCuratorArtwork(artworks);
  const catalogueArtworks = takeHomepageArtworkGrid(artworks);
  const deepZoomHref = deepZoomArtworkHref(selectDeepZoomArtwork(artworks));

  return (
    <div>
      <HomepageHeroCarousel slides={hero.slides} />

      <HomepageTrustStrip />

      <section className="home-band">
        <div className="page-shell">
          <Reveal className="grid md:grid-cols-2 gap-16" stagger={2}>
          <div>
            <p className="home-kick">The house</p>
            <h2 className="font-display text-4xl leading-tight mt-2">Originals, chosen for the homes they live in.</h2>
          </div>
          <div className="space-y-6 text-[15px] leading-7 text-on-surface-variant">
            <p>
              Art Nzuri is a salon for original handmade works. <i>Nzuri</i> means beautiful. We are not a multi-seller marketplace or an auction house.
            </p>
            <p>
              Every work in the catalogue is a one-of-one original. Certificates and provenance documents remain with the house; this storefront does not publish private certificate files.
            </p>
          </div>
          </Reveal>
        </div>
      </section>

      <HomepageBuyWithConfidence
        viewingRequestAvailable={viewingRequestAvailable === true}
        rakingLightArtworkHref={rakingLightHomepageHref(rakingLightArtwork)}
        masterpieceStoryArtworkHref={masterpieceStoryHomepageHref(masterpieceStoryArtwork)}
        commissionAvailable={commissionAvailable === true}
        artDnaAvailable={artDnaAvailable === true}
        handSignsArtworkHref={handSignsHomepageHref(handSignsArtwork)}
      />

      <HomepageGalleryTechnology deepZoomHref={deepZoomHref} />

      <HomepageCuratorChoice artwork={curatorArtwork} />

      <section className="home-band">
        <div className="page-shell">
        <Reveal stagger={2}>
        <div className="home-hd">
          <div>
            <p className="home-kick">The catalogue</p>
            <h2 className="font-display">Selected singular acquisitions</h2>
            <p className="home-hd-copy">Published originals currently on view.</p>
          </div>
          <Button href="/explore" variant="secondary">View all works {total ? `(${total})` : ''}</Button>
        </div>
        {error ? (
          <ErrorState error={error} retryHref="/" />
        ) : artworks.length === 0 ? (
          <EmptyState
            title="The salon is between hangings"
            description="No published artworks are available yet. When the atelier releases a work, it will appear here."
            action={<Button href="/contact" variant="secondary">Make an inquiry</Button>}
          />
        ) : catalogueArtworks.length === 0 ? null : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-16">
            {catalogueArtworks.map((artwork) => (
              <ArtworkCard key={artwork.id} artwork={artwork} />
            ))}
          </div>
        )}
        </Reveal>
        </div>
      </section>

      <ArtistInFocus artist={featuredArtist} works={spotlightWorks} />
      <ArtistsToKnow artists={knownArtists} />
      <HomepageArtformTiles artforms={artforms} />
      <HomepageShadeSwatches />

      <HomepageCategoryTiles categories={categories} />
      <HomepageBudgetBands />

      {collections.length > 0 ? (
        <section className="home-band home-band-soft" aria-labelledby="homepage-collections-heading">
          <div className="page-shell">
            <Reveal stagger={2}>
            <HomepageSectionHeading
              kick="Handpicked by our curators"
              title="Curated collections"
              titleId="homepage-collections-heading"
              href="/collections"
              linkLabel="All collections"
            />
            <HomepageCollectionShowcase collections={collections} />
            </Reveal>
          </div>
        </section>
      ) : null}

      <HomepageJournalTeaser blogs={journal} />

      {shouldRenderHomepageFaq(faq) ? (
        <Reveal>
          <HomepageFaq faq={faq} />
        </Reveal>
      ) : null}

      <HomepageAdvisory />
    </div>
  );
}
