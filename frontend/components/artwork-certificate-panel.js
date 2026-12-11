'use client';

import { useState } from 'react';
import { createBrowserArtApi, getBrowserAccessToken } from '@/lib/browser-api';
import { ApiClientError } from '@/lib/api-client';
import { formatCertificateIssueDate } from '@/lib/certificate-verify';
import { pendingButtonProps } from '@/lib/pending-action';
import { ButtonLoader } from '@/components/loading';
import { Field, Notice } from '@/components/ui';

function fingerprintPreview(sha256) {
  const hex = String(sha256 || '');
  if (hex.length < 24) {
    return hex;
  }
  return `${hex.slice(0, 16)}…${hex.slice(-8)}`;
}

export function ArtworkCertificatePanel({ artworkId, initialState = null, initialEvents = [] }) {
  const [state, setState] = useState(initialState);
  const [events, setEvents] = useState(initialEvents);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [pendingAction, setPendingAction] = useState('');

  async function load() {
    const api = await createBrowserArtApi();
    const data = await api.adminArtworkCertificate(artworkId);
    setState(data);
    const certificate = data.activeCertificate || data.latestCertificate;
    if (certificate?.id) {
      const history = await api.adminCertificateEvents(certificate.id);
      setEvents(Array.isArray(history) ? history : []);
    } else {
      setEvents([]);
    }
  }

  async function run(action, task) {
    if (pendingAction) {
      return;
    }
    setPendingAction(action);
    setError('');
    try {
      await task();
      await load();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught.message : 'The certificate action failed.');
    } finally {
      setPendingAction('');
    }
  }

  const certificate = state?.activeCertificate || state?.latestCertificate;
  const canIssue = Boolean(state?.eligibility?.eligible);
  const canRevoke = certificate?.status === 'issued';
  const canReissue = certificate?.status === 'revoked' && Boolean(state?.eligibility?.eligible);
  const canRetryDocument = certificate && certificate.documentStatus !== 'ready';
  const busy = Boolean(pendingAction);

  async function downloadPdf() {
    const token = await getBrowserAccessToken();
    const api = await createBrowserArtApi();
    const { blob, fileName } = await api.adminDownloadCertificateDocument(certificate.id, { token });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="certificate-admin" aria-labelledby="certificate-admin-title">
      <h2 id="certificate-admin-title" className="font-display text-2xl">Certificate of Authenticity</h2>
      <p className="mt-2 text-sm text-on-surface-variant max-w-2xl">
        Issuance records a trusted snapshot and original-image hash in the house registry. That fingerprint is not independent proof of physical authenticity.
      </p>

      {error ? <div className="notice notice-error mt-4">{error}</div> : null}

      {!state ? (
        <p className="mt-4 text-sm text-on-surface-variant">Certificate status is unavailable.</p>
      ) : (
        <div className="mt-6 space-y-5">
          {state.eligibility && !state.eligibility.eligible && !certificate ? (
            <Notice>{state.eligibility.reason}</Notice>
          ) : null}

          {certificate ? (
            <dl className="certificate-admin-facts">
              <div>
                <dt>Status</dt>
                <dd>{certificate.status}</dd>
              </div>
              <div>
                <dt>Public number</dt>
                <dd>{certificate.publicNumber}</dd>
              </div>
              <div>
                <dt>Issued</dt>
                <dd>{formatCertificateIssueDate(certificate.issuedAt)}</dd>
              </div>
              <div>
                <dt>Fingerprint</dt>
                <dd>{fingerprintPreview(certificate.fingerprintSha256)}</dd>
              </div>
              <div>
                <dt>Document</dt>
                <dd>{certificate.documentStatus}</dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm text-on-surface-variant">No certificate has been issued for this artwork.</p>
          )}

          {certificate?.imageIntegrity?.warning ? (
            <Notice tone="error">{certificate.imageIntegrity.warning}</Notice>
          ) : null}

          {canRevoke ? (
            <div className="certificate-admin-reason">
              <Field
                label="Revocation reason"
                htmlFor="certificate-revocation-reason"
                hint="Required. At least 8 characters, recorded with the revocation."
              >
                <textarea
                  id="certificate-revocation-reason"
                  className="field-input"
                  name="revocationReason"
                  rows={4}
                  maxLength={500}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  disabled={busy}
                  required
                  placeholder="Why is this certificate being revoked?"
                />
              </Field>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3">
            {canIssue && !canReissue ? (
              <button
                className="btn-primary"
                type="button"
                {...pendingButtonProps(busy)}
                onClick={() => run('issue', async () => {
                  const api = await createBrowserArtApi();
                  await api.adminIssueArtworkCertificate(artworkId);
                })}
              >
                {pendingAction === 'issue' ? <ButtonLoader label="Issuing" /> : 'Issue certificate'}
              </button>
            ) : null}
            {canRevoke ? (
              <button
                className="btn-secondary"
                type="button"
                {...pendingButtonProps(busy || reason.trim().length < 8)}
                onClick={() => run('revoke', async () => {
                  const api = await createBrowserArtApi();
                  await api.adminRevokeCertificate(certificate.id, { reason: reason.trim() });
                  setReason('');
                })}
              >
                {pendingAction === 'revoke' ? <ButtonLoader label="Revoking" /> : 'Revoke certificate'}
              </button>
            ) : null}
            {canReissue ? (
              <button
                className="btn-primary"
                type="button"
                {...pendingButtonProps(busy)}
                onClick={() => run('reissue', async () => {
                  const api = await createBrowserArtApi();
                  await api.adminReissueCertificate(certificate.id);
                })}
              >
                {pendingAction === 'reissue' ? <ButtonLoader label="Reissuing" /> : 'Reissue certificate'}
              </button>
            ) : null}
            {canRetryDocument ? (
              <button
                className="btn-secondary"
                type="button"
                {...pendingButtonProps(busy)}
                onClick={() => run('document', async () => {
                  const api = await createBrowserArtApi();
                  await api.adminRetryCertificateDocument(certificate.id);
                })}
              >
                {pendingAction === 'document' ? <ButtonLoader label="Generating" /> : 'Retry PDF'}
              </button>
            ) : null}
            {certificate?.documentReady ? (
              <button
                className="btn-secondary"
                type="button"
                {...pendingButtonProps(busy)}
                onClick={() => run('download', downloadPdf)}
              >
                {pendingAction === 'download' ? <ButtonLoader label="Preparing" /> : 'Download PDF'}
              </button>
            ) : null}
          </div>

          {events.length > 0 ? (
            <div>
              <h3 className="label-md text-patina">History</h3>
              <ol className="certificate-admin-history">
                {events.map((event) => (
                  <li key={event.id}>
                    <span>{event.eventType}</span>
                    <time dateTime={event.createdAt}>{formatCertificateIssueDate(event.createdAt)}</time>
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
