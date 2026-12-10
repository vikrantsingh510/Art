import { Reveal } from '@/components/reveal';
import { MasterArtistsCarousel } from '@/components/master-artists-carousel';
import { selectMasterArtists } from '@/lib/homepage-artists';

export function ArtistsToKnow({ artists }) {
  const items = selectMasterArtists(artists);
  if (items.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="master-artists-heading" className="home-band" data-testid="master-artists">
      <div className="page-shell">
        <Reveal>
          <MasterArtistsCarousel artists={items} />
        </Reveal>
      </div>
    </section>
  );
}
