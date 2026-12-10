import Image from 'next/image';
import Link from 'next/link';
import { HomepageSectionHeading } from '@/components/homepage-section-heading';
import { Reveal } from '@/components/reveal';
import { artformCoverUrl, selectPublicArtforms } from '@/lib/homepage-artforms';
import { artformExploreHref } from '@/lib/storefront-nav';

export function HomepageArtformTiles({ artforms }) {
  const items = selectPublicArtforms(artforms);
  if (items.length === 0) {
    return null;
  }

  return (
    <section
      className="home-band home-band-soft"
      aria-labelledby="homepage-living-artforms-heading"
      data-testid="homepage-artforms"
    >
      <div className="page-shell">
        <Reveal stagger={2}>
          <HomepageSectionHeading
            kick="Twelve living traditions"
            title="Explore by artform"
            titleId="homepage-living-artforms-heading"
            href="/explore"
            linkLabel="All artforms"
          />
          <div className="home-artform-grid">
            {items.map((artform) => {
              const coverUrl = artformCoverUrl(artform);
              const alt = artform.coverImagePath
                ? artform.name
                : (artform.coverImage?.altText || artform.name);
              return (
                <Link
                  key={artform.id}
                  href={artformExploreHref(artform.slug)}
                  className="home-artform-tile"
                >
                  {coverUrl ? (
                    <Image
                      src={coverUrl}
                      alt={alt}
                      fill
                      unoptimized
                      sizes="(min-width: 1280px) 225px, (min-width: 1024px) 22vw, (min-width: 768px) 30vw, 46vw"
                      className="object-cover"
                    />
                  ) : (
                    <span className="home-artform-tile-empty" aria-hidden="true" />
                  )}
                  <span className="home-artform-tile-title">{artform.name}</span>
                </Link>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
