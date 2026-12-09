'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { ArtworkImage } from './artwork-image';
import {
  PRICE_BANDS,
  STOREFRONT_PRIMARY_LINKS,
  categoryExploreHref,
  featuredExploreHref,
  priceBandHref,
  takeNavEntities,
} from '@/lib/storefront-nav';
import { featuredArtworkForImage } from '@/lib/site-settings';

function MegaColumn({ title, children }) {
  return (
    <div className="site-mega-column min-w-0">
      <h3 className="site-mega-heading">{title}</h3>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function FeaturedPanel({ artwork, caption }) {
  const framed = featuredArtworkForImage(artwork);
  if (!framed) {
    return null;
  }
  return (
    <Link href={`/artwork/${artwork.id}`} className="site-mega-feat">
      <ArtworkImage artwork={framed} hover={false} sizes="280px" />
      <span>{caption || artwork.title}</span>
    </Link>
  );
}

function ShopPanel({ categories, collections, featuredArtwork }) {
  const categoryItems = takeNavEntities(categories);
  const collectionItems = takeNavEntities(collections);
  return (
    <>
      <MegaColumn title="Collections">
        {collectionItems.length === 0 ? (
          <p className="site-mega-empty">Collections appear here when published.</p>
        ) : (
          collectionItems.map((collection) => (
            <Link key={collection.id} href={`/collections/${collection.id}`} className="site-mega-link">
              {collection.name}
            </Link>
          ))
        )}
        <Link href="/collections" className="site-mega-link site-mega-more">
          View collections
        </Link>
      </MegaColumn>
      <MegaColumn title="Artforms">
        {categoryItems.length === 0 ? (
          <p className="site-mega-empty">Categories appear here when published.</p>
        ) : (
          categoryItems.map((category) => (
            <Link key={category.id} href={categoryExploreHref(category.id)} className="site-mega-link">
              {category.name}
            </Link>
          ))
        )}
        <Link href="/explore" className="site-mega-link site-mega-more">
          All artforms
        </Link>
      </MegaColumn>
      <MegaColumn title="By budget">
        {PRICE_BANDS.map((band) => (
          <Link key={band.label} href={priceBandHref(band)} className="site-mega-link">
            {band.label}
          </Link>
        ))}
        <Link href={featuredExploreHref()} className="site-mega-link site-mega-more">
          Featured
        </Link>
      </MegaColumn>
      <FeaturedPanel artwork={featuredArtwork} caption={featuredArtwork?.title} />
    </>
  );
}

function ArtistsPanel({ artists, featuredArtwork }) {
  const artistItems = takeNavEntities(artists, 12, 'slug');
  const masters = artistItems.slice(0, 6);
  const more = artistItems.slice(6);
  return (
    <>
      <MegaColumn title="Master artists">
        {masters.length === 0 ? (
          <p className="site-mega-empty">Artists appear here when published.</p>
        ) : (
          masters.map((artist) => (
            <Link key={artist.slug || artist.id} href={`/artists/${artist.slug}`} className="site-mega-link">
              {artist.name}
            </Link>
          ))
        )}
      </MegaColumn>
      <MegaColumn title="More artists">
        {more.length === 0 ? (
          <Link href="/artists" className="site-mega-link site-mega-more">
            View all artists
          </Link>
        ) : (
          more.map((artist) => (
            <Link key={artist.slug || artist.id} href={`/artists/${artist.slug}`} className="site-mega-link">
              {artist.name}
            </Link>
          ))
        )}
        {more.length > 0 ? (
          <Link href="/artists" className="site-mega-link site-mega-more">
            View all artists
          </Link>
        ) : null}
      </MegaColumn>
      <FeaturedPanel artwork={featuredArtwork} caption={featuredArtwork?.artistName || featuredArtwork?.title} />
    </>
  );
}

export function DesktopMegaNav({
  nav = STOREFRONT_PRIMARY_LINKS,
  linkClassName = 'site-nav-link whitespace-nowrap',
  categories = [],
  collections = [],
  artists = [],
  featuredArtwork = null,
}) {
  const [open, setOpen] = useState(null);
  const closeTimer = useRef(null);
  const panelId = useId();

  function cancelClose() {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }

  function scheduleClose() {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(null), 160);
  }

  function openMenu(label) {
    cancelClose();
    setOpen(label);
  }

  useEffect(() => () => cancelClose(), []);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    function onKey(event) {
      if (event.key === 'Escape') {
        setOpen(null);
      }
    }
    function onPointer(event) {
      if (!event.target.closest?.('.site-mega-nav')) {
        setOpen(null);
      }
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const openItem = nav.find((item) => item.label === open);

  return (
    <nav className="site-mega-nav" aria-label="Primary">
      {nav.map((item) => {
        const hasPanel = Boolean(item.panel);
        if (!hasPanel) {
          return (
            <Link key={item.href} href={item.href} className={`site-mega-top ${linkClassName}`}>
              {item.label}
            </Link>
          );
        }
        const isOpen = open === item.label;
        return (
          <div
            key={item.href}
            className="site-mega"
            onMouseEnter={() => openMenu(item.label)}
            onMouseLeave={scheduleClose}
            onFocusCapture={() => openMenu(item.label)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                scheduleClose();
              }
            }}
          >
            <Link
              href={item.href}
              className={`site-mega-top ${linkClassName}`}
              aria-expanded={isOpen}
              aria-haspopup="true"
              aria-controls={isOpen ? panelId : undefined}
            >
              {item.label}
            </Link>
          </div>
        );
      })}
      {openItem?.panel ? (
        <div
          id={panelId}
          className="site-mega-panel"
          role="region"
          aria-label={`${openItem.label} menu`}
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
        >
          <div className="site-wrap site-mega-grid" data-cols={openItem.panel === 'shop' ? 'shop' : 'artists'}>
            {openItem.panel === 'shop' ? (
              <ShopPanel categories={categories} collections={collections} featuredArtwork={featuredArtwork} />
            ) : null}
            {openItem.panel === 'artists' ? (
              <ArtistsPanel artists={artists} featuredArtwork={featuredArtwork} />
            ) : null}
          </div>
        </div>
      ) : null}
    </nav>
  );
}
