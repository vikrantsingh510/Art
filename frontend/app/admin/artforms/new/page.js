import { ArtformForm } from '@/components/artform-form';
import { requireAdmin } from '@/lib/session';

export const metadata = { title: 'New artform' };

export default async function NewArtformPage() {
  await requireAdmin();

  return (
    <div className="space-y-8">
      <div>
        <p className="label-sm text-patina">Living tradition</p>
        <h1 className="font-display text-4xl mt-2">Create artform</h1>
      </div>
      <ArtformForm mode="create" />
    </div>
  );
}
