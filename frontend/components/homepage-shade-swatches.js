import Link from 'next/link';
import { HomepageSectionHeading } from '@/components/homepage-section-heading';
import { Reveal } from '@/components/reveal';
import {
  ARTWORK_COLOUR_IDS,
  ARTWORK_COLOUR_LABELS,
  ARTWORK_COLOUR_SWATCHES,
} from '@/lib/artwork-classification';
import { colourExploreHref } from '@/lib/storefront-nav';

export function HomepageShadeSwatches() {
  return (
    <section
      className="home-band"
      aria-labelledby="homepage-shop-by-shade-heading"
      data-testid="homepage-shades"
    >
      <div className="page-shell">
        <Reveal stagger={2}>
          <HomepageSectionHeading
            kick="Begin with colour"
            title="Shop by shade"
            titleId="homepage-shop-by-shade-heading"
            description="Match a palette you already love."
          />
          <div className="home-shade-grid">
            {ARTWORK_COLOUR_IDS.map((id) => {
              const label = ARTWORK_COLOUR_LABELS[id];
              return (
                <Link
                  key={id}
                  href={colourExploreHref(id)}
                  className="home-shade-swatch"
                  aria-label={`Shop ${label} artworks`}
                >
                  <i style={{ background: ARTWORK_COLOUR_SWATCHES[id] }} aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
