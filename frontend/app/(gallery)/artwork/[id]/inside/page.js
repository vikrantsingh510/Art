import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MasterpieceStoryExperience } from '@/components/masterpiece-story-experience';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { ErrorState } from '@/components/states';
import { ApiClientError } from '@/lib/api';
import { loadArtworkById, loadMasterpieceStory } from '@/lib/gallery-entity-loaders';
import { MASTERPIECE_STORY_DEFAULT_LABEL } from '@/lib/masterpiece-story';

export async function generateMetadata({ params }) {
  const { id } = await params;
  try {
    const artwork = await loadArtworkById(id);
    return { title: `Inside ${artwork.title}` };
  } catch {
    return { title: 'Inside a masterpiece' };
  }
}

export default async function ArtworkMasterpieceStoryPage({ params }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    notFound();
  }

  let artwork;
  try {
    artwork = await loadArtworkById(id);
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) {
      notFound();
    }
    return (
      <div className="page-shell py-16">
        <ErrorState error={error} retryHref={`/artwork/${id}/inside`} />
      </div>
    );
  }

  if (artwork.masterpieceStoryAvailable !== true) {
    notFound();
  }

  let story;
  try {
    story = await loadMasterpieceStory(id);
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 404) {
      notFound();
    }
    return (
      <div className="page-shell py-16">
        <ErrorState error={error} retryHref={`/artwork/${id}/inside`} />
      </div>
    );
  }

  if (!story?.steps?.length) {
    notFound();
  }

  return (
    <div data-testid="masterpiece-story-page">
      <div className="page-shell pt-6">
        <SiteBreadcrumbs
          items={[
            { href: '/', label: 'Home' },
            { href: '/explore', label: 'Shop' },
            { href: `/artwork/${artwork.id}`, label: artwork.title },
            { label: 'Inside a masterpiece' },
          ]}
        />
      </div>
      <section className="masterpiece-intro">
        <div className="page-shell">
          <p className="label-sm text-patina">{story.label || MASTERPIECE_STORY_DEFAULT_LABEL}</p>
          <h1 className="font-display text-4xl md:text-5xl italic leading-tight mt-2">{story.heading}</h1>
          <p className="mt-4 max-w-2xl text-[15px] md:text-base leading-7 text-on-surface-variant">
            {story.description}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a className="btn-primary" href="#masterpiece-story">View the work</a>
            <Link className="btn-secondary" href={`/artwork/${artwork.id}`}>Artwork details</Link>
          </div>
        </div>
      </section>
      <div id="masterpiece-story">
        <MasterpieceStoryExperience artwork={artwork} story={story} />
      </div>
      <section className="masterpiece-coda">
        <div className="page-shell split-cta">
          <div>
            <p className="label-sm text-patina">Make it yours</p>
            <h2 className="font-display text-3xl mt-2">{artwork.title}</h2>
            <p className="mt-2 text-sm text-on-surface-variant">{artwork.artistName}</p>
          </div>
          <Link className="btn-primary" href={`/artwork/${artwork.id}`}>View and buy</Link>
        </div>
      </section>
    </div>
  );
}
