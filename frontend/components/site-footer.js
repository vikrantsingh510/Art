import Link from 'next/link';
import { BrandLogo } from './brand-logo';
import { resolveWhatsappFloatHref } from '@/lib/whatsapp-enquiry';
import { SITE_SOCIAL_LABELS } from '@/lib/site-settings';
import { categoryExploreHref, takeNavEntities } from '@/lib/storefront-nav';

export function SiteFooter({
  categories = [],
  collections = [],
  artists = [],
  enquiry = null,
  settings = null,
}) {
  const categoryItems = takeNavEntities(categories, 8);
  const collectionItems = takeNavEntities(collections, 6);
  const artistItems = takeNavEntities(artists, 6, 'slug');
  const whatsappHref = resolveWhatsappFloatHref(enquiry);
  const socialEntries = Object.entries(settings?.social || {});
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer w-full mt-20">
      <div className="site-wrap page-shell pt-16 md:pt-20 pb-12">
        <div className="site-fgrid">
          <div className="site-footer-brand">
            <Link href="/" className="site-logo-footer inline-block">
              <BrandLogo variant="reverse" />
            </Link>
            <p>
              A private salon for original handmade Indian art. One-of-a-kind works, acquired atelier-direct.
            </p>
            {settings?.contactEmail ? (
              <a href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a>
            ) : null}
            {settings?.contactPhone ? <p>{settings.contactPhone}</p> : null}
            {settings?.studioCity || settings?.studioAddress ? (
              <p>{[settings.studioAddress, settings.studioCity].filter(Boolean).join(', ')}</p>
            ) : null}
            {settings?.hours ? <p>{settings.hours}</p> : null}
            {whatsappHref ? (
              <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                Chat on WhatsApp
              </a>
            ) : null}
          </div>
          <div>
            <h4>Collections</h4>
            {collectionItems.length === 0 ? (
              <Link href="/collections">View collections</Link>
            ) : (
              collectionItems.map((collection) => (
                <Link key={collection.id} href={`/collections/${collection.id}`}>
                  {collection.name}
                </Link>
              ))
            )}
          </div>
          <div>
            <h4>Artforms</h4>
            {categoryItems.length === 0 ? (
              <Link href="/explore">Browse works</Link>
            ) : (
              categoryItems.map((category) => (
                <Link key={category.id} href={categoryExploreHref(category.id)}>
                  {category.name}
                </Link>
              ))
            )}
          </div>
          <div>
            <h4>Artists</h4>
            {artistItems.length === 0 ? (
              <Link href="/artists">View artists</Link>
            ) : (
              artistItems.map((artist) => (
                <Link key={artist.slug || artist.id} href={`/artists/${artist.slug}`}>
                  {artist.name}
                </Link>
              ))
            )}
          </div>
          <div>
            <h4>The house</h4>
            <Link href="/about">About</Link>
            <Link href="/contact">Contact</Link>
            <Link href="/journal">Journal</Link>
            <Link href="/account">Account</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <p className="site-footer-news">Collector previews will open from this house when subscriptions are enabled.</p>
          </div>
        </div>
        {socialEntries.length > 0 ? (
          <nav className="site-footer-social" aria-label="Social">
            {socialEntries.map(([network, href]) => (
              <a key={network} href={href} target="_blank" rel="noopener noreferrer">
                {SITE_SOCIAL_LABELS[network] || network}
              </a>
            ))}
          </nav>
        ) : null}
        <hr className="site-footer-rule" />
        <p className="site-footer-copy">© {year} Art Nzuri. Original handmade artworks.</p>
      </div>
    </footer>
  );
}
