'use client';

import { useEffect, useRef } from 'react';
import {
  SEARCH_MIN_QUERY_LENGTH,
  getSearchOverlay,
  openSearchOverlay,
} from '@/lib/storefront-search';
import { IconSearch } from './icons';
import { StorefrontSearchModal } from './storefront-search-modal';

function isTypingTarget(target) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function openFromControl(event, value) {
  openSearchOverlay(value || '', event.currentTarget);
}

export function HeaderSearch({ variant = 'icon' }) {
  const inlineRef = useRef(null);

  useEffect(() => {
    function onKey(event) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (isTypingTarget(event.target)) {
        return;
      }
      if (getSearchOverlay().open) {
        return;
      }
      event.preventDefault();
      openSearchOverlay('', event.target instanceof HTMLElement ? event.target : null);
    }

    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  if (variant === 'mast') {
    return (
      <form
        action="/explore"
        method="get"
        role="search"
        className="site-search site-search-mast"
        onSubmit={(event) => {
          const value = inlineRef.current?.value || '';
          if (value.trim().length >= SEARCH_MIN_QUERY_LENGTH) {
            event.preventDefault();
            openFromControl(event, value);
          }
        }}
      >
        <label className="site-search-inline">
          <IconSearch />
          <span className="sr-only">Search artworks, artists, artforms</span>
          <input
            ref={inlineRef}
            className="site-search-inline-input"
            type="search"
            name="q"
            placeholder="Search artworks, artists, artforms"
            autoComplete="off"
            aria-label="Search artworks, artists, artforms"
            onFocus={(event) => {
              if (getSearchOverlay().open) {
                return;
              }
              openFromControl(event, event.target.value);
            }}
            onInput={(event) => {
              if (event.target.value.trim().length >= SEARCH_MIN_QUERY_LENGTH) {
                openFromControl(event, event.target.value);
              }
            }}
          />
        </label>
      </form>
    );
  }

  return (
    <div className="site-search">
      <button
        type="button"
        className="site-icon-btn site-search-toggle"
        aria-label="Search"
        aria-haspopup="dialog"
        onClick={(event) => openFromControl(event, '')}
      >
        <IconSearch />
      </button>
      <StorefrontSearchModal />
    </div>
  );
}
