'use client';

import { useMemo, useState } from 'react';
import { createBrowserArtApi } from '@/lib/browser-api';
import { ApiClientError } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { pendingButtonProps } from '@/lib/pending-action';
import { showToast } from '@/lib/toast';
import { ActionStatus, ButtonLoader } from './loading';
import { EmptyState } from './states';
import { Button, Field, Notice } from './ui';

function statusLabel(status) {
  return status === 'active' ? 'Active' : 'Pending';
}

function clientGrantEmailError(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!email) {
    return 'Enter an email address.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Enter a valid email address.';
  }
  const domain = email.slice(email.lastIndexOf('@') + 1);
  if (domain !== 'gmail.com' && domain !== 'googlemail.com') {
    return 'Administrator invitations must use a Gmail address (gmail.com or googlemail.com).';
  }
  return '';
}

export function AdministratorsManager({
  initialItems = [],
  currentUserId = '',
  currentEmail = '',
}) {
  const [items, setItems] = useState(() => (Array.isArray(initialItems) ? initialItems : []));
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [revokingId, setRevokingId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [fieldError, setFieldError] = useState('');

  const sorted = useMemo(
    () => [...items].sort((left, right) => {
      const leftTime = new Date(left.createdAt || 0).getTime();
      const rightTime = new Date(right.createdAt || 0).getTime();
      return rightTime - leftTime;
    }),
    [items],
  );

  async function refresh(client) {
    const data = await client.adminAdministrators();
    setItems(Array.isArray(data?.items) ? data.items : []);
  }

  async function handleAdd(event) {
    event.preventDefault();
    const nextEmail = email.trim();
    const nextFieldError = clientGrantEmailError(nextEmail);
    if (nextFieldError) {
      setFieldError(nextFieldError);
      return;
    }

    setPending(true);
    setError('');
    setMessage('');
    setFieldError('');

    try {
      const client = await createBrowserArtApi();
      await client.createAdminAdministrator({ email: nextEmail });
      await refresh(client);
      setEmail('');
      const nextMessage = 'Administrator grant saved. They receive access after signing in with this Google account.';
      setMessage(nextMessage);
      showToast({ type: 'success', message: nextMessage });
    } catch (saveError) {
      const nextError = saveError instanceof ApiClientError
        ? saveError.message
        : 'The administrator grant could not be saved.';
      setError(nextError);
      showToast({ type: 'error', message: nextError });
    } finally {
      setPending(false);
    }
  }

  async function handleRevoke(grant) {
    if (!grant?.id || grant.canRevoke === false) {
      return;
    }

    const confirmed = window.confirm(
      `Revoke console access for ${grant.email}? Their customer account will remain. They will no longer be able to use admin-only features.`,
    );
    if (!confirmed) {
      return;
    }

    setRevokingId(grant.id);
    setError('');
    setMessage('');

    try {
      const client = await createBrowserArtApi();
      await client.revokeAdminAdministrator(grant.id);
      await refresh(client);
      const nextMessage = 'Administrator access revoked.';
      setMessage(nextMessage);
      showToast({ type: 'success', message: nextMessage });
    } catch (revokeError) {
      const nextError = revokeError instanceof ApiClientError
        ? revokeError.message
        : 'The administrator grant could not be revoked.';
      setError(nextError);
      showToast({ type: 'error', message: nextError });
    } finally {
      setRevokingId('');
    }
  }

  return (
    <div className="space-y-10">
      <section className="max-w-xl space-y-4">
        <h2 className="font-display text-2xl">Add administrator</h2>
        <p className="text-sm text-on-surface-variant">
          They will receive administrator access after signing in with this Google account.
        </p>
        <form className="space-y-4" onSubmit={handleAdd}>
          <Field label="Gmail address" htmlFor="admin-grant-email" error={fieldError}>
            <input
              id="admin-grant-email"
              className="field-input w-full"
              type="email"
              name="email"
              autoComplete="off"
              inputMode="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldError) {
                  setFieldError('');
                }
              }}
              placeholder="name@gmail.com"
              disabled={pending}
            />
          </Field>
          <Button type="submit" {...pendingButtonProps(pending)}>
            {pending ? <ButtonLoader label="Adding…" /> : 'Add Administrator'}
          </Button>
        </form>
        <ActionStatus pending={pending} pendingLabel="Saving administrator grant" message={message} error={error} />
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl">Current administrators</h2>
        {sorted.length === 0 ? (
          <EmptyState
            title="No administrator grants yet"
            description="Add a Gmail address. The first console operator remains the SQL-provisioned administrator until they are listed here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table w-full text-left text-sm">
              <thead>
                <tr className="label-md text-patina border-b border-fillet">
                  <th className="py-3">Email</th>
                  <th>Status</th>
                  <th>Granted</th>
                  <th>Granted by</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((grant) => {
                  const you = grant.isCurrent || grant.activatedUserId === currentUserId
                    || grant.email === String(currentEmail || '').trim().toLowerCase();
                  const busy = revokingId === grant.id;
                  return (
                    <tr key={grant.id} className="border-b border-fillet align-top">
                      <td data-label="Email" className="py-3 break-all">
                        {grant.email}
                        {you ? <span className="ml-2 label-sm text-patina">You</span> : null}
                      </td>
                      <td data-label="Status">
                        <span className={grant.status === 'active' ? 'text-ink' : 'text-patina'}>
                          {statusLabel(grant.status)}
                        </span>
                      </td>
                      <td data-label="Granted">{formatDate(grant.createdAt)}</td>
                      <td data-label="Granted by">{grant.grantedBy?.fullName || '—'}</td>
                      <td data-label="Action" className="text-right">
                        {grant.canRevoke === false ? (
                          <span className="text-xs text-patina">Last administrator</span>
                        ) : (
                          <button
                            type="button"
                            className="text-link"
                            onClick={() => handleRevoke(grant)}
                            {...pendingButtonProps(busy || pending)}
                          >
                            {busy ? 'Revoking…' : 'Revoke'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Notice>
          Revoking removes console access only. Collector carts, orders and the customer role remain.
        </Notice>
      </section>
    </div>
  );
}
