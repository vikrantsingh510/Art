import Link from 'next/link';
import { EmptyState, ErrorState } from '@/components/states';
import { api } from '@/lib/api';
import { ART_DNA_COPY, ART_DNA_ROUTE } from '@/lib/art-dna';
import { requireUser } from '@/lib/session';

export const metadata = { title: 'Art DNA' };

export default async function AccountArtDnaPage() {
  const { token } = await requireUser();
  let data = null;
  let loadError = null;
  try {
    data = await api.getMyArtDna({ token });
  } catch (error) {
    loadError = error;
  }
  const likes = Array.isArray(data?.likedArtworks) ? data.likedArtworks : [];
  const traits = Array.isArray(data?.profile?.traits) ? data.profile.traits : [];

  return (
    <div className="space-y-8" data-testid="account-art-dna">
      <div>
        <p className="label-sm text-patina">Account</p>
        <h1 className="font-display text-4xl mt-2">Art DNA</h1>
        <p className="mt-3 text-sm text-on-surface-variant">{ART_DNA_COPY.disclaimer}</p>
      </div>
      {loadError ? <ErrorState error={loadError} retryHref="/account/art-dna" /> : null}
      {!loadError && likes.length === 0 ? (
        <EmptyState
          title="No collector reading yet"
          description="Love or pass on published works to build a preference profile saved to this account."
          action={<Link className="btn-primary" href={ART_DNA_ROUTE}>Start Art DNA</Link>}
        />
      ) : null}
      {!loadError && likes.length > 0 ? (
        <>
          <p className="label-sm text-patina">Your collector archetype</p>
          <h2 className="font-display text-3xl">{data.profile?.archetype?.label || 'A developing taste'}</h2>
          <ul className="space-y-2 text-sm">
            {traits.filter((trait) => trait.available).map((trait) => (
              <li key={trait.id}>{trait.label}: {trait.percent}%</li>
            ))}
          </ul>
          <p className="label-sm text-patina mt-6">Works you loved</p>
          <ul className="space-y-3">
            {likes.map((item) => (
              <li key={item.id}>
                <Link className="text-link" href={`/artwork/${item.id}`}>{item.title}</Link>
                <span className="sm mute"> · {item.artistName}</span>
              </li>
            ))}
          </ul>
          <Link className="btn-secondary inline-flex" href={ART_DNA_ROUTE}>Retake Art DNA</Link>
        </>
      ) : null}
    </div>
  );
}
