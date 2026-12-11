import { Notice } from '@/components/ui';

export default function VerifyCertificateLoading() {
  return (
    <div className="page-shell pb-24">
      <Notice>
        <p className="label-md text-patina">Checking the registry</p>
        <p className="mt-2">Looking up this certificate number.</p>
      </Notice>
    </div>
  );
}
