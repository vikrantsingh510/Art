import Link from 'next/link';
import { HomepageSectionHeading } from '@/components/homepage-section-heading';
import { PRICE_BANDS, priceBandHref } from '@/lib/storefront-nav';

export function HomepageBudgetBands() {
  return (
    <section className="home-band" aria-labelledby="homepage-budget-heading">
      <div className="page-shell">
        <HomepageSectionHeading
          kick="Begin with a range"
          title="Shop by budget"
          titleId="homepage-budget-heading"
          description="Open Explore with the catalogue’s existing price bands."
        />
        <div className="home-budget-grid">
          {PRICE_BANDS.map((band) => (
            <Link key={band.label} href={priceBandHref(band)} className="home-budget-tile">
              <span className="home-budget-kicker">Originals</span>
              <b className="font-display">{band.label}</b>
              <span className="home-hd-link">Explore</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
