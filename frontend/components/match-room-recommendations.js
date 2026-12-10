'use client';

import { useEffect, useState } from 'react';
import { createBrowserArtApi } from '@/lib/browser-api';
import { ApiClientError } from '@/lib/api-client';
import {
  loadMatchRoomCatalogue,
  matchRoomRecommendationView,
} from '@/lib/match-room-recommendations';
import { Notice } from './ui';
import { InlineLoader } from './loading';
import { MatchRoomRecommendationCard } from './match-room-recommendation-card';

function RecommendationGroup({
  testId,
  heading,
  supporting,
  artworks,
  emptyTitle,
  emptyDescription,
}) {
  return (
    <section className="match-room-recs-group" data-testid={testId} aria-labelledby={`${testId}-heading`}>
      <h2 id={`${testId}-heading`} className="font-display text-2xl">{heading}</h2>
      <p className="mt-2 text-sm text-on-surface-variant">{supporting}</p>
      {artworks.length > 0 ? (
        <div className="explore-grid mt-8">
          {artworks.map((artwork) => (
            <MatchRoomRecommendationCard key={artwork.id} artwork={artwork} />
          ))}
        </div>
      ) : (
        <div className="mt-6" data-testid={`${testId}-empty`}>
          <p className="font-display text-xl italic text-ink">{emptyTitle}</p>
          <p className="mt-2 text-sm text-on-surface-variant">{emptyDescription}</p>
        </div>
      )}
    </section>
  );
}

export function MatchRoomRecommendations({
  categories = [],
  detectionPending = false,
  listArtworks,
} = {}) {
  const [catalogue, setCatalogue] = useState([]);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [catalogueError, setCatalogueError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadCatalogue() {
      try {
        const fetchPage = listArtworks || (async (query, options) => {
          const client = await createBrowserArtApi();
          return client.listArtworks(query, options);
        });
        const items = await loadMatchRoomCatalogue(fetchPage, { signal: controller.signal });
        if (cancelled) {
          return;
        }
        setCatalogue(items);
        setCatalogueError('');
      } catch (caught) {
        if (cancelled || caught?.aborted) {
          return;
        }
        setCatalogue([]);
        setCatalogueError(
          caught instanceof ApiClientError
            ? caught.message
            : 'The collection could not be loaded. Please try again.',
        );
      } finally {
        if (!cancelled) {
          setCatalogueLoading(false);
        }
      }
    }

    loadCatalogue();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [listArtworks, reloadToken]);

  function retryCatalogue() {
    setCatalogueLoading(true);
    setCatalogueError('');
    setReloadToken((token) => token + 1);
  }

  const view = matchRoomRecommendationView({
    catalogue,
    catalogueError,
    catalogueLoading,
    categories,
    detectionPending,
  });

  return (
    <div className="match-room-recs" data-testid="match-room-recommendations">
      {view.kind === 'catalogue-loading' ? (
        <div data-testid="match-room-catalogue-loading">
          <InlineLoader label="Loading the collection…" />
        </div>
      ) : null}
      {view.kind === 'catalogue-error' ? (
        <div data-testid="match-room-catalogue-error">
          <Notice tone="error">{view.message}</Notice>
          <button className="btn-secondary mt-4" type="button" onClick={retryCatalogue}>
            Retry
          </button>
        </div>
      ) : null}
      {view.kind === 'unclassified' ? (
        <div data-testid="match-room-unclassified">
          <p className="font-display text-2xl italic text-ink">Matching artworks will appear as the collection is classified.</p>
          <p className="mt-2 text-sm text-on-surface-variant">
            Works are added to these suggestions once a curator has assigned their colours.
          </p>
        </div>
      ) : null}
      {view.kind === 'updating' ? (
        <div data-testid="match-room-recs-updating">
          <InlineLoader label="Updating recommendations…" />
        </div>
      ) : null}
      {view.kind === 'ready' ? (
        <>
          <RecommendationGroup
            testId="match-room-harmonise"
            heading="Harmonise with your space"
            supporting="Artworks that echo the colours in your room."
            artworks={view.harmonise}
            emptyTitle="No works currently match this palette"
            emptyDescription="No tagged artworks currently match the room palette."
          />
          <RecommendationGroup
            testId="match-room-contrast"
            heading="Make a statement"
            supporting="Artworks that bring a contrasting accent to your space."
            artworks={view.contrast}
            emptyTitle="No contrasting works for this palette"
            emptyDescription="No tagged artworks currently offer a contrasting accent for this room."
          />
        </>
      ) : null}
    </div>
  );
}
