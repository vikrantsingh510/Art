import { Reveal } from '@/components/reveal';
import { SignsOfTheHandStage } from '@/components/signs-of-the-hand-stage';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { EmptyState, ErrorState } from '@/components/states';
import { Button } from '@/components/ui';
import { api, ApiClientError } from '@/lib/api';
import { selectHomepageArtworks } from '@/lib/homepage-artworks';
import {
  SIGNS_OF_THE_HAND_COPY,
  selectSignsOfTheHandArtwork,
} from '@/lib/signs-of-the-hand';

export const metadata = {
  title: 'Signs of the hand',
  description: SIGNS_OF_THE_HAND_COPY.description,
};

async function loadSignsArtwork() {
  try {
    const recorded = await api.listArtworks({ handSigns: 'available', limit: 8 }).catch(() => ({ items: [] }));
    const recordedItems = Array.isArray(recorded?.items) ? recorded.items : [];
    const selected = selectSignsOfTheHandArtwork(recordedItems);
    if (selected) {
      return { artwork: selected, error: null };
    }
    const [featured, latest] = await Promise.all([
      api.listArtworks({ featured: 'true', limit: 8 }),
      api.listArtworks({ limit: 8 }),
    ]);
    return {
      artwork: selectSignsOfTheHandArtwork(
        selectHomepageArtworks(featured?.items, latest?.items, { limit: 8 }),
      ),
      error: null,
    };
  } catch (error) {
    return {
      artwork: null,
      error: error instanceof ApiClientError ? error : new ApiClientError(error.message),
    };
  }
}

export default async function SignsOfTheHandPage() {
  const { artwork, error } = await loadSignsArtwork();

  return (
    <div className="signs-page" data-testid="signs-of-the-hand-page">
      <div className="page-shell pt-6 md:pt-10">
        <SiteBreadcrumbs
          items={[{ href: '/', label: 'Home' }, { label: SIGNS_OF_THE_HAND_COPY.breadcrumb }]}
        />
        <header className="handmade-intro">
          <p className="home-kick">{SIGNS_OF_THE_HAND_COPY.kick}</p>
          <h1 className="font-display">{SIGNS_OF_THE_HAND_COPY.title}</h1>
          <p>{SIGNS_OF_THE_HAND_COPY.description}</p>
          {artwork?.title ? (
            <p className="signs-work-credit">
              Photograph: {artwork.title}
              {artwork.artist?.name || artwork.artistName
                ? ` · ${artwork.artist?.name || artwork.artistName}`
                : ''}
            </p>
          ) : null}
        </header>
      </div>

      <section className="home-band" aria-labelledby="signs-of-the-hand-heading">
        <div className="page-shell">
          <h2 id="signs-of-the-hand-heading" className="sr-only">
            {SIGNS_OF_THE_HAND_COPY.listLabel}
          </h2>
          {error ? (
            <ErrorState error={error} retryHref="/signs-of-the-hand" />
          ) : artwork ? (
            <Reveal>
              <SignsOfTheHandStage key={artwork.id} artwork={artwork} />
            </Reveal>
          ) : (
            <EmptyState
              title={SIGNS_OF_THE_HAND_COPY.emptyTitle}
              description={SIGNS_OF_THE_HAND_COPY.emptyDescription}
              action={<Button href="/explore" variant="secondary">Browse works</Button>}
            />
          )}
        </div>
      </section>
    </div>
  );
}
