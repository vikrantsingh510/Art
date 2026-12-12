import { ErrorState } from '@/components/states';
import { AdministratorsManager } from '@/components/administrators-manager';
import { api } from '@/lib/api';
import { requireAdmin } from '@/lib/session';

export const metadata = { title: 'Administrators' };

export default async function AdminAdministratorsPage() {
  const { user, token } = await requireAdmin();
  let data = { items: [], adminCount: 0 };
  let loadError = null;

  try {
    data = await api.adminAdministrators({ token });
  } catch (error) {
    loadError = error;
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="label-sm text-patina">Console access</p>
        <h1 className="font-display text-4xl mt-2">Administrators</h1>
        <p className="mt-3 max-w-2xl text-sm text-on-surface-variant">
          Manage who has access to the Art Nzuri administration console.
        </p>
      </div>
      {loadError ? (
        <ErrorState error={loadError} retryHref="/admin/administrators" />
      ) : (
        <AdministratorsManager
          initialItems={Array.isArray(data?.items) ? data.items : []}
          currentUserId={user.id}
          currentEmail={user.email || ''}
        />
      )}
    </div>
  );
}
