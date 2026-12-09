import Link from 'next/link';
import { HomepageSectionHeading } from '@/components/homepage-section-heading';
import { categoryExploreHref } from '@/lib/storefront-nav';

export function HomepageCategoryTiles({ categories }) {
  const items = Array.isArray(categories) ? categories.filter((category) => category?.id && category?.name) : [];
  if (items.length === 0) {
    return null;
  }

  return (
    <section className="home-band home-band-soft" aria-labelledby="homepage-artform-heading">
      <div className="page-shell">
        <HomepageSectionHeading
          kick="Published categories"
          title="Explore by artform"
          titleId="homepage-artform-heading"
          href="/explore"
          linkLabel="All works"
        />
        <div className="home-category-grid">
          {items.map((category, index) => (
            <Link
              key={category.id}
              href={categoryExploreHref(category.id)}
              className="home-category-tile"
            >
              <p className="home-kick">{String(index + 1).padStart(2, '0')}</p>
              <h3 className="font-display">{category.name}</h3>
              {category.description ? (
                <p>{category.description}</p>
              ) : (
                <p>Open this series in Explore.</p>
              )}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
