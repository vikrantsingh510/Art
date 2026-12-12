import { ArtworkCardView } from './artwork-card-view';

export function MatchRoomRecommendationCard({ artwork }) {
  if (!artwork?.id) {
    return null;
  }

  return (
    <ArtworkCardView
      artwork={artwork}
      showFavourite={false}
      testId="match-room-artwork-card"
    />
  );
}
