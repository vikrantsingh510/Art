import { loadArtworkFavouriteSaved } from '@/lib/gallery-entity-loaders';
import { ArtworkCardView } from './artwork-card-view';

export async function ArtworkCard({
  artwork,
  showFavourite = true,
  fit = 'stage',
  className = '',
  sizes,
}) {
  const saved = showFavourite ? await loadArtworkFavouriteSaved(artwork.id) : false;

  return (
    <ArtworkCardView
      artwork={artwork}
      showFavourite={showFavourite}
      saved={saved}
      fit={fit}
      className={className}
      sizes={sizes}
    />
  );
}
