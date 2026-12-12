'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArtworkCardView } from '@/components/artwork-card-view';
import { IconClose } from '@/components/icons';
import { EmptyState, ErrorState } from '@/components/states';
import { Button, Notice } from '@/components/ui';
import { InlineLoader } from '@/components/loading';
import { ApiClientError } from '@/lib/api-client';
import {
  ART_FINDER_CONTACT_HREF,
  applyArtFinderAnswer,
  artFinderFallbackListQuery,
  artFinderProgressLabel,
  artFinderQuestion,
  artFinderShowsResults,
  buildArtFinderCuratorMessage,
  clearArtFinderSession,
  createArtFinderSession,
  getArtFinderBudgetOption,
  getArtFinderMoodOption,
  getArtFinderRoomOption,
  goBackArtFinder,
  rankArtFinderResults,
  readArtFinderSession,
  resetArtFinderSession,
  resolveArtFinderCuratorAction,
  writeArtFinderSession,
} from '@/lib/art-finder';
import { createBrowserArtApi } from '@/lib/browser-api';
import { pendingButtonProps } from '@/lib/pending-action';

const FOCUSABLE = 'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function ArtFinderModal({
  open,
  onClose,
  listArtworks,
  getWhatsappEnquiry,
}) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const headingRef = useRef(null);
  const previousStepRef = useRef(null);
  const titleId = useId();
  const [session, setSession] = useState(createArtFinderSession);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);
  const [artworks, setArtworks] = useState([]);
  const [fallback, setFallback] = useState(false);
  const [disclosure, setDisclosure] = useState('');
  const [enquiry, setEnquiry] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);
  const hydratedRef = useRef(false);

  const showsResults = artFinderShowsResults(session);
  const question = artFinderQuestion(session);
  const selectedId = question ? session.answers[question.id] : null;
  const loadingResults = showsResults && status === 'loading';

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') {
        return;
      }
      const root = dialogRef.current;
      if (!root) {
        return;
      }
      const focusable = [...root.querySelectorAll(FOCUSABLE)];
      if (focusable.length === 0) {
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !showsResults) {
      return undefined;
    }

    const query = artFinderFallbackListQuery();
    const controller = new AbortController();
    let cancelled = false;

    async function load() {
      try {
        const client = (listArtworks && getWhatsappEnquiry)
          ? { listArtworks, getWhatsappEnquiry }
          : await createBrowserArtApi();
        const fetchList = listArtworks || client.listArtworks;
        const fetchEnquiry = getWhatsappEnquiry || client.getWhatsappEnquiry;
        const [data, nextEnquiry] = await Promise.all([
          fetchList(query, { signal: controller.signal }),
          fetchEnquiry({ signal: controller.signal }).catch(() => null),
        ]);
        if (cancelled) {
          return;
        }
        const ranked = rankArtFinderResults(data?.items, session.answers);
        setArtworks(ranked.artworks);
        setFallback(ranked.fallback);
        setDisclosure(ranked.disclosure);
        setEnquiry(nextEnquiry);
        setStatus('ready');
      } catch (caught) {
        if (cancelled || caught?.aborted) {
          return;
        }
        setArtworks([]);
        setError(caught instanceof ApiClientError ? caught : new ApiClientError(caught.message));
        setStatus('error');
      }
    }

    load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [
    open,
    showsResults,
    session.answers,
    reloadToken,
    listArtworks,
    getWhatsappEnquiry,
  ]);

  useEffect(() => {
    if (!open) {
      hydratedRef.current = false;
      return undefined;
    }
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) {
        return;
      }
      setSession(readArtFinderSession(window.localStorage));
      hydratedRef.current = true;
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !hydratedRef.current) {
      return;
    }
    writeArtFinderSession(window.localStorage, session);
  }, [open, session]);

  useEffect(() => {
    if (!open) {
      previousStepRef.current = null;
      return;
    }
    if (previousStepRef.current === null) {
      previousStepRef.current = session.stepIndex;
      return;
    }
    if (previousStepRef.current !== session.stepIndex) {
      previousStepRef.current = session.stepIndex;
      headingRef.current?.focus();
    }
  }, [open, session.stepIndex]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  function startAgain() {
    clearArtFinderSession(window.localStorage);
    setSession(resetArtFinderSession());
    setStatus('idle');
    setError(null);
    setArtworks([]);
    setFallback(false);
    setDisclosure('');
  }

  function goBack() {
    if (loadingResults) {
      return;
    }
    setSession((current) => goBackArtFinder(current));
    setStatus('idle');
    setError(null);
    setArtworks([]);
    setFallback(false);
  }

  function selectOption(optionId) {
    if (loadingResults) {
      return;
    }
    const next = applyArtFinderAnswer(session, optionId);
    if (next === session) {
      return;
    }
    setSession(next);
    if (artFinderShowsResults(next)) {
      setStatus('loading');
      setError(null);
      setArtworks([]);
    }
  }

  const mood = getArtFinderMoodOption(session.answers.mood);
  const room = getArtFinderRoomOption(session.answers.room);
  const budget = getArtFinderBudgetOption(session.answers.budget);
  const curatorMessage = buildArtFinderCuratorMessage({
    moodId: session.answers.mood,
    roomId: session.answers.room,
    budgetId: session.answers.budget,
    artworks,
  });
  const curator = resolveArtFinderCuratorAction({
    enquiry,
    message: curatorMessage,
  });
  const curatorIsExternal = curator.type === 'whatsapp' || curator.type === 'mailto';

  return createPortal(
    <div
      className="art-finder-panel"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="art-finder-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={loadingResults}
        data-testid="art-finder-dialog"
      >
        <div className="art-finder-dialog-head">
          <p className="label-sm text-patina">
            {showsResults ? 'Your Art Finder shortlist' : artFinderProgressLabel(session.stepIndex)}
          </p>
          <button
            ref={closeRef}
            type="button"
            className="site-icon-btn art-finder-close"
            onClick={onClose}
            aria-label="Close"
          >
            <IconClose />
          </button>
        </div>

        {showsResults ? (
          <div className="art-finder-results" data-testid="art-finder-results">
            <h2
              ref={headingRef}
              id={titleId}
              className="font-display text-3xl leading-tight text-ink"
              tabIndex={-1}
            >
              {fallback ? 'A broader shortlist from the collection' : 'Works matched from the live catalogue'}
            </h2>
            <p className="mt-3 text-sm text-on-surface-variant">{disclosure}</p>
            <dl className="art-finder-answers mt-6">
              <div>
                <dt>Mood preference</dt>
                <dd>{mood?.label}</dd>
              </div>
              <div>
                <dt>Room</dt>
                <dd>{room?.label}</dd>
              </div>
              <div>
                <dt>Budget</dt>
                <dd>{budget?.label}</dd>
              </div>
            </dl>

            {status === 'loading' ? (
              <div className="mt-8">
                <InlineLoader label="Loading published works in this budget…" />
              </div>
            ) : null}

            {status === 'error' ? (
              <div className="mt-8" data-testid="art-finder-error">
                <ErrorState error={error} />
                <div className="mt-6">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setStatus('loading');
                      setError(null);
                      setReloadToken((value) => value + 1);
                    }}
                  >
                    Retry
                  </Button>
                </div>
              </div>
            ) : null}

            {status === 'ready' && artworks.length === 0 ? (
              <div className="mt-8" data-testid="art-finder-empty">
                <EmptyState
                  title="No published works match these answers"
                  description="No catalogue records were invented, and unpublished or unavailable lots are not recommended. A curator can still help from the mood, room and budget you chose."
                  action={curatorAction(curator, curatorIsExternal)}
                />
              </div>
            ) : null}

            {status === 'ready' && artworks.length > 0 ? (
              <div className="artwork-listing-grid mt-8" data-testid="art-finder-grid">
                {artworks.map((artwork) => (
                  <ArtworkCardView
                    key={artwork.id}
                    artwork={artwork}
                    showFavourite={false}
                  />
                ))}
              </div>
            ) : null}

            {status === 'ready' && curator.type === 'contact' ? (
              <Notice>
                WhatsApp and email enquiry are unavailable. Keep these answers visible and include them when you write to the salon.
              </Notice>
            ) : null}

            <div className="art-finder-actions">
              <Button type="button" variant="secondary" onClick={goBack} {...pendingButtonProps(loadingResults)}>
                Back
              </Button>
              <Button type="button" variant="secondary" onClick={startAgain} {...pendingButtonProps(loadingResults)}>
                Start again
              </Button>
              {status === 'ready' && artworks.length > 0 ? curatorAction(curator, curatorIsExternal) : null}
            </div>
          </div>
        ) : (
          <div data-testid="art-finder-question">
            <h2
              ref={headingRef}
              id={titleId}
              className="font-display text-3xl leading-tight text-ink"
              tabIndex={-1}
            >
              {question?.prompt}
            </h2>
            <div className="art-finder-options" role="group" aria-labelledby={titleId}>
              {question?.options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`art-finder-option${selectedId === option.id ? ' is-selected' : ''}`}
                  aria-pressed={selectedId === option.id}
                  data-art-finder-option={option.id}
                  onClick={() => selectOption(option.id)}
                  {...pendingButtonProps(loadingResults)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {session.stepIndex > 0 ? (
              <div className="art-finder-actions">
                <Button type="button" variant="secondary" onClick={goBack} data-testid="art-finder-back">
                  Back
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function curatorAction(curator, external) {
  if (curator.type === 'contact') {
    return (
      <Button href={ART_FINDER_CONTACT_HREF}>
        Refine with a curator
      </Button>
    );
  }

  return (
    <a
      className="btn-primary"
      href={curator.href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      Refine with a curator
    </a>
  );
}
