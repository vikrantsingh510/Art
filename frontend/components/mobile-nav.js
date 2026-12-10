'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { IconClose, IconMenu } from './icons';
import { categoryExploreHref, PRICE_BANDS, priceBandHref, takeNavEntities } from '@/lib/storefront-nav';

function DrawerGroup({ title, children }) {
  return (
    <details className="site-drawer-group">
      <summary>
        {title}
        <span aria-hidden="true">+</span>
      </summary>
      <div className="site-drawer-group-body">{children}</div>
    </details>
  );
}

export function MobileNav({
  user,
  cartCount = 0,
  wishlistCount = 0,
  categories = [],
  collections = [],
  artists = [],
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef(null);
  const panelRef = useRef(null);
  const wasOpen = useRef(false);
  const panelId = useId();
  const categoryItems = takeNavEntities(categories, 8);
  const collectionItems = takeNavEntities(collections, 8);
  const artistItems = takeNavEntities(artists, 8, 'slug');

  useEffect(() => {
    if (!open) {
      if (wasOpen.current) {
        buttonRef.current?.focus();
      }
      return undefined;
    }
    wasOpen.current = true;
    const first = panelRef.current?.querySelector('input, a[href], button, summary');
    first?.focus();

    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) {
        return;
      }
      const focusable = [...panelRef.current.querySelectorAll('a[href], button, input, summary, textarea, select')].filter(
        (node) => !node.hasAttribute('disabled'),
      );
      if (focusable.length === 0) {
        return;
      }
      const firstNode = focusable[0];
      const lastNode = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === firstNode) {
        event.preventDefault();
        lastNode.focus();
      } else if (!event.shiftKey && document.activeElement === lastNode) {
        event.preventDefault();
        firstNode.focus();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="site-burger">
      <button
        ref={buttonRef}
        type="button"
        className="site-icon-btn"
        aria-label={open ? 'Close menu' : 'Open menu'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <IconClose /> : <IconMenu />}
      </button>
      {open ? (
        <>
          <button
            type="button"
            className="mobile-nav-overlay"
            aria-label="Close menu"
            tabIndex={-1}
            onClick={() => setOpen(false)}
          />
          <div
            ref={panelRef}
            id={panelId}
            className="mobile-nav-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
          >
            <div className="site-drawer-head">
              <b className="serif">Menu</b>
              <button type="button" className="site-icon-btn" aria-label="Close menu" onClick={() => setOpen(false)}>
                <IconClose />
              </button>
            </div>
            <form action="/explore" method="get" role="search" className="site-drawer-search" onSubmit={() => setOpen(false)}>
              <label className="sr-only" htmlFor="mobile-nav-q">
                Search the collection
              </label>
              <input
                id="mobile-nav-q"
                className="field-input"
                type="search"
                name="q"
                placeholder="Search"
                autoComplete="off"
              />
              <button type="submit" className="btn-secondary">
                Search
              </button>
            </form>
            <DrawerGroup title="Shop">
              <Link href="/explore" onClick={() => setOpen(false)}>All works</Link>
              <Link href="/collections" onClick={() => setOpen(false)}>Collections</Link>
              {collectionItems.map((collection) => (
                <Link key={collection.id} href={`/collections/${collection.id}`} onClick={() => setOpen(false)}>
                  {collection.name}
                </Link>
              ))}
              {categoryItems.map((category) => (
                <Link key={category.id} href={categoryExploreHref(category.id)} onClick={() => setOpen(false)}>
                  {category.name}
                </Link>
              ))}
              {PRICE_BANDS.map((band) => (
                <Link key={band.label} href={priceBandHref(band)} onClick={() => setOpen(false)}>
                  {band.label}
                </Link>
              ))}
            </DrawerGroup>
            <DrawerGroup title="Artists">
              {artistItems.map((artist) => (
                <Link key={artist.slug || artist.id} href={`/artists/${artist.slug}`} onClick={() => setOpen(false)}>
                  {artist.name}
                </Link>
              ))}
              <Link href="/artists" onClick={() => setOpen(false)}>View all artists</Link>
            </DrawerGroup>
            <Link href="/journal" className="site-drawer-link" onClick={() => setOpen(false)}>Journal</Link>
            <Link href="/gallery" className="site-drawer-link" onClick={() => setOpen(false)}>3D virtual gallery</Link>
            <Link href="/about" className="site-drawer-link" onClick={() => setOpen(false)}>About</Link>
            <Link href="/contact" className="site-drawer-link" onClick={() => setOpen(false)}>Speak to an art advisor</Link>
            <Link href="/account/wishlist" className="site-drawer-link" onClick={() => setOpen(false)}>
              Saved{wishlistCount ? ` (${wishlistCount})` : ''}
            </Link>
            <Link href="/cart" className="site-drawer-link" onClick={() => setOpen(false)}>
              Bag{cartCount ? ` (${cartCount})` : ''}
            </Link>
            <Link href={user ? '/account' : '/auth/login'} className="site-drawer-link" onClick={() => setOpen(false)}>
              {user ? 'Account' : 'Sign in'}
            </Link>
            {user?.isAdmin ? (
              <Link href="/admin" className="site-drawer-link" onClick={() => setOpen(false)}>
                Console
              </Link>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
