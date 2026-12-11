import { LiveStudioViewingBooking } from '@/components/live-studio-viewing-booking';
import { Reveal } from '@/components/reveal';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { Button } from '@/components/ui';
import { ApiClientError, api } from '@/lib/api';
import { AUTHENTICITY_LEDGER_ROUTE } from '@/lib/authenticity-ledger';
import { loadArtworkById, loadSiteSettings, loadWhatsappEnquiry } from '@/lib/gallery-entity-loaders';
import { HANDMADE_ROUTE } from '@/lib/handmade';
import { canonicalFor } from '@/lib/journal-origin';
import { getCurrentUser } from '@/lib/session';
import {
  isLiveStudioViewingArtworkId,
  LIVE_STUDIO_VIEWING_COPY,
  LIVE_STUDIO_VIEWING_EXPERIENCE,
  resolveLiveStudioViewingChannels,
  viewingArtworkContext,
} from '@/lib/live-studio-viewing';
import { SIGNS_OF_THE_HAND_ROUTE } from '@/lib/signs-of-the-hand';

export const metadata = {
  title: 'Live studio viewing',
  description: LIVE_STUDIO_VIEWING_COPY.description,
};

async function loadViewingArtwork(rawId) {
  if (!isLiveStudioViewingArtworkId(rawId)) {
    return null;
  }
  try {
    return viewingArtworkContext(await loadArtworkById(rawId));
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) {
      return null;
    }
    return null;
  }
}

async function loadPublishedArtworks() {
  try {
    const data = await api.listArtworks({ limit: 50, status: 'published' });
    return Array.isArray(data.items) ? data.items.map((item) => ({
      id: item.id,
      title: item.title,
      artistName: item.artistName,
    })) : [];
  } catch {
    return [];
  }
}

export default async function LiveStudioViewingPage({ searchParams }) {
  const params = searchParams ? await searchParams : {};
  const [enquiry, settings, artwork, artworks, pageUrl, current] = await Promise.all([
    loadWhatsappEnquiry(),
    loadSiteSettings(),
    loadViewingArtwork(params.artwork),
    loadPublishedArtworks(),
    canonicalFor('/live-studio-viewing'),
    getCurrentUser().catch(() => ({ user: null })),
  ]);
  const initialCustomer = current?.user ? {
    fullName: current.user.fullName || current.user.profile?.fullName || '',
    email: current.user.email || '',
    phone: current.user.profile?.phone || '',
  } : null;
  const channels = resolveLiveStudioViewingChannels({
    enquiry,
    contactEmail: settings.contactEmail,
    artwork,
    pageUrl,
  });

  return (
    <div className="viewing-page" data-testid="live-studio-viewing-page">
      <div className="page-shell pt-6 md:pt-10">
        <SiteBreadcrumbs
          items={[{ href: '/', label: 'Home' }, { label: LIVE_STUDIO_VIEWING_COPY.breadcrumb }]}
        />
        <header className="handmade-intro">
          <p className="home-kick">{LIVE_STUDIO_VIEWING_COPY.kick}</p>
          <h1 className="font-display">{LIVE_STUDIO_VIEWING_COPY.title}</h1>
          <p>{LIVE_STUDIO_VIEWING_COPY.description}</p>
        </header>
      </div>

      <section className="home-band" aria-labelledby="live-studio-viewing-experience-heading">
        <div className="page-shell">
          <h2 id="live-studio-viewing-experience-heading" className="font-display ledger-section-title">
            {LIVE_STUDIO_VIEWING_COPY.experienceTitle}
          </h2>
          <div className="ledger-explainers">
            {LIVE_STUDIO_VIEWING_EXPERIENCE.map((item) => (
              <article key={item.title} className="ledger-explainer">
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-band home-band-soft" aria-labelledby="live-studio-viewing-request-heading">
        <div className="page-shell">
          <Reveal>
            <p className="home-kick">Request, then confirmation</p>
            <h2 id="live-studio-viewing-request-heading" className="font-display ledger-section-title">
              Book a private viewing
            </h2>
            <p className="ledger-demo-disclosure" role="note">
              {LIVE_STUDIO_VIEWING_COPY.disclosure}
            </p>
          </Reveal>
          <LiveStudioViewingBooking
            initialArtwork={artwork}
            artworks={artworks}
            initialCustomer={initialCustomer}
          />
          {channels.available ? (
            <div className="ledger-actions" data-testid="live-studio-viewing-actions">
              {channels.whatsappHref ? (
                <a
                  className="btn-secondary"
                  href={channels.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {LIVE_STUDIO_VIEWING_COPY.whatsappCta}
                </a>
              ) : null}
              {channels.mailtoHref ? (
                <a className="btn-secondary" href={channels.mailtoHref}>
                  {LIVE_STUDIO_VIEWING_COPY.emailCta}
                </a>
              ) : null}
            </div>
          ) : (
            <p className="viewing-fallback" data-testid="live-studio-viewing-fallback" role="status">
              {LIVE_STUDIO_VIEWING_COPY.fallback}
            </p>
          )}
          <div className="ledger-actions">
            <Button href={HANDMADE_ROUTE} variant="secondary">
              {LIVE_STUDIO_VIEWING_COPY.handmadeCta}
            </Button>
            <Button href={SIGNS_OF_THE_HAND_ROUTE} variant="secondary">
              {LIVE_STUDIO_VIEWING_COPY.signsCta}
            </Button>
            <Button href={AUTHENTICITY_LEDGER_ROUTE} variant="secondary">
              {LIVE_STUDIO_VIEWING_COPY.ledgerCta}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
