'use client';

import { useEffect, useState } from 'react';
import { createBrowserArtApi } from '@/lib/browser-api';
import { ApiClientError } from '@/lib/api-client';
import {
  MATCH_ROOM_RECOMMENDATION_LIMIT,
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
  allArtworks,
  emptyTitle,
  emptyDescription,
  expandLabel,
  collapseLabel,
}) {
  const [expanded, setExpanded] = useState(false);
  const fullList = Array.isArray(allArtworks) && allArtworks.length > 0 ? allArtworks : artworks;
  const visible = expanded ? fullList : artworks;
  const extraCount = Math.max(0, fullList.length - MATCH_ROOM_RECOMMENDATION_LIMIT);

  return (
    <section className="match-room-recs-group" data-testid={testId} aria-labelledby={`${testId}-heading`}>
      <h2 id={`${testId}-heading`} className="font-display text-2xl">{heading}</h2>
      <p className="mt-2 text-sm text-on-surface-variant">{supporting}</p>
      {visible.length > 0 ? (
        <div className="artwork-listing-grid mt-8">
          {visible.map((artwork) => (
            <MatchRoomRecommendationCard key={artwork.id} artwork={artwork} />
          ))}
        </div>
      ) : (
        <div className="mt-6" data-testid={`${testId}-empty`}>
          <p className="font-display text-xl italic text-ink">{emptyTitle}</p>
          <p className="mt-2 text-sm text-on-surface-variant">{emptyDescription}</p>
        </div>
      )}
      {extraCount > 0 ? (
        <button
          className="btn-secondary mt-8"
          type="button"
          data-testid={`${testId}-explore`}
          aria-expanded={expanded}
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? collapseLabel : expandLabel}
        </button>
      ) : null}
    </section>
  );
}

export function MatchRoomRecommendations({
  categories = [],
  detectionPending = false,
  listArtworks,
} = {}) {
  const [catalogue, setCatalogue] = useState([]);
  const [catalogueTruncated, setCatalogueTruncated] = useState(false);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [catalogueError, setCatalogueError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const paletteKey = canonicalKey(categories);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function loadCatalogue() {
      try {
        const fetchPage = listArtworks || (async (query, options) => {
          const client = await createBrowserArtApi();
          return client.listArtworks(query, options);
        });
        const loaded = await loadMatchRoomCatalogue(fetchPage, { signal: controller.signal });
        if (cancelled) {
          return;
        }
        setCatalogue(loaded.items);
        setCatalogueTruncated(Boolean(loaded.truncated));
        setCatalogueError('');
      } catch (caught) {
        if (cancelled || caught?.aborted) {
          return;
        }
        setCatalogue([]);
        setCatalogueTruncated(false);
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
    catalogueTruncated,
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
        <div data-testid="match-room-recs-updating" aria-live="polite">
          <InlineLoader label="Updating recommendations…" />
        </div>
      ) : null}
      {view.kind === 'ready' ? (
        <>
          {view.truncated ? (
            <p className="text-sm text-on-surface-variant mb-8" data-testid="match-room-catalogue-truncated">
              Suggestions are drawn from the first 2,000 published works currently available to browse.
            </p>
          ) : null}
          <RecommendationGroup
            key={`harmonise-${paletteKey}`}
            testId="match-room-harmonise"
            heading="Harmonise with your space"
            supporting="Artworks that echo the colours in your room."
            artworks={view.harmonise}
            allArtworks={view.harmoniseAll}
            emptyTitle="No works currently match this palette"
            emptyDescription="No tagged artworks currently match the room palette."
            expandLabel="Explore all Harmonise artworks"
            collapseLabel="Show fewer Harmonise artworks"
          />
          <RecommendationGroup
            key={`contrast-${paletteKey}`}
            testId="match-room-contrast"
            heading="Make a statement"
            supporting="Artworks that bring a contrasting accent to your space."
            artworks={view.contrast}
            allArtworks={view.contrastAll}
            emptyTitle="No contrasting works for this palette"
            emptyDescription="No tagged artworks currently offer a contrasting accent for this room."
            expandLabel="Explore all Statement Contrast artworks"
            collapseLabel="Show fewer Statement Contrast artworks"
          />
        </>
      ) : null}
    </div>
  );
}

function canonicalKey(categories) {
  return (Array.isArray(categories) ? categories : []).join('|');
}
