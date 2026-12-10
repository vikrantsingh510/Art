import { and, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { db } from '../config/database.js';
import { artists, artworkImages, artworks, blogs, categories } from '../db/schema/index.js';
import { sortArtworkImages } from '../lib/artwork-images.js';

export const SEARCH_LIMITS = {
  artworks: 6,
  artists: 4,
  articles: 3,
  artforms: 4,
};

export function escapeIlike(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_');
}

function containsIlike(column, query) {
  const pattern = `%${escapeIlike(query)}%`;
  return sql`${column} ILIKE ${pattern} ESCAPE ${'\\'}`;
}

function emptyPayload(query) {
  return {
    query,
    artworks: [],
    artists: [],
    articles: [],
    artforms: [],
  };
}

function pickPrimaryImage(images) {
  const sorted = sortArtworkImages(images);
  return sorted.find((image) => image.isPrimary) || sorted[0] || null;
}

function mapArtworkHit(row, image) {
  return {
    id: row.id,
    title: row.title,
    artistName: row.artistName,
    pricePaise: row.pricePaise,
    currency: row.currency,
    imagePath: image?.storagePath || null,
    imageAlt: image?.altText || row.title,
    href: `/artwork/${row.id}`,
  };
}

function mapArtistHit(row) {
  const speciality = row.artisticStyle || row.medium || row.location || null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    speciality,
    imagePath: row.profileImagePath || null,
    imageAlt: row.profileImageAlt || row.name,
    href: `/artists/${row.slug}`,
  };
}

function mapArticleHit(row) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt || null,
    imagePath: row.coverImagePath || null,
    imageAlt: row.coverAltText || row.title,
    href: `/journal/${row.slug}`,
  };
}

function mapArtformHit(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || null,
    href: `/explore?categoryId=${encodeURIComponent(row.id)}`,
  };
}

async function searchArtworks(query) {
  const rows = await db
    .select({
      id: artworks.id,
      title: artworks.title,
      artistName: artworks.artistName,
      pricePaise: artworks.pricePaise,
      currency: artworks.currency,
    })
    .from(artworks)
    .where(and(
      eq(artworks.status, 'published'),
      or(
        containsIlike(artworks.title, query),
        containsIlike(artworks.artistName, query),
        containsIlike(artworks.description, query),
        containsIlike(artworks.medium, query),
        containsIlike(artworks.technique, query),
      ),
    ))
    .orderBy(desc(artworks.isFeatured), desc(artworks.updatedAt))
    .limit(SEARCH_LIMITS.artworks);

  if (rows.length === 0) {
    return [];
  }

  const images = await db
    .select({
      id: artworkImages.id,
      artworkId: artworkImages.artworkId,
      storagePath: artworkImages.storagePath,
      altText: artworkImages.altText,
      isPrimary: artworkImages.isPrimary,
      displayOrder: artworkImages.displayOrder,
    })
    .from(artworkImages)
    .where(inArray(artworkImages.artworkId, rows.map((row) => row.id)));

  const imagesByArtwork = new Map();
  images.forEach((image) => {
    const list = imagesByArtwork.get(image.artworkId) || [];
    list.push(image);
    imagesByArtwork.set(image.artworkId, list);
  });

  return rows.map((row) => mapArtworkHit(row, pickPrimaryImage(imagesByArtwork.get(row.id) || [])));
}

async function searchArtists(query) {
  const rows = await db
    .select({
      id: artists.id,
      name: artists.name,
      slug: artists.slug,
      artisticStyle: artists.artisticStyle,
      medium: artists.medium,
      location: artists.location,
      profileImagePath: artists.profileImagePath,
      profileImageAlt: artists.profileImageAlt,
    })
    .from(artists)
    .where(and(
      eq(artists.status, 'published'),
      or(
        containsIlike(artists.name, query),
        containsIlike(artists.artisticStyle, query),
        containsIlike(artists.medium, query),
        containsIlike(artists.location, query),
        containsIlike(artists.shortBio, query),
      ),
    ))
    .orderBy(desc(artists.publishedAt), desc(artists.updatedAt))
    .limit(SEARCH_LIMITS.artists);

  return rows.map(mapArtistHit);
}

async function searchArticles(query) {
  const rows = await db
    .select({
      id: blogs.id,
      title: blogs.title,
      slug: blogs.slug,
      excerpt: blogs.excerpt,
      coverImagePath: blogs.coverImagePath,
      coverAltText: blogs.coverAltText,
    })
    .from(blogs)
    .where(and(
      eq(blogs.status, 'published'),
      or(
        containsIlike(blogs.title, query),
        containsIlike(blogs.excerpt, query),
      ),
    ))
    .orderBy(desc(blogs.publishedAt), desc(blogs.updatedAt))
    .limit(SEARCH_LIMITS.articles);

  return rows.map(mapArticleHit);
}

async function searchArtforms(query) {
  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
    })
    .from(categories)
    .where(and(
      eq(categories.isActive, true),
      or(
        containsIlike(categories.name, query),
        containsIlike(categories.description, query),
      ),
    ))
    .orderBy(desc(categories.updatedAt))
    .limit(SEARCH_LIMITS.artforms);

  return rows.map(mapArtformHit);
}

export async function searchStorefront(query) {
  const q = String(query || '').trim();
  if (!q) {
    return emptyPayload('');
  }

  const [artworkHits, artistHits, articleHits, artformHits] = await Promise.all([
    searchArtworks(q),
    searchArtists(q),
    searchArticles(q),
    searchArtforms(q),
  ]);

  return {
    query: q,
    artworks: artworkHits,
    artists: artistHits,
    articles: articleHits,
    artforms: artformHits,
  };
}

export default {
  SEARCH_LIMITS,
  escapeIlike,
  searchStorefront,
};
