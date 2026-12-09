import { PageTransition } from '@/components/page-transition';
import { ErrorState } from '@/components/states';
import { SiteAnnouncement } from '@/components/site-announcement';
import { SiteBottomNav } from '@/components/site-bottom-nav';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { SiteUtilityBar } from '@/components/site-utility-bar';
import { ToastViewport } from '@/components/toast-viewport';
import { WhatsappFloat } from '@/components/whatsapp-float';
import {
  loadCart,
  loadSiteSettings,
  loadStorefrontNav,
  loadWishlist,
  loadWhatsappEnquiry,
} from '@/lib/gallery-entity-loaders';
import { getCurrentUser } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function GalleryLayout({ children }) {
  let user = null;
  let token = null;
  let cartCount = 0;
  let wishlistCount = 0;
  let rateLimitError = null;
  let current = { user: null, token: null };
  try {
    current = await getCurrentUser();
  } catch {
    current = { user: null, token: null };
  }

  if (current.unavailable === 'rate_limited') {
    rateLimitError = current.error;
    user = current.token
      ? { id: 'signed-in', fullName: '', email: '', roles: [], isAdmin: false }
      : null;
  } else {
    user = current.user;
    token = current.token;
  }

  if (user && token) {
    try {
      const [cart, wishlist] = await Promise.all([
        loadCart(),
        loadWishlist(),
      ]);
      cartCount = cart?.count ?? cart?.items?.length ?? 0;
      wishlistCount = wishlist?.count ?? wishlist?.items?.length ?? 0;
    } catch (error) {
      if (error?.status === 429 && !rateLimitError) {
        rateLimitError = error;
      }
      cartCount = 0;
      wishlistCount = 0;
    }
  }

  const [enquiry, nav, settings] = await Promise.all([
    loadWhatsappEnquiry(),
    loadStorefrontNav(),
    loadSiteSettings(),
  ]);

  return (
    <>
      <SiteAnnouncement lines={settings.announcements} />
      <SiteUtilityBar user={user} />
      <SiteHeader
        user={user}
        cartCount={cartCount}
        wishlistCount={wishlistCount}
        categories={nav.categories}
        collections={nav.collections}
        artists={nav.artists}
        featuredArtwork={settings.featuredArtwork}
      />
      <main className="site-main min-h-screen bg-surface">
        {rateLimitError ? (
          <div className="page-shell pt-6">
            <ErrorState title="Too many requests" error={rateLimitError} retryHref="/" />
          </div>
        ) : null}
        <PageTransition>{children}</PageTransition>
      </main>
      <SiteFooter
        categories={nav.categories}
        collections={nav.collections}
        artists={nav.artists}
        enquiry={enquiry}
        settings={settings}
      />
      <SiteBottomNav cartCount={cartCount} wishlistCount={wishlistCount} />
      <WhatsappFloat enquiry={enquiry} />
      <ToastViewport />
    </>
  );
}
