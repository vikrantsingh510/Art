'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { IconBag, IconFoldedMap, IconHeart, IconHome, IconSearch } from './icons';

function isBottomNavActive(pathname, href) {
  if (href === '/') {
    return pathname === '/';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteBottomNav({ cartCount = 0, wishlistCount = 0 }) {
  const pathname = usePathname() || '/';

  return (
    <nav className="site-bottom-nav" aria-label="Quick links">
      <Link
        href="/"
        className={`site-bottom-nav-link${isBottomNavActive(pathname, '/') ? ' is-active' : ''}`}
        aria-current={isBottomNavActive(pathname, '/') ? 'page' : undefined}
      >
        <IconHome />
        <span>Home</span>
      </Link>
      <Link
        href="/explore"
        className={`site-bottom-nav-link${isBottomNavActive(pathname, '/explore') ? ' is-active' : ''}`}
        aria-current={isBottomNavActive(pathname, '/explore') ? 'page' : undefined}
      >
        <IconSearch />
        <span>Shop</span>
      </Link>
      <Link
        href="/gallery"
        className={`site-bottom-nav-link${isBottomNavActive(pathname, '/gallery') ? ' is-active' : ''}`}
        aria-current={isBottomNavActive(pathname, '/gallery') ? 'page' : undefined}
      >
        <IconFoldedMap />
        <span>Gallery</span>
      </Link>
      <Link
        href="/account/wishlist"
        className={`site-bottom-nav-link${isBottomNavActive(pathname, '/account/wishlist') ? ' is-active' : ''}`}
        aria-current={isBottomNavActive(pathname, '/account/wishlist') ? 'page' : undefined}
      >
        <span className="relative">
          <IconHeart />
          {wishlistCount > 0 ? <span className="site-count site-count-static">{wishlistCount}</span> : null}
        </span>
        <span>Saved</span>
      </Link>
      <Link
        href="/cart"
        className={`site-bottom-nav-link${isBottomNavActive(pathname, '/cart') ? ' is-active' : ''}`}
        aria-current={isBottomNavActive(pathname, '/cart') ? 'page' : undefined}
      >
        <span className="relative">
          <IconBag />
          {cartCount > 0 ? <span className="site-count site-count-static">{cartCount}</span> : null}
        </span>
        <span>Bag</span>
      </Link>
    </nav>
  );
}
