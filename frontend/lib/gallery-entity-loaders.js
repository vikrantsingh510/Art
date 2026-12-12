import { cache } from 'react';
import { api } from './api';
import { emptyPublicHomepageFaq, resolveHomepageFaq } from './homepage-faq';
import { resolveHomepageHero } from './homepage-hero';
import { isArtDnaAvailable } from './art-dna';
import { isCommissionAvailable } from './commission-an-artist';
import { isLiveStudioViewingOffered, VIEWING_MODES } from './live-studio-viewing';
import { getAccessToken } from './session';
import { EMPTY_SITE_SETTINGS, resolveSiteSettings } from './site-settings';
import { selectRelatedArtworks, pdpArtformSlug } from './artwork-pdp';
import { asEntityList } from './storefront-nav';
import { isArtworkInWishlist } from './wishlist-favourite';

/**
 * Request-scoped entity loaders. React.cache deduplicates generateMetadata
 * and page rendering within a single request. It does not cache across requests.
 */
export const loadArtworkById = cache(async function loadArtworkById(id) {
  const token = await getAccessToken();
  return api.getArtwork(id, { token });
});

export const loadMasterpieceStory = cache(async function loadMasterpieceStory(id) {
  return api.getArtworkMasterpieceStory(id);
});

export const loadArtistBySlug = cache(async function loadArtistBySlug(slug) {
  return api.getArtist(slug);
});

export const loadCollectionById = cache(async function loadCollectionById(id) {
  return api.getCollection(id);
});

export const loadBlogBySlug = cache(async function loadBlogBySlug(slug) {
  return api.getBlog(slug);
});

export const loadCart = cache(async function loadCart() {
  const token = await getAccessToken();
  if (!token) {
    return { id: null, items: [], count: 0 };
  }
  return api.getCart({ token });
});

export const loadWishlist = cache(async function loadWishlist() {
  const token = await getAccessToken();
  if (!token) {
    return { id: null, items: [], count: 0 };
  }
  return api.getWishlist({ token });
});

export const loadRelatedArtworks = cache(async function loadRelatedArtworks(artwork) {
  if (!artwork?.id) {
    return [];
  }
  const artform = pdpArtformSlug(artwork);
  try {
    const data = await api.listArtworks({
      artform: artform || undefined,
      limit: 12,
    });
    const selected = selectRelatedArtworks(artwork, data?.items);
    if (selected.length > 0 || !artform) {
      return selected;
    }
    const fallback = await api.listArtworks({ limit: 12 });
    return selectRelatedArtworks(artwork, fallback?.items);
  } catch {
    return [];
  }
});

export async function loadArtworkFavouriteSaved(artworkId) {
  try {
    const wishlist = await loadWishlist();
    return isArtworkInWishlist(wishlist, artworkId);
  } catch {
    return false;
  }
}

export const loadWhatsappEnquiry = cache(async function loadWhatsappEnquiry() {
  try {
    const enquiry = await api.getWhatsappEnquiry();
    if (enquiry && typeof enquiry === 'object') {
      return enquiry;
    }
    return { enabled: false };
  } catch {
    return { enabled: false };
  }
});

export const loadHomepageHero = cache(async function loadHomepageHero() {
  try {
    const hero = await api.getHomepageHero();
    if (hero && typeof hero === 'object') {
      return resolveHomepageHero(hero);
    }
    return resolveHomepageHero(null);
  } catch {
    return resolveHomepageHero(null);
  }
});

export const loadHomepageFeaturedArtist = cache(async function loadHomepageFeaturedArtist() {
  try {
    const data = await api.getHomepageFeaturedArtist();
    return data?.artist || null;
  } catch {
    return null;
  }
});

export const loadHomepageFaq = cache(async function loadHomepageFaq() {
  try {
    const data = await api.getHomepageFaq();
    return resolveHomepageFaq(data);
  } catch {
    return emptyPublicHomepageFaq();
  }
});

export const loadSiteSettings = cache(async function loadSiteSettings() {
  try {
    const settings = await api.getSiteSettings();
    return resolveSiteSettings(settings);
  } catch {
    return resolveSiteSettings(EMPTY_SITE_SETTINGS);
  }
});

/**
 * Homepage-only: whether any viewing mode has salon hours configured.
 * Uses the public availability API (hoursConfigured, not slot lists as the gate).
 * Fail closed on errors so a missing API never invents availability.
 */
export const loadLiveStudioViewingOffered = cache(async function loadLiveStudioViewingOffered() {
  const payloads = await Promise.all(VIEWING_MODES.map(async (mode) => {
    try {
      return await api.getViewingAvailability({ mode: mode.id, days: 14 });
    } catch {
      return null;
    }
  }));
  return isLiveStudioViewingOffered(payloads);
});

export const loadCommissionAvailable = cache(async function loadCommissionAvailable() {
  try {
    const options = await api.getCommissionOptions();
    return isCommissionAvailable(options);
  } catch {
    return false;
  }
});

export const loadArtDnaAvailable = cache(async function loadArtDnaAvailable() {
  try {
    const deck = await api.getArtDnaDeck();
    return isArtDnaAvailable(deck);
  } catch {
    return false;
  }
});

export const loadStorefrontNav = cache(async function loadStorefrontNav() {
  try {
    const [categories, collections, artistList] = await Promise.all([
      api.listCategories().catch(() => []),
      api.listCollections().catch(() => []),
      api.listArtists({ limit: 8 }).catch(() => ({ items: [] })),
    ]);
    return {
      categories: asEntityList(categories),
      collections: asEntityList(collections),
      artists: asEntityList(artistList),
    };
  } catch {
    return { categories: [], collections: [], artists: [] };
  }
});
