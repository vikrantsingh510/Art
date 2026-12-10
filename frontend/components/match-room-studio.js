'use client';

import { useEffect, useState } from 'react';
import { createMatchRoomColourSession } from '@/lib/match-room-colour';
import { matchRoomActiveCategories } from '@/lib/match-room-recommendations';
import { MatchRoomColourDetector } from './match-room-colour-detector';
import { MatchRoomRecommendations } from './match-room-recommendations';

export function MatchRoomStudio({ listArtworks, ...detectorOptions } = {}) {
  const [session] = useState(() => createMatchRoomColourSession(detectorOptions));
  const [view, setView] = useState(() => session.getState());

  useEffect(() => {
    const unsubscribe = session.subscribe(setView);
    return () => {
      unsubscribe();
      session.dispose();
    };
  }, [session]);

  return (
    <div data-testid="match-room-studio">
      <MatchRoomColourDetector session={session} />
      <div className="mt-12">
        <MatchRoomRecommendations
          categories={matchRoomActiveCategories(view)}
          detectionPending={view.loading}
          listArtworks={listArtworks}
        />
      </div>
    </div>
  );
}
