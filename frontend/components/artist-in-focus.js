import Image from 'next/image';
import { ArtistEditorialLinks } from '@/components/artist-editorial-links';
import { ArtworkCard } from '@/components/artwork-card';
import { Reveal } from '@/components/reveal';
import { artistFocusCopy } from '@/lib/homepage-artists';
import { publicStorageUrl } from '@/lib/media';

export function ArtistInFocus({ artist, works = [] }) {
  if (!artist) {
    return null;
  }

  const portraitUrl = publicStorageUrl(artist.profileImagePath);
  const { headline, body } = artistFocusCopy(artist);
  const showStory = Boolean(artist.biography || artist.shortBio);

  return (
    <section aria-labelledby="artist-in-focus-heading" className="w-full">
      <Reveal className="artist-in-focus-frame grid grid-cols-1 lg:grid-cols-2" stagger={2}>
        <div className="artist-in-focus-portrait editorial-image-hover relative bg-charcoal overflow-hidden">
          {portraitUrl ? (
            <Image
              src={portraitUrl}
              alt={artist.profileImageAlt || `Portrait of ${artist.name}`}
              fill
              unoptimized
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover object-[center_20%]"
            />
          ) : (
            <div className="absolute inset-0 bg-charcoal" aria-hidden="true" />
          )}
        </div>
        <div className="artist-in-focus-copy bg-plum text-ivory">
          <div className="artist-in-focus-copy-inner">
            <p className="home-kick">Artist spotlight</p>
            {headline ? (
              <h2
                id="artist-in-focus-heading"
                className="font-display text-[28px] md:text-[34px] lg:text-[38px] leading-[1.2] tracking-[-0.015em] text-ivory"
              >
                {headline}
              </h2>
            ) : (
              <h2
                id="artist-in-focus-heading"
                className="font-display text-[28px] md:text-[34px] lg:text-[38px] leading-[1.2] tracking-[-0.015em] text-ivory"
              >
                {artist.name}
              </h2>
            )}
            {body ? (
              <p className="artist-in-focus-lede text-[15px] md:text-[16px] leading-7 text-ivory/75 font-light">
                {body}
              </p>
            ) : null}
            <div className="space-y-2 pt-2">
              {headline ? (
                <p className="font-display text-xl italic text-ivory">{artist.name}</p>
              ) : null}
              {artist.location ? (
                <p className="label-sm text-bronze">{artist.location}</p>
              ) : null}
            </div>
            <ArtistEditorialLinks artist={artist} showStory={showStory} tone="dark" />
          </div>
        </div>
      </Reveal>
      {Array.isArray(works) && works.length > 0 ? (
        <div className="page-shell home-spotlight-works">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-16">
            {works.map((artwork) => (
              <ArtworkCard key={artwork.id} artwork={artwork} />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
