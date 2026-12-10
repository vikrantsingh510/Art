import { artformDedicatedCoverUrl } from './artform-cover.js';
import { artworkDisplayPath, publicStorageUrl } from './media.js';

export function selectPublicArtforms(items) {
  const list = Array.isArray(items)
    ? items
    : Array.isArray(items?.items)
      ? items.items
      : [];
  const seen = new Set();
  return list.filter((item) => {
    if (!item?.id || !item?.slug || !item?.name) {
      return false;
    }
    const slug = String(item.slug).toLowerCase();
    if (seen.has(item.id) || seen.has(slug)) {
      return false;
    }
    seen.add(item.id);
    seen.add(slug);
    return true;
  });
}

export function artformCoverUrl(artform, options) {
  const dedicatedPath = artform?.coverImagePath;
  if (dedicatedPath) {
    if (/^https?:\/\//i.test(dedicatedPath)) {
      return null;
    }
    return artformDedicatedCoverUrl(dedicatedPath, artform?.updatedAt, options);
  }

  const storagePath = artform?.coverImage?.storagePath;
  if (!storagePath || /^https?:\/\//i.test(storagePath)) {
    return null;
  }
  return artworkDisplayPath(storagePath) || publicStorageUrl(storagePath);
}
