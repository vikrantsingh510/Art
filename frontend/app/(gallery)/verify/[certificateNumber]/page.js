import { CertificateVerifyPanel } from '@/components/certificate-verify-panel';
import { PageIntro } from '@/components/ui';
import { api, ApiClientError } from '@/lib/api';
import {
  isCertificateNumber,
  normalizeCertificateNumber,
  verificationStateFromError,
} from '@/lib/certificate-verify';

export const metadata = { title: 'Verify a certificate' };

export default async function VerifyCertificateNumberPage({ params }) {
  const { certificateNumber } = await params;
  const initialNumber = normalizeCertificateNumber(decodeURIComponent(certificateNumber || ''));

  let initialResult = null;
  let initialState = 'NOT_FOUND';
  let initialError = '';

  if (isCertificateNumber(initialNumber)) {
    try {
      initialResult = await api.verifyCertificate(initialNumber);
      initialState = initialResult?.verificationStatus === 'REVOKED' ? 'REVOKED' : 'VALID';
    } catch (error) {
      initialState = verificationStateFromError(error);
      initialError = error instanceof ApiClientError ? error.message : 'Certificate verification is unavailable.';
    }
  }

  return (
    <>
      <PageIntro
        eyebrow="Authenticity registry"
        title="Verify a certificate"
        description="This page is the public destination for Art Nzuri certificate QR codes. Verification checks the house registry snapshot recorded at issuance."
      />
      <div className="page-shell pb-24">
        <CertificateVerifyPanel
          key={initialNumber}
          initialNumber={initialNumber}
          initialResult={initialResult}
          initialState={initialState}
          initialError={initialError}
        />
      </div>
    </>
  );
}
