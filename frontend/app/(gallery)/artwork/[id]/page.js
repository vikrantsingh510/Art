import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArViewer } from '@/components/ar-viewer';
import { ArtworkArPanel } from '@/components/artwork-ar-panel';
import { ArtworkGallery } from '@/components/artwork-gallery';
import { ArtworkHandSigns } from '@/components/artwork-hand-signs';
import { ArtworkRakingLight } from '@/components/artwork-raking-light';
import { ArtworkSizeGuide } from '@/components/artwork-size-guide';
import { AddToCartButton, AddToWishlistButton } from '@/components/collection-actions';
import { Button } from '@/components/ui';
import { GuidedLookLauncher } from '@/components/guided-look-launcher';
import { MasterpieceStoryLauncher } from '@/components/masterpiece-story-launcher';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { Reveal } from '@/components/reveal';
import { ErrorState } from '@/components/states';
import { ApiClientError } from '@/lib/api';
import { resolveArtworkArAssets } from '@/lib/ar-assets/storefront-storage';
import { availabilityLabel, formatDimensions } from '@/lib/format';
import { loadArtworkById, loadArtworkFavouriteSaved, loadWhatsappEnquiry } from '@/lib/gallery-entity-loaders';
import { canonicalFor } from '@/lib/journal-origin';
import { artworkStorefrontImageUrl, publicMediaItems, privateMediaItems } from '@/lib/media';
import { LIVE_STUDIO_VIEWING_ROUTE } from '@/lib/live-studio-viewing';
import { formatInrFromPaise } from '@/lib/money';
import { buildWhatsappEnquiryHref, DEFAULT_WHATSAPP_BUTTON_LABEL } from '@/lib/whatsapp-enquiry';

export async function generateMetadata({ params }) {
  const { id } = await params;
  try {
    const artwork = await loadArtworkById(id);
    return { title: artwork.title };
  } catch {
    return { title: 'Artwork' };
  }
}

export default async function ArtworkDetailPage({ params }) {
  const { id } = await params;

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    notFound();
  }

  let artwork;
  try {
    artwork = await loadArtworkById(id);
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) {
      notFound();
    }
    return (
      <div className="page-shell py-16">
        <ErrorState error={error} retryHref={`/artwork/${id}`} />
      </div>
    );
  }

  const publicMedia = publicMediaItems(artwork);
  const privateMedia = privateMediaItems(artwork);
  const dimensions = formatDimensions(artwork);
  const ar = await resolveArtworkArAssets(artwork);
  const posterUrl = artworkStorefrontImageUrl(artwork);
  const enquiry = await loadWhatsappEnquiry();
  const saved = await loadArtworkFavouriteSaved(artwork.id);
  const pageUrl = await canonicalFor(`/artwork/${artwork.id}`);
  const whatsappHref = enquiry?.enabled
    ? buildWhatsappEnquiryHref({
      e164: enquiry.e164,
      title: artwork.title,
      id: artwork.id,
      url: pageUrl,
    })
    : null;

  const visualization = (
    <div className="size-guide-visualization">
      <ArViewer artwork={artwork} imageUrl={posterUrl} />
      {ar.ready ? (
        <ArtworkArPanel ar={ar} title={artwork.title} posterUrl={posterUrl} />
      ) : null}
    </div>
  );

  return (
    <div className="page-shell py-6 md:py-8">
      <SiteBreadcrumbs
        items={[
          { href: '/', label: 'Home' },
          { href: '/explore', label: 'Shop' },
          { label: artwork.title },
        ]}
      />
      <p className="label-sm text-patina mb-4 md:mb-5">
        <Link href="/explore" className="text-link">The permanent collection</Link>
      </p>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 md:items-start">
        <div className="md:col-span-7 space-y-5">
          <ArtworkRakingLight artwork={artwork}>
            <ArtworkGallery key={artwork.id} artwork={artwork} />
          </ArtworkRakingLight>
          <ArtworkHandSigns artwork={artwork} />
          {dimensions ? (
            <p className="text-sm text-patina">
              Actual size {dimensions}. The on-screen photograph is illustrative and is not centimetre-accurate.
            </p>
          ) : (
            <p className="text-sm text-patina">
              The on-screen photograph is illustrative. Catalogued width, height and unit are required before size can be stated.
            </p>
          )}
          <ArtworkSizeGuide artwork={artwork} visualization={visualization} />
        </div>
        <aside className="md:col-span-5">
          <Reveal className="space-y-5">
          <p className="label-sm text-patina">{availabilityLabel(artwork)}</p>
          <h1 className="font-display text-4xl md:text-5xl italic leading-tight">{artwork.title}</h1>
          {artwork.artist?.slug ? (
            <p className="text-lg text-on-surface-variant">
              <Link href={`/artists/${artwork.artist.slug}`} className="text-link">{artwork.artist.name || artwork.artistName}</Link>
            </p>
          ) : (
            <p className="text-lg text-on-surface-variant">{artwork.artistName}</p>
          )}
          <p className="font-display text-3xl">{formatInrFromPaise(artwork.pricePaise)}</p>
          <p className="text-sm text-patina">INR. Displayed from server paise. Acquisition does not include live payment in this release.</p>
          <AddToCartButton artworkId={artwork.id} purchasable={artwork.isPurchasable} nextPath={`/artwork/${artwork.id}`} />
          <AddToWishlistButton artworkId={artwork.id} saved={saved} nextPath={`/artwork/${artwork.id}`} />
          <GuidedLookLauncher artwork={artwork} />
          <MasterpieceStoryLauncher artwork={artwork} />
          <Button href={`${LIVE_STUDIO_VIEWING_ROUTE}?artwork=${artwork.id}`} variant="secondary" className="w-full">
            Book a live viewing
          </Button>
          {whatsappHref ? (
            <a
              className="btn-primary w-full"
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              {enquiry.buttonLabel || DEFAULT_WHATSAPP_BUTTON_LABEL}
            </a>
          ) : null}
          <dl className="space-y-4 border-t border-fillet pt-6">
            <Spec label="Medium" value={artwork.medium} />
            <Spec label="Material" value={artwork.material} />
            <Spec label="Technique" value={artwork.technique} />
            <Spec label="Dimensions" value={dimensions} />
            <Spec label="Year" value={artwork.yearCreated} />
            <Spec label="Availability" value={`${artwork.availableQuantity ?? '—'} available`} />
          </dl>
          </Reveal>
        </aside>
      </div>

      {(artwork.story || artwork.description) ? (
        <section className="mt-16 md:mt-20 w-full">
          <Reveal className="space-y-5">
          <p className="label-md text-patina">Curatorial monograph</p>
          <h2 className="font-display text-3xl md:text-5xl italic leading-tight">The artwork’s story</h2>
          <p className="text-[15px] md:text-base leading-7 whitespace-pre-wrap">
            {artwork.story || artwork.description}
          </p>
          </Reveal>
        </section>
      ) : null}

      {publicMedia.length > 0 ? (
        <section className="mt-16">
          <h2 className="font-display text-2xl mb-4">Public media</h2>
          <ul className="space-y-2 text-sm">
            {publicMedia.map((item) => (
              <li key={item.id}>{item.mediaType} · {item.originalFilename || item.storagePath}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {privateMedia.length > 0 ? (
        <section className="mt-10">
          <h2 className="font-display text-2xl mb-4">Private documents</h2>
          <p className="notice">
            Certificate and document records exist, but signed download URLs are not available from the API. Files are not exposed in the browser.
          </p>
        </section>
      ) : null}
    </div>
  );
}

function Spec({ label, value }) {
  if (!value) {
    return null;
  }
  return (
    <div className="flex justify-between gap-6 border-b border-fillet pb-3">
      <dt className="label-md text-patina">{label}</dt>
      <dd className="text-sm text-right">{value}</dd>
    </div>
  );
}
