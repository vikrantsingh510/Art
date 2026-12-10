'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { createBrowserArtApi } from '@/lib/browser-api';
import { artworkDisplayPath, publicStorageUrl } from '@/lib/media';
import { formatInrFromPaise } from '@/lib/money';
import {
  SEARCH_DEBOUNCE_MS,
  SEARCH_GROUP_ORDER,
  closeSearchOverlay,
  createLiveSearch,
  emptySearchPayload,
  flattenSearchHits,
  getSearchOverlay,
  getSearchOverlayServer,
  restoreSearchTriggerFocus,
  searchExploreHref,
  searchHitKey,
  setSearchOverlayQuery,
  subscribeSearchOverlay,
} from '@/lib/storefront-search';
import { IconClose, IconSearch } from './icons';

const GROUP_LABELS = {
  artists: 'Artists',
  artworks: 'Artworks',
  articles: 'Journal',
  artforms: 'Artforms',
};

function overlaySubscribe(listener) {
  return subscribeSearchOverlay(listener);
}

function resultImageUrl(path, { circular = false } = {}) {
  if (!path) {
    return null;
  }
  if (circular) {
    return publicStorageUrl(path);
  }
  return artworkDisplayPath(path) || publicStorageUrl(path);
}

function resultSubtitle(hit) {
  if (hit.type === 'artists') {
    return hit.speciality ? `Artist · ${hit.speciality}` : 'Artist';
  }
  if (hit.type === 'artworks') {
    const price = formatInrFromPaise(hit.pricePaise);
    return hit.artistName ? `${hit.artistName} · ${price}` : price;
  }
  if (hit.type === 'articles') {
    return hit.excerpt || 'Journal';
  }
  return hit.description || 'Artform';
}

function ResultThumb({ hit }) {
  const circular = hit.type === 'artists';
  const src = resultImageUrl(hit.imagePath, { circular });
  const className = circular ? 'site-search-thumb is-round' : 'site-search-thumb';
  if (!src) {
    const mark = (hit.title || hit.name || '?').slice(0, 1);
    return <span className={`${className} is-fallback`}>{mark}</span>;
  }
  return (
    // Catalogue thumbs are local storage paths or public URLs.
    // eslint-disable-next-line @next/next/no-img-element
    <img className={className} src={src} alt="" />
  );
}

export function StorefrontSearchModal() {
  const overlay = useSyncExternalStore(overlaySubscribe, getSearchOverlay, getSearchOverlayServer);
  const router = useRouter();
  const inputRef = useRef(null);
  const dialogRef = useRef(null);
  const headingId = useId();
  const listId = useId();
  const [payload, setPayload] = useState(() => emptySearchPayload());
  const [status, setStatus] = useState('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);

  const hits = useMemo(() => flattenSearchHits(payload), [payload]);
  const query = overlay.query;
  const open = overlay.open;

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());

    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    let apiPromise;
    const live = createLiveSearch({
      delayMs: SEARCH_DEBOUNCE_MS,
      search: async (nextQuery, { signal } = {}) => {
        apiPromise = apiPromise || createBrowserArtApi();
        const api = await apiPromise;
        return api.search({ q: nextQuery }, { signal });
      },
      onIdle: () => {
        setPayload(emptySearchPayload());
        setStatus('idle');
        setErrorMessage('');
        setActiveIndex(-1);
      },
      onLoading: (nextQuery) => {
        setPayload(emptySearchPayload(nextQuery));
        setStatus('loading');
        setErrorMessage('');
        setActiveIndex(-1);
      },
      onResult: (data) => {
        setPayload({
          ...emptySearchPayload(data?.query || ''),
          ...data,
        });
        setStatus('ready');
        setActiveIndex(-1);
      },
      onError: (error) => {
        setStatus('error');
        setErrorMessage(error?.message || 'Search could not be completed.');
      },
    });

    live.run(query);
    return () => live.dispose();
  }, [open, query]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeSearchOverlay();
        restoreSearchTriggerFocus();
        return;
      }

      if (event.key === 'Tab') {
        const root = dialogRef.current;
        if (!root) {
          return;
        }
        const focusable = [...root.querySelectorAll('a[href], button:not([disabled]), input')];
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
        return;
      }

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (hits.length === 0) {
          return;
        }
        event.preventDefault();
        setActiveIndex((current) => {
          if (event.key === 'ArrowDown') {
            return current < hits.length - 1 ? current + 1 : 0;
          }
          return current > 0 ? current - 1 : hits.length - 1;
        });
        return;
      }

      if (event.key === 'Enter') {
        if (activeIndex >= 0 && hits[activeIndex]) {
          event.preventDefault();
          closeSearchOverlay();
          router.push(hits[activeIndex].href);
        }
      }
    }

    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, hits, activeIndex, router]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const activeHit = activeIndex >= 0 ? hits[activeIndex] : null;
  const trimmed = query.trim();
  const showEmpty = status === 'ready' && hits.length === 0;
  const showHint = status === 'idle' && trimmed.length < 2;

  function close() {
    if (!getSearchOverlay().open) {
      return;
    }
    closeSearchOverlay();
    window.setTimeout(() => restoreSearchTriggerFocus(), 0);
  }

  function onCloseEvent(event) {
    event.preventDefault();
    event.stopPropagation();
    close();
  }

  return createPortal(
    <div
      className="site-search-panel"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          close();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="site-search-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        aria-busy={status === 'loading'}
      >
        <div className="site-search-dialog-head">
          <h3 id={headingId} className="serif site-search-heading">Search</h3>
          <button
            type="button"
            className="site-icon-btn site-search-close"
            aria-label="Close search"
            onPointerDown={onCloseEvent}
            onMouseDown={onCloseEvent}
            onClick={onCloseEvent}
          >
            <IconClose />
          </button>
        </div>
        <form
          className="site-search-live"
          role="search"
          action="/explore"
          onSubmit={(event) => {
            if (activeHit) {
              event.preventDefault();
              closeSearchOverlay();
              router.push(activeHit.href);
              return;
            }
            closeSearchOverlay();
          }}
        >
          <label className="site-search-live-field">
            <IconSearch />
            <span className="sr-only">Search artworks, artists, artforms</span>
            <input
              ref={inputRef}
              className="site-search-live-input"
              type="search"
              name="q"
              value={query}
              placeholder="Artworks, artists, artforms"
              autoComplete="off"
              autoCorrect="off"
              spellCheck="false"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={activeHit ? searchHitKey(activeHit) : undefined}
              onChange={(event) => setSearchOverlayQuery(event.target.value)}
            />
            {query ? (
              <button
                type="button"
                className="site-search-clear"
                aria-label="Clear search"
                onClick={() => {
                  setSearchOverlayQuery('');
                  inputRef.current?.focus();
                }}
              >
                Clear
              </button>
            ) : null}
          </label>
        </form>
        <div id={listId} className="site-search-results" role="listbox" aria-label="Search results">
          {status === 'loading' ? <p className="site-search-status">Searching…</p> : null}
          {status === 'error' ? <p className="site-search-status is-error">{errorMessage}</p> : null}
          {showHint ? (
            <p className="site-search-status">Start typing to search artists, artworks, journal and artforms.</p>
          ) : null}
          {showEmpty ? (
            <p className="site-search-status">No results. Try a title, artist or artform.</p>
          ) : null}
          {status === 'ready'
            ? SEARCH_GROUP_ORDER.map((type) => {
              const items = payload[type] || [];
              if (items.length === 0) {
                return null;
              }
              return (
                <section key={type} className="site-search-group">
                  <h4 className="site-search-group-label">{GROUP_LABELS[type]}</h4>
                  {items.map((item) => {
                    const hit = { type, ...item };
                    const selected = activeHit ? searchHitKey(activeHit) === searchHitKey(hit) : false;
                    return (
                      <Link
                        key={searchHitKey(hit)}
                        id={searchHitKey(hit)}
                        href={hit.href}
                        role="option"
                        aria-selected={selected}
                        className={`site-search-hit${selected ? ' is-active' : ''}`}
                        onMouseEnter={() => setActiveIndex(hits.findIndex((entry) => searchHitKey(entry) === searchHitKey(hit)))}
                        onClick={(event) => {
                          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                            closeSearchOverlay();
                            return;
                          }
                          event.preventDefault();
                          closeSearchOverlay();
                          router.push(hit.href);
                        }}
                      >
                        <ResultThumb hit={hit} />
                        <span>
                          <b>{hit.title || hit.name}</b>
                          <br />
                          <span className="sm mute">{resultSubtitle(hit)}</span>
                        </span>
                      </Link>
                    );
                  })}
                </section>
              );
            })
            : null}
          {trimmed ? (
            <Link
              className="site-search-more"
              href={searchExploreHref(trimmed)}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                  closeSearchOverlay();
                  return;
                }
                event.preventDefault();
                const href = searchExploreHref(trimmed);
                closeSearchOverlay();
                router.push(href);
              }}
            >
              Search the shop for “{trimmed}”
            </Link>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
