'use client';

import { useEffect, useState } from 'react';
import { artworkOriginalImageUrl } from './media';
import { requestOriginalImage } from './artwork-zoom';

export function useArtworkOriginalUrl(artwork, image, enabled) {
  const url = enabled ? artworkOriginalImageUrl(artwork, image) : null;
  const [loaded, setLoaded] = useState(null);

  useEffect(() => {
    if (!url) {
      return undefined;
    }

    let cancelled = false;
    requestOriginalImage(url).then((result) => {
      if (!cancelled) {
        setLoaded(result);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!url) {
    return null;
  }
  return loaded === url ? loaded : null;
}
