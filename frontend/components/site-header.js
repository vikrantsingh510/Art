import Link from 'next/link';
import { BrandLogo } from './brand-logo';
import { DesktopMegaNav } from './desktop-mega-nav';
import { HeaderSearch } from './header-search';
import { IconBag, IconHeart } from './icons';
import { MobileNav } from './mobile-nav';
import { ThemeToggle } from './theme-toggle';
import { STOREFRONT_PRIMARY_LINKS } from '@/lib/storefront-nav';

export function SiteHeader({
  user,
  cartCount = 0,
  wishlistCount = 0,
  categories = [],
  collections = [],
  artists = [],
  featuredArtwork = null,
}) {
  return (
    <header className="site-header">
      <div className="site-wrap page-shell site-mast">
        <MobileNav
          user={user}
          cartCount={cartCount}
          wishlistCount={wishlistCount}
          categories={categories}
          collections={collections}
          artists={artists}
        />
        <HeaderSearch variant="mast" />
        <Link href="/" className="site-logo">
          <span className="site-logo-light">
            <BrandLogo />
          </span>
          <span className="site-logo-dark">
            <BrandLogo variant="reverse" />
          </span>
        </Link>
        <div className="site-mast-icons">
          <label className="site-currency-mast">
            <span className="sr-only">Currency</span>
            <select className="site-currency-select" aria-label="Currency" disabled defaultValue="INR">
              <option value="INR">₹ INR</option>
            </select>
          </label>
          <ThemeToggle />
          <HeaderSearch variant="icon" />
          <Link href="/account/wishlist" aria-label="Wishlist" className="site-icon-btn">
            <IconHeart />
            {wishlistCount > 0 ? <span className="site-count">{wishlistCount}</span> : null}
          </Link>
          <Link href="/cart" aria-label="Shopping bag" className="site-icon-btn">
            <IconBag />
            {cartCount > 0 ? <span className="site-count">{cartCount}</span> : null}
          </Link>
        </div>
      </div>
      <DesktopMegaNav
        nav={STOREFRONT_PRIMARY_LINKS}
        linkClassName="site-nav-link whitespace-nowrap"
        categories={categories}
        collections={collections}
        artists={artists}
        featuredArtwork={featuredArtwork}
      />
    </header>
  );
}
