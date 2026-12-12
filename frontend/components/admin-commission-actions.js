'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiClientError } from '@/lib/api';
import { COMMISSION_STATUSES, statusLabel } from '@/lib/commission-an-artist';

export function AdminCommissionActions({ request, token }) {
  const router = useRouter();
  const [status, setStatus] = useState(request.status);
  const [adminNotes, setAdminNotes] = useState(request.adminNotes || '');
  const [quotedInr, setQuotedInr] = useState(
    request.quotedPricePaise != null ? String(Math.round(request.quotedPricePaise / 100)) : '',
  );
  const [estimatedTimeline, setEstimatedTimeline] = useState(request.estimatedTimeline || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (busy) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      const trimmedQuote = quotedInr.trim();
      const quotedPricePaise = trimmedQuote === ''
        ? null
        : Math.round(Number(trimmedQuote) * 100);
      if (trimmedQuote !== '' && !Number.isFinite(quotedPricePaise)) {
        throw new Error('Enter a valid quoted amount in rupees, or leave it blank.');
      }
      await api.updateAdminCommission(request.id, {
        status,
        adminNotes: adminNotes.trim() || null,
        quotedPricePaise,
        estimatedTimeline: estimatedTimeline.trim() || null,
      }, { token });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : err.message || 'The update failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="space-y-4"
      data-testid="admin-commission-actions"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      {error ? <p className="text-sm text-error" role="alert">{error}</p> : null}
      <label className="block space-y-2">
        <span className="label-md text-patina">Status</span>
        <select className="field-input" value={status} onChange={(event) => setStatus(event.target.value)}>
          {COMMISSION_STATUSES.map((value) => (
            <option key={value} value={value}>{statusLabel(value)}</option>
          ))}
        </select>
      </label>
      <label className="block space-y-2">
        <span className="label-md text-patina">Internal notes</span>
        <textarea
          className="field-input"
          rows={4}
          value={adminNotes}
          onChange={(event) => setAdminNotes(event.target.value)}
        />
      </label>
      <label className="block space-y-2">
        <span className="label-md text-patina">Quoted price (INR, optional)</span>
        <input
          className="field-input"
          inputMode="decimal"
          value={quotedInr}
          onChange={(event) => setQuotedInr(event.target.value)}
        />
      </label>
      <label className="block space-y-2">
        <span className="label-md text-patina">Estimated timeline (internal)</span>
        <input
          className="field-input"
          value={estimatedTimeline}
          onChange={(event) => setEstimatedTimeline(event.target.value)}
          placeholder="Agreed with the collector outside this form"
        />
      </label>
      <p className="text-sm text-on-surface-variant">
        Quoted price and timeline are salon records only. They are not shown on the public commission form.
      </p>
      <button className="btn-primary" type="submit" disabled={busy}>
        {busy ? 'Saving…' : 'Save admin update'}
      </button>
    </form>
  );
}
