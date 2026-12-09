import Link from 'next/link';
import { BrandLogo } from './brand-logo';
import { DesktopMegaNav } from './desktop-mega-nav';
import { HeaderSearch } from './header-search';
import { IconBag, IconHeart, IconUser } from './icons';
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
          <ThemeToggle />
          <Link href="/account/wishlist" aria-label="Wishlist" className="site-icon-btn">
            <IconHeart />
            {wishlistCount > 0 ? <span className="site-count">{wishlistCount}</span> : null}
          </Link>
          <Link href="/cart" aria-label="Shopping bag" className="site-icon-btn">
            <IconBag />
            {cartCount > 0 ? <span className="site-count">{cartCount}</span> : null}
          </Link>
          <Link
            href={user ? '/account' : '/auth/login'}
            className="site-icon-btn site-icon-account"
            aria-label={user ? 'Account' : 'Sign in'}
          >
            <IconUser />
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
