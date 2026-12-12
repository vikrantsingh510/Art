import Link from 'next/link';
import { masterpieceStoryHref } from '@/lib/masterpiece-story';

export function MasterpieceStoryLauncher({ artwork, className }) {
  if (!artwork?.id || artwork.masterpieceStoryAvailable !== true) {
    return null;
  }
  return (
    <Link
      href={masterpieceStoryHref(artwork.id)}
      className={className || 'btn-secondary w-full'}
      data-testid="masterpiece-story-launcher"
    >
      Inside a masterpiece
    </Link>
  );
}
