import Link from 'next/link';
import { ArtworkFavouriteButton } from '@/components/artwork-favourite-button';
import { ArtworkImage } from '@/components/artwork-image';
import { Button } from '@/components/ui';
import { availabilityLabel, formatDimensions } from '@/lib/format';
import { loadArtworkFavouriteSaved } from '@/lib/gallery-entity-loaders';
import { formatInrFromPaise } from '@/lib/money';

export async function HomepageCuratorChoice({ artwork }) {
  if (!artwork?.id) {
    return null;
  }

  const saved = await loadArtworkFavouriteSaved(artwork.id);
  const meta = [artwork.artistName, artwork.medium, formatDimensions(artwork)].filter(Boolean).join(' · ');

  return (
    <section className="home-band home-band-soft" aria-labelledby="homepage-curator-heading">
      <div className="page-shell home-curator">
        <div className="home-curator-stage artwork-card-media relative">
          <Link href={`/artwork/${artwork.id}`} className="home-curator-media block">
            <ArtworkImage artwork={artwork} fit="physical" hover={false} sizes="(min-width: 1024px) 46vw, 100vw" />
          </Link>
          <ArtworkFavouriteButton artworkId={artwork.id} saved={saved} />
        </div>
        <div className="home-curator-copy">
          <p className="home-kick">Featured acquisition</p>
          <p className="label-sm text-patina">{availabilityLabel(artwork)}</p>
          <h2 id="homepage-curator-heading" className="font-display">
            <Link href={`/artwork/${artwork.id}`}>{artwork.title}</Link>
          </h2>
          {meta ? <p className="home-curator-meta">{meta}</p> : null}
          <p className="home-curator-price">{formatInrFromPaise(artwork.pricePaise)}</p>
          <div className="home-curator-actions">
            <Button href={`/artwork/${artwork.id}`}>View the work</Button>
            <Button href="/contact" variant="secondary">Enquire</Button>
          </div>
        </div>
      </div>
    </section>
  );
}
