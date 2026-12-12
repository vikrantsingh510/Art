import { ArtDnaQuiz } from '@/components/art-dna-quiz';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { Button } from '@/components/ui';
import { api, ApiClientError } from '@/lib/api';
import { ART_DNA_COPY, ART_DNA_ROUTE, isArtDnaAvailable } from '@/lib/art-dna';
import { canonicalFor } from '@/lib/journal-origin';
import { getCurrentUser } from '@/lib/session';

export const metadata = {
  title: 'Art DNA',
  description: ART_DNA_COPY.description,
};

async function loadDeck() {
  try {
    return await api.getArtDnaDeck();
  } catch (error) {
    if (error instanceof ApiClientError) {
      return { available: false, items: [], totalEligible: 0 };
    }
    return { available: false, items: [], totalEligible: 0 };
  }
}

export default async function ArtDnaPage() {
  const [deck, current] = await Promise.all([
    loadDeck(),
    getCurrentUser().catch(() => ({ user: null })),
  ]);
  const usable = isArtDnaAvailable(deck);
  const signedIn = Boolean(current?.user);
  await canonicalFor(ART_DNA_ROUTE);

  return (
    <div className="dna-page" data-testid="art-dna-page">
      <div className="page-shell pt-6 md:pt-10">
        <SiteBreadcrumbs items={[{ href: '/', label: 'Home' }, { label: ART_DNA_COPY.breadcrumb }]} />
        <header className="handmade-intro">
          <p className="label-sm text-patina">{ART_DNA_COPY.kick}</p>
          <h1 className="font-display text-4xl md:text-5xl italic leading-tight mt-2">{ART_DNA_COPY.title}</h1>
          <p className="mt-4 max-w-2xl text-[15px] md:text-base leading-7 text-on-surface-variant">
            {ART_DNA_COPY.description}
          </p>
        </header>
      </div>
      <section className="page-shell pb-16">
        {usable ? (
          <ArtDnaQuiz deckPayload={deck} signedIn={signedIn} />
        ) : (
          <div className="notice" data-testid="art-dna-unavailable">
            <p>{ART_DNA_COPY.empty}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button href="/explore">Browse the catalogue</Button>
              <Button href="/contact" variant="secondary">Contact the salon</Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
