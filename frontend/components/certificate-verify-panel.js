'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  formatCertificateDimensions,
  formatCertificateIssueDate,
  isCertificateNumber,
  normalizeCertificateNumber,
  VERIFICATION_DISCLAIMER,
} from '@/lib/certificate-verify';
import { Button, Field, Notice } from '@/components/ui';
import { ButtonLoader } from '@/components/loading';

function ResultCard({ result }) {
  const valid = result.verificationStatus === 'VALID';
  const dimensions = formatCertificateDimensions(result.dimensions);
  return (
    <section
      className={`certificate-verify-result ${valid ? 'is-valid' : 'is-revoked'}`}
      aria-live="polite"
    >
      <p className="label-sm text-patina">{valid ? 'Valid registry record' : 'Revoked certificate'}</p>
      <h2 className="font-display text-3xl mt-2">
        {valid ? result.artworkTitle || 'Artwork' : result.certificateNumber}
      </h2>
      <dl className="certificate-verify-facts">
        <div>
          <dt>Certificate number</dt>
          <dd>{result.certificateNumber}</dd>
        </div>
        <div>
          <dt>Issue date</dt>
          <dd>{formatCertificateIssueDate(result.issuedAt)}</dd>
        </div>
        {valid ? (
          <>
            <div>
              <dt>Artist</dt>
              <dd>{result.artistName || 'Not recorded at issuance'}</dd>
            </div>
            <div>
              <dt>Medium</dt>
              <dd>{result.medium || 'Not recorded at issuance'}</dd>
            </div>
            {dimensions ? (
              <div>
                <dt>Dimensions</dt>
                <dd>{dimensions}</dd>
              </div>
            ) : null}
          </>
        ) : (
          <div>
            <dt>Revocation date</dt>
            <dd>{formatCertificateIssueDate(result.revokedAt)}</dd>
          </div>
        )}
      </dl>
      {valid && result.thumbnailUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="certificate-verify-thumb"
          src={result.thumbnailUrl}
          alt=""
        />
      ) : null}
      <p className="certificate-verify-note">{VERIFICATION_DISCLAIMER}</p>
    </section>
  );
}

export function CertificateVerifyPanel({
  initialNumber = '',
  initialResult = null,
  initialState = 'idle',
  initialError = '',
} = {}) {
  const router = useRouter();
  const fieldId = useId();
  const [value, setValue] = useState(() => normalizeCertificateNumber(initialNumber));
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState('');

  function onSubmit(event) {
    event.preventDefault();
    const number = normalizeCertificateNumber(value);
    if (!isCertificateNumber(number)) {
      setFormError('Enter a complete Art Nzuri certificate number.');
      return;
    }
    setFormError('');
    setPending(true);
    router.push(`/verify/${encodeURIComponent(number)}`);
  }

  return (
    <div className="certificate-verify">
      <form className="certificate-verify-form" onSubmit={onSubmit} noValidate>
        <Field
          htmlFor={fieldId}
          label="Certificate number"
          hint="Use the grouped number printed on the certificate, beginning with ANZ."
          error={formError}
        >
          <input
            id={fieldId}
            name="certificateNumber"
            className="certificate-verify-number-input"
            autoComplete="off"
            spellCheck="false"
            inputMode="text"
            aria-invalid={Boolean(formError)}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            disabled={pending}
          />
        </Field>
        <Button type="submit" disabled={pending} aria-busy={pending}>
          {pending ? <ButtonLoader label="Verifying" /> : 'Verify certificate'}
        </Button>
      </form>

      {initialState === 'loading' ? (
        <Notice>
          <p className="label-md text-patina">Checking the registry</p>
          <p className="mt-2">Looking up this certificate number.</p>
        </Notice>
      ) : null}

      {initialState === 'VALID' || initialState === 'REVOKED' ? (
        <ResultCard result={initialResult} />
      ) : null}

      {initialState === 'NOT_FOUND' ? (
        <Notice tone="error">
          <p className="label-md">Certificate not found</p>
          <p className="mt-2">No Art Nzuri registry record matches that number.</p>
        </Notice>
      ) : null}

      {initialState === 'UNAVAILABLE' ? (
        <Notice tone="error">
          <p className="label-md">Verification unavailable</p>
          <p className="mt-2">{initialError || 'The authenticity registry cannot be reached right now. Try again shortly.'}</p>
        </Notice>
      ) : null}
    </div>
  );
}
