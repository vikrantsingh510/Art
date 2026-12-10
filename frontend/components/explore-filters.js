'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { pendingButtonProps } from '@/lib/pending-action';
import {
  ARTWORK_COLOUR_IDS,
  ARTWORK_COLOUR_LABELS,
  ARTWORK_COLOUR_SWATCHES,
  parseColourQueryIds,
} from '@/lib/artwork-classification';
import {
  PRICE_BANDS,
  clearedExploreQuery,
  exploreFilterChips,
  exploreHasActiveFilters,
  exploreHref,
  parseArtformSlugs,
  parseExploreQuery,
} from '@/lib/explore-query';
import { IconClose } from './icons';
import { useExplorePending } from './explore-pending';
import { ButtonLoader } from './loading';

function publishedEntities(items) {
  return (Array.isArray(items) ? items : []).filter((item) => item?.id && item?.name);
}

function readPriceBand(form) {
  const band = form.get('priceBand');
  if (!band || band === ':') {
    return { minPricePaise: '', maxPricePaise: '' };
  }
  const [minPricePaise, maxPricePaise] = String(band).split(':');
  return {
    minPricePaise: minPricePaise || '',
    maxPricePaise: maxPricePaise || '',
  };
}

function publishedArtforms(items) {
  return (Array.isArray(items) ? items : []).filter((item) => item?.id && item?.name && item?.slug);
}

export function ExploreFilters({ categories = [], collections = [], artforms = [], children }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setPending } = useExplorePending();
  const current = parseExploreQuery({
    ...Object.fromEntries(searchParams.entries()),
    artform: searchParams.getAll('artform'),
    colour: searchParams.getAll('colour'),
  });
  const currentHref = exploreHref(current, current.page);
  const [requestedHref, setRequestedHref] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const pending = Boolean(requestedHref && requestedHref !== currentHref);
  const publishedCategories = publishedEntities(categories);
  const publishedCollections = publishedEntities(collections);
  const publishedArtformItems = publishedArtforms(artforms);
  const selectedArtforms = parseArtformSlugs(current.artform);
  const selectedColours = parseColourQueryIds(current.colour);
  const chips = exploreFilterChips(current, {
    categories: publishedCategories,
    collections: publishedCollections,
    artforms: publishedArtformItems,
  });
  const filtersActive = exploreHasActiveFilters(current);
  const drawerId = useId();
  const toggleRef = useRef(null);
  const closeRef = useRef(null);
  const panelRef = useRef(null);
  const currentPriceBand = `${current.minPricePaise || ''}:${current.maxPricePaise || ''}`;

  useEffect(() => {
    setPending(pending);
    return () => setPending(false);
  }, [pending, setPending]);

  useEffect(() => {
    if (!drawerOpen) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    const toggleButton = toggleRef.current;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setDrawerOpen(false);
      }
    }

    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
      toggleButton?.focus();
    };
  }, [drawerOpen]);

  function update(next) {
    const merged = { ...current, ...next, page: next.page || 1 };
    if (merged.featured !== 'true') {
      merged.featured = '';
    }
    const href = exploreHref(merged, merged.page);
    if (href === currentHref) {
      return;
    }
    setRequestedHref(href);
    setPending(true);
    setDrawerOpen(false);
    router.push(href);
  }

  function clearAll() {
    update(clearedExploreQuery(current));
  }

  function applyForm(event) {
    event.preventDefault();
    if (pending) {
      return;
    }
    const form = new FormData(event.currentTarget);
    const price = readPriceBand(form);
    update({
      q: form.get('q') || '',
      artform: parseArtformSlugs(form.getAll('artform')).join(','),
      colour: parseColourQueryIds(form.getAll('colour')).join(','),
      categoryId: form.get('categoryId') || '',
      collectionId: form.get('collectionId') || '',
      minPricePaise: price.minPricePaise,
      maxPricePaise: price.maxPricePaise,
      featured: form.get('featured') === 'true' ? 'true' : '',
      page: 1,
    });
  }

  const filterForm = (
    <form
      key={currentHref}
      id={drawerId}
      ref={panelRef}
      className={`explore-filt${drawerOpen ? ' is-open' : ''}`}
      aria-label="Catalogue filters"
      aria-busy={pending}
      {...(drawerOpen
        ? { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': `${drawerId}-title` }
        : {})}
      onSubmit={applyForm}
    >
      <div className="explore-filt-head">
        <h2 id={`${drawerId}-title`} className="explore-filt-title">Filters</h2>
        <button
          ref={closeRef}
          className="explore-filt-close"
          type="button"
          aria-label="Close filters"
          onClick={() => setDrawerOpen(false)}
        >
          <IconClose />
        </button>
      </div>

      <label className="explore-filt-field">
        <span className="home-kick">Search</span>
        <input
          className="field-input"
          name="q"
          defaultValue={current.q || ''}
          placeholder="Title, artist, monograph"
          autoComplete="off"
          disabled={pending}
        />
      </label>

      <fieldset id="explore-artform-filter" className="explore-filt-group" disabled={pending}>
        <legend>Artform</legend>
        {publishedArtformItems.length === 0 ? (
          <>
            <p className="explore-filt-empty">Artforms appear here when published.</p>
            {selectedArtforms.map((slug) => (
              <input key={slug} type="hidden" name="artform" value={slug} />
            ))}
          </>
        ) : (
          publishedArtformItems.map((artform) => (
            <label key={artform.id} className="explore-filt-option">
              <input
                type="checkbox"
                name="artform"
                value={artform.slug}
                defaultChecked={selectedArtforms.includes(artform.slug)}
              />
              {artform.name}
            </label>
          ))
        )}
      </fieldset>

      <fieldset id="explore-colour-filter" className="explore-filt-group" disabled={pending}>
        <legend>Colour</legend>
        {ARTWORK_COLOUR_IDS.map((id) => (
          <label key={id} className="explore-filt-option">
            <input
              type="checkbox"
              name="colour"
              value={id}
              defaultChecked={selectedColours.includes(id)}
            />
            <i
              className="explore-filt-swatch"
              style={{ background: ARTWORK_COLOUR_SWATCHES[id] }}
              aria-hidden="true"
            />
            {ARTWORK_COLOUR_LABELS[id]}
          </label>
        ))}
      </fieldset>

      <fieldset className="explore-filt-group" disabled={pending}>
        <legend>Category</legend>
        {publishedCategories.length === 0 ? (
          <>
            <p className="explore-filt-empty">Categories appear here when published.</p>
            {current.categoryId ? <input type="hidden" name="categoryId" value={current.categoryId} /> : null}
          </>
        ) : (
          <select className="field-input" name="categoryId" defaultValue={current.categoryId || ''}>
            <option value="">All published series</option>
            {publishedCategories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        )}
      </fieldset>

      <fieldset className="explore-filt-group" disabled={pending}>
        <legend>Collection</legend>
        {publishedCollections.length === 0 ? (
          <>
            <p className="explore-filt-empty">Collections appear here when published.</p>
            {current.collectionId ? <input type="hidden" name="collectionId" value={current.collectionId} /> : null}
          </>
        ) : (
          <select className="field-input" name="collectionId" defaultValue={current.collectionId || ''}>
            <option value="">All collections</option>
            {publishedCollections.map((collection) => (
              <option key={collection.id} value={collection.id}>{collection.name}</option>
            ))}
          </select>
        )}
      </fieldset>

      <fieldset className="explore-filt-group" disabled={pending}>
        <legend>Budget</legend>
        <label className="explore-filt-option">
          <input
            type="radio"
            name="priceBand"
            value=":"
            defaultChecked={currentPriceBand === ':'}
          />
          All valuations
        </label>
        {PRICE_BANDS.map((band) => {
          const value = `${band.minPricePaise || ''}:${band.maxPricePaise || ''}`;
          return (
            <label key={band.label} className="explore-filt-option">
              <input
                type="radio"
                name="priceBand"
                value={value}
                defaultChecked={currentPriceBand === value}
              />
              {band.label}
            </label>
          );
        })}
      </fieldset>

      <fieldset className="explore-filt-group" disabled={pending}>
        <legend>Featured</legend>
        <label className="explore-filt-option">
          <input
            type="checkbox"
            name="featured"
            value="true"
            defaultChecked={current.featured === 'true'}
          />
          Featured lots only
        </label>
      </fieldset>

      <div className="explore-filt-actions">
        <button className="btn-primary w-full" type="submit" {...pendingButtonProps(pending)}>
          {pending ? <ButtonLoader label="Applying…" /> : 'Apply filters'}
        </button>
        {filtersActive ? (
          <button className="text-link" type="button" onClick={clearAll} disabled={pending}>
            Clear all filters
          </button>
        ) : null}
      </div>
    </form>
  );

  return (
    <div className="explore-shop">
      <button
        type="button"
        className={`explore-filt-overlay${drawerOpen ? ' is-open' : ''}`}
        tabIndex={-1}
        aria-hidden={!drawerOpen}
        aria-label="Close filters"
        onClick={() => setDrawerOpen(false)}
      />
      {filterForm}
      <div className="explore-catalogue">
        <div className="explore-bar">
          <button
            ref={toggleRef}
            className="explore-filter-toggle btn-secondary"
            type="button"
            aria-expanded={drawerOpen}
            aria-controls={drawerId}
            onClick={() => setDrawerOpen(true)}
          >
            Filters
          </button>
          {filtersActive ? (
            <div className="explore-chip-row">
              {chips.length > 0 ? (
                <ul className="explore-chips" aria-label="Active filters">
                  {chips.map((chip) => (
                    <li key={chip.id}>
                      <button
                        type="button"
                        className="explore-filter-chip"
                        aria-label={`Remove ${chip.group} filter ${chip.label}`}
                        disabled={pending}
                        onClick={() => update({ ...chip.clear, page: 1 })}
                      >
                        <span className="label-md text-patina">{chip.group}</span>
                        <span className="text-sm text-ink">{chip.label}</span>
                        <span aria-hidden="true">×</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <button
                className="text-link"
                type="button"
                onClick={clearAll}
                disabled={pending}
              >
                Clear all
              </button>
            </div>
          ) : null}
        </div>
        {children}
      </div>
    </div>
  );
}

export function ExploreFiltersFallback({ children }) {
  return (
    <div className="explore-shop">
      <div className="explore-filt" aria-hidden="true">
        <p className="home-kick">Search</p>
        <p className="label-md text-patina">Artform</p>
        <p className="label-md text-patina">Colour</p>
        <p className="label-md text-patina">Category</p>
        <p className="label-md text-patina">Collection</p>
        <p className="label-md text-patina">Budget</p>
        <p className="label-md text-patina">Apply filters</p>
      </div>
      <div className="explore-catalogue">
        {children}
      </div>
    </div>
  );
}
