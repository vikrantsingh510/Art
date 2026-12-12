import Link from 'next/link';
import { partitionCustomerViewings } from '@/lib/account-viewings';
import { api } from '@/lib/api';
import { requireUser } from '@/lib/session';

export const metadata = { title: 'Account' };

export default async function AccountPage() {
  const { user, token } = await requireUser();
  let upcomingCount = null;
  try {
    const data = await api.listMyViewings({ token });
    upcomingCount = partitionCustomerViewings(data?.items || []).upcoming.length;
  } catch {
    upcomingCount = null;
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-4xl">Welcome</h1>
      <p className="text-on-surface-variant">
        {user.isAdmin ? 'You have curatorial console access.' : 'You are signed in as a collector.'}
      </p>
      <div className="grid md:grid-cols-2 gap-6">
        <Link href="/account/viewings" className="editorial-card-link border border-fillet p-6">
          <p className="label-md text-patina">Studio viewings</p>
          <p className="editorial-card-title font-display text-2xl mt-2">Private appointments</p>
          <p className="text-sm text-on-surface-variant mt-3">
            Manage upcoming live studio viewings, confirmation status, and meeting details.
            {typeof upcomingCount === 'number'
              ? ` ${upcomingCount} upcoming viewing${upcomingCount === 1 ? '' : 's'}.`
              : ''}
          </p>
        </Link>
        <Link href="/account/commissions" className="editorial-card-link border border-fillet p-6">
          <p className="label-md text-patina">Commissions</p>
          <p className="editorial-card-title font-display text-2xl mt-2">Artist briefs</p>
          <p className="text-sm text-on-surface-variant mt-3">
            Briefs you sent while signed in, with their salon status.
          </p>
        </Link>
        <Link href="/account/art-dna" className="editorial-card-link border border-fillet p-6">
          <p className="label-md text-patina">Art DNA</p>
          <p className="editorial-card-title font-display text-2xl mt-2">Collector reading</p>
          <p className="text-sm text-on-surface-variant mt-3">
            Traditions and colours from works you loved, saved to this account.
          </p>
        </Link>
        <Link href="/account/orders" className="editorial-card-link border border-fillet p-6">
          <p className="label-md text-patina">Orders</p>
          <p className="editorial-card-title font-display text-2xl mt-2">Reservation history</p>
        </Link>
        <Link href="/cart" className="editorial-card-link border border-fillet p-6">
          <p className="label-md text-patina">Bag</p>
          <p className="editorial-card-title font-display text-2xl mt-2">Works ready to reserve</p>
        </Link>
        <Link href="/account/wishlist" className="editorial-card-link border border-fillet p-6">
          <p className="label-md text-patina">Wishlist</p>
          <p className="editorial-card-title font-display text-2xl mt-2">Saved without holding stock</p>
        </Link>
      </div>
    </div>
  );
}
