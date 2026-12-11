import { CertificateVerifyPanel } from '@/components/certificate-verify-panel';
import { PageIntro } from '@/components/ui';

export const metadata = { title: 'Verify a certificate' };

export default function VerifyCertificatePage() {
  return (
    <>
      <PageIntro
        eyebrow="Authenticity registry"
        title="Verify a certificate"
        description="Enter the public certificate number from an Art Nzuri Certificate of Authenticity. Verification checks the house registry; it does not independently prove physical provenance."
      />
      <div className="page-shell pb-24">
        <CertificateVerifyPanel />
      </div>
    </>
  );
}
