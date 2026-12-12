import { CommissionAnArtistForm } from '@/components/commission-an-artist-form';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { Button } from '@/components/ui';
import { api, ApiClientError } from '@/lib/api';
import {
  COMMISSION_COPY,
  COMMISSION_ROUTE,
  isCommissionAvailable,
} from '@/lib/commission-an-artist';
import { canonicalFor } from '@/lib/journal-origin';
import { getCurrentUser } from '@/lib/session';

export const metadata = {
  title: 'Commission an artist',
  description: COMMISSION_COPY.description,
};

async function loadOptions() {
  try {
    return await api.getCommissionOptions();
  } catch (error) {
    if (error instanceof ApiClientError) {
      return { available: false, artforms: [], artists: [], sizes: [], rooms: [] };
    }
    return { available: false, artforms: [], artists: [], sizes: [], rooms: [] };
  }
}

export default async function CommissionAnArtistPage() {
  const [options, current, pageUrl] = await Promise.all([
    loadOptions(),
    getCurrentUser().catch(() => ({ user: null })),
    canonicalFor(COMMISSION_ROUTE),
  ]);
  const usable = isCommissionAvailable(options);
  const initialCustomer = current?.user ? {
    fullName: current.user.fullName || current.user.profile?.fullName || '',
    email: current.user.email || '',
    phone: current.user.profile?.phone || '',
  } : null;

  return (
    <div className="commission-page" data-testid="commission-page">
      <div className="page-shell pt-6 md:pt-10">
        <SiteBreadcrumbs
          items={[{ href: '/', label: 'Home' }, { label: COMMISSION_COPY.breadcrumb }]}
        />
        <header className="handmade-intro">
          <p className="label-sm text-patina">{COMMISSION_COPY.kick}</p>
          <h1 className="font-display text-4xl md:text-5xl italic leading-tight mt-2">{COMMISSION_COPY.title}</h1>
          <p className="mt-4 max-w-2xl text-[15px] md:text-base leading-7 text-on-surface-variant">
            {COMMISSION_COPY.description}
          </p>
        </header>
      </div>
      <section className="page-shell pb-16">
        {usable ? (
          <CommissionAnArtistForm options={options} initialCustomer={initialCustomer} />
        ) : (
          <div className="notice" data-testid="commission-unavailable">
            <p>{COMMISSION_COPY.empty}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button href="/artists">Browse artists</Button>
              <Button href="/contact" variant="secondary">Contact the salon</Button>
            </div>
            <p className="sr-only">{pageUrl}</p>
          </div>
        )}
      </section>
    </div>
  );
}
