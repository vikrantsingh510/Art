import Image from 'next/image';
import { ArtworkCard } from '@/components/artwork-card';
import { Reveal } from '@/components/reveal';
import { Button } from '@/components/ui';
import {
  artistSpotlightBio,
  artistSpotlightCtaLabel,
  artistSpotlightHref,
  artistSpotlightMeta,
} from '@/lib/homepage-artists';
import { publicStorageUrl } from '@/lib/media';

export function ArtistInFocus({ artist, works = [] }) {
  if (!artist) {
    return null;
  }

  const portraitUrl = publicStorageUrl(artist.profileImagePath);
  const bio = artistSpotlightBio(artist);
  const meta = artistSpotlightMeta(artist, works);
  const ctaLabel = artistSpotlightCtaLabel(artist);
  const eligibleWorks = Array.isArray(works) ? works.filter((artwork) => artwork?.id) : [];
  const workCount = eligibleWorks.length;
  const singleWork = workCount === 1;

  return (
    <section
      className="home-band"
      aria-labelledby="artist-in-focus-heading"
      data-testid="homepage-artist-spotlight"
    >
      <div className="page-shell home-spotlight-shell">
        <Reveal className="home-spotlight" stagger={2}>
          <div className="home-spotlight-artist">
            <p className="home-kick">Artist spotlight</p>
            <div className="home-spotlight-identity">
              <div className="home-spotlight-pic editorial-image-hover">
                {portraitUrl ? (
                  <Image
                    src={portraitUrl}
                    alt={artist.profileImageAlt || `Portrait of ${artist.name}`}
                    fill
                    unoptimized
                    sizes="180px"
                    className="object-cover object-[center_18%]"
                  />
                ) : (
                  <span className="home-spotlight-pic-empty" aria-hidden="true" />
                )}
              </div>
              <div className="home-spotlight-identity-copy">
                <h2 id="artist-in-focus-heading" className="font-display">
                  {artist.name}
                </h2>
                {meta ? <p className="home-spotlight-meta">{meta}</p> : null}
              </div>
            </div>
            {bio ? <p className="home-spotlight-bio">{bio}</p> : null}
            <div className="home-spotlight-cta">
              <Button href={artistSpotlightHref(artist)}>{ctaLabel}</Button>
            </div>
          </div>
          <div className="home-spotlight-works" data-count={String(workCount)}>
            {workCount > 0 ? (
              eligibleWorks.map((artwork) => (
                <ArtworkCard
                  key={artwork.id}
                  artwork={artwork}
                  fit={singleWork ? 'physical' : 'salon'}
                  className="home-spotlight-card"
                  sizes={
                    singleWork
                      ? '(min-width: 1200px) 52vw, (min-width: 768px) 54vw, 92vw'
                      : '(min-width: 1200px) 18vw, (min-width: 768px) 26vw, 92vw'
                  }
                />
              ))
            ) : (
              <p className="home-spotlight-empty">
                No published works from this artist are currently on view.
              </p>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
