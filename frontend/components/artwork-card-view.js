import Link from 'next/link';
import { formatDimensions, listingAvailabilityLabel } from '@/lib/format';
import { formatInrFromPaise } from '@/lib/money';
import { ArtworkFavouriteButton } from './artwork-favourite-button';
import { ArtworkImage } from './artwork-image';

export function ArtworkCardView({
  artwork,
  showFavourite = true,
  saved = false,
  fit = 'stage',
  className = '',
  sizes,
  testId,
}) {
  const articleClass = ['artwork-card space-y-4 min-w-0', className].filter(Boolean).join(' ');
  const status = listingAvailabilityLabel(artwork);
  const artistName = typeof artwork?.artistName === 'string' ? artwork.artistName.trim() : '';
  const meta = [artwork?.medium, formatDimensions(artwork)].filter(Boolean).join(' · ');

  return (
    <article className={articleClass} data-testid={testId}>
      <div className="artwork-card-media relative">
        <Link href={`/artwork/${artwork.id}`} className="block">
          <ArtworkImage artwork={artwork} fit={fit} hover={false} sizes={sizes} />
        </Link>
        {showFavourite ? (
          <ArtworkFavouriteButton artworkId={artwork.id} saved={saved} />
        ) : null}
      </div>
      <div className="artwork-card-copy space-y-2">
        {status ? <p className="label-sm text-patina">{status}</p> : null}
        <h3 className="font-display text-[20px] leading-7 line-clamp-2">
          <Link href={`/artwork/${artwork.id}`}>{artwork.title}</Link>
        </h3>
        {artistName ? (
          <p className="text-[14px] leading-5 text-on-surface-variant">{artistName}</p>
        ) : null}
        {meta ? (
          <p className="label-sm text-patina line-clamp-1">{meta}</p>
        ) : null}
        <p className="artwork-card-price text-[16px] font-medium leading-6 text-ink whitespace-nowrap">
          {formatInrFromPaise(artwork.pricePaise)}
        </p>
      </div>
    </article>
  );
}
