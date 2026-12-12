import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminCommissionActions } from '@/components/admin-commission-actions';
import { ErrorState } from '@/components/states';
import { ApiClientError, api } from '@/lib/api';
import { statusLabel } from '@/lib/commission-an-artist';
import { requireAdmin } from '@/lib/session';

export const metadata = { title: 'Commission request' };

export default async function AdminCommissionDetailPage({ params }) {
  const { id } = await params;
  const { token } = await requireAdmin();
  let request;
  try {
    request = await api.adminCommission(id, { token });
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) {
      notFound();
    }
    return <ErrorState error={error} retryHref={`/admin/commissions/${id}`} />;
  }

  return (
    <div className="space-y-8" data-testid="admin-commission-detail">
      <p className="label-sm text-patina">
        <Link href="/admin/commissions">Commissions</Link>
      </p>
      <h1 className="font-display text-4xl">{request.reference}</h1>
      <p className="text-sm text-on-surface-variant">
        Customer-submitted fields are below. Internal notes, quoted price and timeline are salon-only.
      </p>
      <dl className="grid md:grid-cols-2 gap-4 text-sm">
        <div><dt className="text-patina">Status</dt><dd>{statusLabel(request.status)}</dd></div>
        <div><dt className="text-patina">Artist</dt><dd>{request.artist?.name || '—'}</dd></div>
        <div><dt className="text-patina">Tradition</dt><dd>{request.artform?.name || '—'}</dd></div>
        <div><dt className="text-patina">Size</dt><dd>{request.requestedSizeLabel || request.requestedSize}</dd></div>
        <div><dt className="text-patina">Display</dt><dd>{request.displayLocationLabel || request.displayLocation}</dd></div>
        <div><dt className="text-patina">Colours</dt><dd>{(request.preferredColours || []).join(', ') || '—'}</dd></div>
        <div><dt className="text-patina">Occasion</dt><dd>{request.occasion || '—'}</dd></div>
        <div><dt className="text-patina">Name</dt><dd>{request.customerName}</dd></div>
        <div><dt className="text-patina">Email</dt><dd>{request.customerEmail}</dd></div>
        <div><dt className="text-patina">Phone</dt><dd>{request.customerPhone}</dd></div>
      </dl>
      <section>
        <h2 className="font-display text-2xl mb-2">Collector brief</h2>
        <p className="text-sm whitespace-pre-wrap">{request.brief}</p>
        <p className="text-sm text-on-surface-variant mt-3">Original description</p>
        <p className="text-sm whitespace-pre-wrap">{request.originalDescription}</p>
        <p className="text-sm mt-3"><span className="text-patina">Additional notes:</span> {request.additionalNotes || '—'}</p>
      </section>
      <section>
        <h2 className="font-display text-2xl mb-3">Salon record</h2>
        <AdminCommissionActions request={request} token={token} />
      </section>
    </div>
  );
}
