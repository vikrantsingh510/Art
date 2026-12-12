import Link from 'next/link';
import { EmptyState, ErrorState } from '@/components/states';
import { api } from '@/lib/api';
import { COMMISSION_ROUTE, statusLabel } from '@/lib/commission-an-artist';
import { requireUser } from '@/lib/session';

export const metadata = { title: 'Commissions' };

export default async function AccountCommissionsPage() {
  const { token } = await requireUser();
  let data = { items: [] };
  let loadError = null;
  try {
    data = await api.listMyCommissions({ token });
  } catch (error) {
    loadError = error;
  }
  const items = Array.isArray(data.items) ? data.items : [];

  return (
    <div className="space-y-8" data-testid="account-commissions">
      <div>
        <p className="label-sm text-patina">Account</p>
        <h1 className="font-display text-4xl mt-2">Commission requests</h1>
      </div>
      {loadError ? <ErrorState error={loadError} retryHref="/account/commissions" /> : null}
      {!loadError && items.length === 0 ? (
        <EmptyState
          title="No commission briefs yet"
          description="When you send a brief while signed in, it will appear here."
        />
      ) : null}
      {!loadError && items.length > 0 ? (
        <ul className="space-y-4">
          {items.map((item) => (
            <li key={item.reference} className="border border-fillet p-5">
              <p className="label-sm text-patina">{item.reference}</p>
              <p className="font-display text-2xl mt-1">{item.artist?.name || 'Commission'}</p>
              <p className="text-sm text-on-surface-variant mt-2">
                {statusLabel(item.status)}
                {item.artform?.name ? ` · ${item.artform.name}` : ''}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      <Link className="btn-secondary inline-flex" href={COMMISSION_ROUTE}>Start a commission</Link>
    </div>
  );
}
