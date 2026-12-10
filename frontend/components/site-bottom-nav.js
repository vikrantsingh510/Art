import Link from 'next/link';
import { IconBag, IconFoldedMap, IconHeart, IconHome, IconSearch } from './icons';

export function SiteBottomNav({ cartCount = 0, wishlistCount = 0 }) {
  return (
    <nav className="site-bottom-nav" aria-label="Quick links">
      <Link href="/" className="site-bottom-nav-link">
        <IconHome />
        <span>Home</span>
      </Link>
      <Link href="/explore" className="site-bottom-nav-link">
        <IconSearch />
        <span>Shop</span>
      </Link>
      <Link href="/gallery" className="site-bottom-nav-link">
        <IconFoldedMap />
        <span>3D gallery</span>
      </Link>
      <Link href="/account/wishlist" className="site-bottom-nav-link">
        <span className="relative">
          <IconHeart />
          {wishlistCount > 0 ? <span className="site-count site-count-static">{wishlistCount}</span> : null}
        </span>
        <span>Saved</span>
      </Link>
      <Link href="/cart" className="site-bottom-nav-link">
        <span className="relative">
          <IconBag />
          {cartCount > 0 ? <span className="site-count site-count-static">{cartCount}</span> : null}
        </span>
        <span>Bag</span>
      </Link>
    </nav>
  );
}
