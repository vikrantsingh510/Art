import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArViewer } from '@/components/ar-viewer';
import { ArtworkArPanel } from '@/components/artwork-ar-panel';
import { ArtworkCard } from '@/components/artwork-card';
import { ArtworkGallery } from '@/components/artwork-gallery';
import { ArtworkHandSigns } from '@/components/artwork-hand-signs';
import { ArtworkPdpListen } from '@/components/artwork-pdp-listen';
import { ArtworkPdpShare } from '@/components/artwork-pdp-share';
import { ArtworkRakingLight } from '@/components/artwork-raking-light';
import { ArtworkSizeGuide } from '@/components/artwork-size-guide';
import { AddToCartButton, AddToWishlistButton } from '@/components/collection-actions';
import { PdpPurchaseBar } from '@/components/pdp-purchase-bar';
import { Button } from '@/components/ui';
import { GuidedLookLauncher } from '@/components/guided-look-launcher';
import { MasterpieceStoryLauncher } from '@/components/masterpiece-story-launcher';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { Reveal } from '@/components/reveal';
import { ErrorState } from '@/components/states';
import { ApiClientError } from '@/lib/api';
import { resolveArtworkArAssets } from '@/lib/ar-assets/storefront-storage';
import {
  PDP_CARE_COPY,
  PDP_SHIPPING_COPY,
  PDP_WALL_FRAGMENT,
  pdpAboutText,
  pdpArtistName,
  pdpArtistSlug,
  pdpArtistSubtitle,
  pdpArtformHref,
  pdpArtformLabel,
  pdpDetailRows,
  pdpDispatchCopy,
  pdpEyebrow,
  pdpFramingOptions,
  pdpListenText,
  pdpTrustItems,
} from '@/lib/artwork-pdp';
import { formatDimensions } from '@/lib/format';
import {
  loadArtistBySlug,
  loadArtworkById,
  loadArtworkFavouriteSaved,
  loadRelatedArtworks,
  loadWhatsappEnquiry,
} from '@/lib/gallery-entity-loaders';
import { canonicalFor } from '@/lib/journal-origin';
import { artworkStorefrontImageUrl, publicMediaItems, privateMediaItems, publicStorageUrl } from '@/lib/media';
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
  const artistSlug = pdpArtistSlug(artwork);
  const artistProfile = artistSlug ? await loadArtistBySlug(artistSlug).catch(() => null) : null;
  const related = await loadRelatedArtworks(artwork);
  const whatsappHref = enquiry?.enabled
    ? buildWhatsappEnquiryHref({
      e164: enquiry.e164,
      title: artwork.title,
      id: artwork.id,
      url: pageUrl,
    })
    : null;

  const artformLabel = pdpArtformLabel(artwork);
  const eyebrow = pdpEyebrow(artwork, artistProfile);
  const artistName = pdpArtistName(artwork, artistProfile);
  const artistHref = artistSlug ? `/artists/${artistSlug}` : null;
  const about = pdpAboutText(artwork);
  const listenText = pdpListenText(artwork, artistProfile);
  const detailRows = pdpDetailRows(artwork);
  const framing = pdpFramingOptions();
  const trust = pdpTrustItems();
  const portraitUrl = publicStorageUrl(artistProfile?.profileImagePath);
  const artistSubtitle = pdpArtistSubtitle(artwork, artistProfile);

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
      <section className="pdp">
        <div className="pdp-gallery">
          <ArtworkRakingLight artwork={artwork}>
            <ArtworkGallery key={artwork.id} artwork={artwork} />
          </ArtworkRakingLight>
          {dimensions ? (
            <p className="text-sm text-patina">
              Actual size {dimensions}. The on-screen photograph is illustrative and is not centimetre-accurate.
            </p>
          ) : (
            <p className="text-sm text-patina">
              The on-screen photograph is illustrative. Catalogued width, height and unit are required before size can be stated.
            </p>
          )}
          <p className="pdp-gallery-note">
            <span className="pdp-zoom-touch">Tap image to zoom. </span>
            <span className="pdp-zoom-hover">Hover to magnify. </span>
            Select the image for deep zoom. Magnification uses the original catalogue photograph when it is available.
          </p>
        </div>

        <aside className="pdp-info">
          <Reveal className="pdp-info-inner">
            <SiteBreadcrumbs
              items={[
                { href: '/', label: 'Home' },
                { href: pdpArtformHref(artwork), label: artformLabel || 'Shop' },
                { label: artwork.title },
              ]}
            />
            {eyebrow ? <p className="kick">{eyebrow}</p> : null}
            <h1 className="pdp-title">{artwork.title}</h1>
            {artistName ? (
              artistHref ? (
                <p className="pdp-artist">
                  by <Link href={artistHref} className="text-link">{artistName}</Link>
                </p>
              ) : (
                <p className="pdp-artist">by {artistName}</p>
              )
            ) : null}

            <div className="pdp-trust" data-testid="pdp-trust">
              {trust.map((item) => (
                <Link key={item.id} href={item.href} className="pdp-trust-chip">
                  {item.label}
                </Link>
              ))}
            </div>

            <p className="pdp-price" data-testid="pdp-price">{formatInrFromPaise(artwork.pricePaise)}</p>
            <p className="sm mute">{pdpDispatchCopy(artwork)}</p>
            <p className="text-sm text-patina">INR. Displayed from server paise. Acquisition does not include live payment in this release.</p>

            <p className="pdp-framing-label">Framing</p>
            <div className="pdp-opts" data-testid="pdp-framing">
              {framing.map((option) => (
                <div
                  key={option.id}
                  className="pdp-opt is-on"
                  data-framing={option.id}
                  aria-current="true"
                >
                  <span>{option.label}</span>
                  <span>{option.priceLabel}</span>
                </div>
              ))}
            </div>
            <p className="sm mute">{framing[0]?.note}</p>

            <div className="pdp-inline-acquire space-y-3">
              <AddToCartButton artworkId={artwork.id} purchasable={artwork.isPurchasable} nextPath={`/artwork/${artwork.id}`} />
              <AddToWishlistButton artworkId={artwork.id} saved={saved} nextPath={`/artwork/${artwork.id}`} />
            </div>

            <div className="pdp-actions" data-testid="pdp-collector">
              <a className="pdp-action pdp-action-gold" href={`#${PDP_WALL_FRAGMENT}`}>
                View on your wall
              </a>
              <ArtworkPdpListen text={listenText} />
              <ArtworkPdpShare url={pageUrl} />
              <GuidedLookLauncher artwork={artwork} className="pdp-action" />
              <Link className="pdp-action" href="/verify">
                Digital certificate
              </Link>
              <Button href={`${LIVE_STUDIO_VIEWING_ROUTE}?artwork=${artwork.id}`} variant="secondary" className="pdp-action">
                Book a live viewing
              </Button>
              <MasterpieceStoryLauncher artwork={artwork} className="pdp-action" />
              {whatsappHref ? (
                <a
                  className="pdp-action pdp-action-gold"
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {enquiry.buttonLabel || DEFAULT_WHATSAPP_BUTTON_LABEL}
                </a>
              ) : null}
            </div>

            <div className="pdp-specs">
              <details open>
                <summary>About the work</summary>
                {about ? (
                  <p className="pdp-spec-copy whitespace-pre-wrap">{about}</p>
                ) : (
                  <p className="pdp-spec-copy mute">A curatorial monograph has not been published for this work.</p>
                )}
              </details>
              <details open>
                <summary>Details</summary>
                <dl className="pdp-kv">
                  {detailRows.map((row) => (
                    <div key={row.label} className="pdp-kv-row">
                      <dt>{row.label}</dt>
                      <dd>
                        {row.value}
                        {row.href ? (
                          <>
                            {' · '}
                            <Link href={row.href} className="text-link">{row.hrefLabel || row.href}</Link>
                          </>
                        ) : null}
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
              <details>
                <summary>{PDP_SHIPPING_COPY.title}</summary>
                <p className="pdp-spec-copy">{PDP_SHIPPING_COPY.body}</p>
              </details>
              <details>
                <summary>{PDP_CARE_COPY.title}</summary>
                <p className="pdp-spec-copy">{PDP_CARE_COPY.body}</p>
              </details>
              {publicMedia.length > 0 ? (
                <details>
                  <summary>Additional catalogue files</summary>
                  <ul className="pdp-spec-copy space-y-2">
                    {publicMedia.map((item) => (
                      <li key={item.id}>{item.mediaType} · {item.originalFilename || item.storagePath}</li>
                    ))}
                  </ul>
                </details>
              ) : null}
              {privateMedia.length > 0 ? (
                <details>
                  <summary>Private documents</summary>
                  <p className="notice">
                    Certificate and document records exist, but signed download URLs are not available from the API. Files are not exposed in the browser.
                  </p>
                </details>
              ) : null}
            </div>

            {artistName && artistHref ? (
              <Link href={artistHref} className="pdp-mini" data-testid="pdp-artist-card">
                <span className="pdp-mini-pic">
                  {portraitUrl ? (
                    <Image
                      src={portraitUrl}
                      alt={artistProfile?.profileImageAlt || artistName}
                      width={64}
                      height={64}
                      unoptimized
                    />
                  ) : (
                    <span aria-hidden="true">{artistName.slice(0, 1)}</span>
                  )}
                </span>
                <span>
                  <b>{artistName}</b>
                  {artistSubtitle ? <span className="sm mute">{artistSubtitle}</span> : null}
                </span>
              </Link>
            ) : null}
          </Reveal>
        </aside>
      </section>

      <ArtworkHandSigns artwork={artwork} />
      <PdpPurchaseBar
        artworkId={artwork.id}
        purchasable={artwork.isPurchasable}
        priceLabel={formatInrFromPaise(artwork.pricePaise)}
        saved={saved}
        nextPath={`/artwork/${artwork.id}`}
      />

      <div id={PDP_WALL_FRAGMENT} className="pdp-wall">
        <ArtworkSizeGuide artwork={artwork} visualization={visualization} />
      </div>

      {related.length > 0 ? (
        <section className="pdp-related" aria-labelledby="pdp-related-heading">
          <h2 id="pdp-related-heading" className="pdp-related-title">You may also love</h2>
          <div className="artwork-listing-grid">
            {related.map((item) => (
              <ArtworkCard key={item.id} artwork={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
