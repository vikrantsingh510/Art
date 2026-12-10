import { canonicalColourId } from './artwork-classification.js';
import { PRICE_BANDS, exploreHref, parseArtformSlugs } from './explore-query.js';

export const STOREFRONT_PRIMARY_LINKS = [
  { href: '/explore', label: 'Shop', panel: 'shop' },
  { href: '/artists', label: 'Artists', panel: 'artists' },
  { href: '/journal', label: 'Journal' },
  { href: '/about', label: 'About' },
];

export const STOREFRONT_NAV_LIMIT = 6;

export function asEntityList(value) {
  if (Array.isArray(value)) {
    return value;
  }
  if (Array.isArray(value?.items)) {
    return value.items;
  }
  return [];
}

export function takeNavEntities(value, limit = STOREFRONT_NAV_LIMIT, requiredKey) {
  return asEntityList(value)
    .filter((item) => item && item.name && (requiredKey ? item[requiredKey] : item.id || item.slug))
    .slice(0, limit);
}

export function featuredExploreHref() {
  return exploreHref({ featured: 'true' });
}

export function categoryExploreHref(categoryId) {
  return exploreHref({ categoryId });
}

export function artformExploreHref(slug) {
  const [parsed] = parseArtformSlugs(slug);
  return parsed ? exploreHref({ artform: parsed }) : '/explore';
}

export function colourExploreHref(id) {
  const parsed = canonicalColourId(id);
  return parsed ? exploreHref({ colour: parsed }) : '/explore';
}

export function priceBandHref(band) {
  return exploreHref({
    minPricePaise: band.minPricePaise,
    maxPricePaise: band.maxPricePaise,
  });
}

export { PRICE_BANDS, exploreHref };
