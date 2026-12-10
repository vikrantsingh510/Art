'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { IconClose, IconSearch } from './icons';

function isTypingTarget(target) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function HeaderSearch({ variant = 'icon' }) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);
  const inlineRef = useRef(null);
  const rootRef = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    inputRef.current?.focus();

    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      }
    }

    function onPointer(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  useEffect(() => {
    function onKey(event) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (isTypingTarget(event.target)) {
        return;
      }
      event.preventDefault();
      setOpen(true);
    }

    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  if (variant === 'mast') {
    return (
      <form action="/explore" method="get" role="search" className="site-search site-search-mast">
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
          />
        </label>
      </form>
    );
  }

  return (
    <div className="site-search" ref={rootRef}>
      <button
        type="button"
        className="site-icon-btn site-search-toggle"
        aria-label={open ? 'Close search' : 'Search'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <IconClose /> : <IconSearch />}
      </button>
      {open ? (
        <div
          id={panelId}
          className="site-search-panel"
          role="dialog"
          aria-modal="true"
          aria-label="Search the collection"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setOpen(false);
            }
          }}
        >
          <form action="/explore" method="get" role="search" className="site-wrap site-search-form">
            <label className="sr-only" htmlFor="storefront-search-q">
              Search the collection
            </label>
            <input
              ref={inputRef}
              id="storefront-search-q"
              className="field-input"
              type="search"
              name="q"
              placeholder="Search artworks, artists, artforms"
              autoComplete="off"
            />
            <button type="submit" className="btn-secondary">
              Search
            </button>
            <button type="button" className="site-icon-btn" aria-label="Close search" onClick={() => setOpen(false)}>
              <IconClose />
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
