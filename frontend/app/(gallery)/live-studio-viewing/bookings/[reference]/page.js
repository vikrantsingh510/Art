import { LiveStudioViewingManage } from '@/components/live-studio-viewing-manage';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { LIVE_STUDIO_VIEWING_COPY, LIVE_STUDIO_VIEWING_ROUTE } from '@/lib/live-studio-viewing';

export const metadata = {
  title: 'Manage viewing',
  robots: { index: false, follow: false },
};

export default async function LiveStudioViewingManagePage({ params, searchParams }) {
  const { reference } = await params;
  const query = searchParams ? await searchParams : {};
  const token = typeof query.token === 'string' ? query.token : '';

  return (
    <div className="viewing-page page-shell pt-6 md:pt-10">
      <SiteBreadcrumbs
        items={[
          { href: '/', label: 'Home' },
          { href: LIVE_STUDIO_VIEWING_ROUTE, label: LIVE_STUDIO_VIEWING_COPY.breadcrumb },
          { label: 'Your request' },
        ]}
      />
      {token ? (
        <LiveStudioViewingManage reference={reference} token={token} />
      ) : (
        <p className="viewing-error" role="alert">
          This manage link is missing its secure token.
        </p>
      )}
    </div>
  );
}
