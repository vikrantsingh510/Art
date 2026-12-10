import Link from 'next/link';
import { formatInrFromPaise } from '@/lib/money';
import { ArtworkImage } from './artwork-image';

export function MatchRoomRecommendationCard({ artwork }) {
  if (!artwork?.id) {
    return null;
  }

  const href = `/artwork/${artwork.id}`;
  const price = Number.isFinite(Number(artwork.pricePaise))
    ? formatInrFromPaise(artwork.pricePaise)
    : null;

  return (
    <article className="space-y-4" data-testid="match-room-artwork-card">
      <div className="artwork-card-media relative">
        <Link href={href} className="block">
          <ArtworkImage artwork={artwork} fit="physical" hover={false} />
        </Link>
      </div>
      <div className="space-y-2">
        <h3 className="font-display text-[22px] italic leading-8">
          <Link href={href}>{artwork.title}</Link>
        </h3>
        {artwork.artistName ? (
          <p className="text-[15px] text-on-surface-variant">{artwork.artistName}</p>
        ) : null}
        {price ? <p className="text-[15px] text-ink">{price}</p> : null}
      </div>
    </article>
  );
}
