import { HomepageFaqForm } from '@/components/homepage-faq-form';
import { HomepageHeroForm } from '@/components/homepage-hero-form';
import { SiteSettingsForm } from '@/components/site-settings-form';
import { ErrorState } from '@/components/states';
import { WhatsappSettingsForm } from '@/components/whatsapp-settings-form';
import { api } from '@/lib/api';
import { requireAdmin } from '@/lib/session';
import { EMPTY_SITE_SETTINGS } from '@/lib/site-settings';

export const metadata = { title: 'Settings' };

export default async function AdminSettingsPage() {
  const { token } = await requireAdmin();
  let settings = { enabled: false, e164: '', buttonLabel: '' };
  let loadError = null;
  let hero = { storagePath: null, altText: null, updatedAt: null };
  let heroLoadError = null;
  let faq = null;
  let faqLoadError = null;
  let site = EMPTY_SITE_SETTINGS;
  let siteLoadError = null;
  let featuredArtworks = [];

  try {
    settings = await api.adminWhatsappSettings({ token });
  } catch (error) {
    loadError = error;
  }

  try {
    hero = await api.adminHomepageHeroSettings({ token });
  } catch (error) {
    heroLoadError = error;
  }

  try {
    faq = await api.adminHomepageFaqSettings({ token });
  } catch (error) {
    faqLoadError = error;
  }

  try {
    site = await api.adminSiteSettings({ token });
  } catch (error) {
    siteLoadError = error;
  }

  try {
    const list = await api.adminArtworks({ status: 'published', limit: 50 }, { token });
    featuredArtworks = Array.isArray(list?.items) ? list.items : Array.isArray(list) ? list : [];
  } catch {
    featuredArtworks = [];
  }

  return (
    <div className="space-y-16">
      <div>
        <p className="label-sm text-patina">Atelier ledger</p>
        <h1 className="font-display text-4xl mt-2">Settings</h1>
        <p className="mt-3 max-w-xl text-sm text-on-surface-variant">
          WhatsApp Click-to-Chat opens the salon inbox with a pre-filled enquiry. No WhatsApp Business API or webhooks are used.
        </p>
      </div>
      <section className="space-y-8">
        <div>
          <h2 className="font-display text-3xl">Site settings</h2>
          <p className="mt-3 max-w-xl text-sm text-on-surface-variant">
            Contact, hours and social URLs appear on the storefront only when filled. Empty values are omitted. Announcement lines replace the rotating house messages when filled. Prototype placeholders are rejected.
          </p>
        </div>
        {siteLoadError ? (
          <ErrorState error={siteLoadError} retryHref="/admin/settings" />
        ) : (
          <SiteSettingsForm settings={site} artworks={featuredArtworks} />
        )}
      </section>

      {loadError ? (
        <ErrorState error={loadError} retryHref="/admin/settings" />
      ) : (
        <WhatsappSettingsForm settings={settings} />
      )}

      <section className="space-y-8">
        <div>
          <h2 className="font-display text-3xl">Homepage Hero Banner</h2>
          <p className="mt-3 max-w-xl text-sm text-on-surface-variant">
            Manage up to four homepage hero slides. Each slide has its own photograph, copy and live storefront destinations. Disabled slides stay in this list and never appear on the salon.
          </p>
        </div>
        {heroLoadError ? (
          <ErrorState error={heroLoadError} retryHref="/admin/settings" />
        ) : (
          <HomepageHeroForm hero={hero} />
        )}
      </section>

      <section className="space-y-8">
        <div>
          <h2 className="font-display text-3xl">Homepage FAQ</h2>
          <p className="mt-3 max-w-xl text-sm text-on-surface-variant">
            Manage the collector questions shown on the salon homepage. Inactive items stay in this list and are never exposed publicly.
          </p>
        </div>
        {faqLoadError ? (
          <ErrorState error={faqLoadError} retryHref="/admin/settings" />
        ) : (
          <HomepageFaqForm settings={faq} />
        )}
      </section>
    </div>
  );
}
