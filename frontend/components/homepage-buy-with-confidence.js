import Image from 'next/image';
import Link from 'next/link';
import { HomepageSectionHeading } from '@/components/homepage-section-heading';
import { Reveal } from '@/components/reveal';
import {
  HOMEPAGE_BUY_WITH_CONFIDENCE,
  liveBuyWithConfidenceFeatures,
} from '@/lib/homepage-buy-with-confidence';

export function HomepageBuyWithConfidence({
  viewingRequestAvailable = false,
  rakingLightArtworkHref = null,
  masterpieceStoryArtworkHref = null,
  commissionAvailable = false,
  artDnaAvailable = false,
  handSignsArtworkHref = null,
} = {}) {
  const features = liveBuyWithConfidenceFeatures({
    viewingRequestAvailable,
    rakingLightArtworkHref,
    masterpieceStoryArtworkHref,
    commissionAvailable,
    artDnaAvailable,
    handSignsArtworkHref,
  });
  if (features.length === 0) {
    return null;
  }

  return (
    <section
      className="home-band home-band-dark"
      aria-labelledby={HOMEPAGE_BUY_WITH_CONFIDENCE.titleId}
      data-testid="homepage-buy-with-confidence"
    >
      <div className="page-shell">
        <HomepageSectionHeading
          kick={HOMEPAGE_BUY_WITH_CONFIDENCE.kick}
          title={HOMEPAGE_BUY_WITH_CONFIDENCE.title}
          titleId={HOMEPAGE_BUY_WITH_CONFIDENCE.titleId}
          description={HOMEPAGE_BUY_WITH_CONFIDENCE.description}
        />
        <Reveal>
          <div className="home-confidence-grid" data-count={features.length}>
            {features.map((feature) => (
              <Link
                key={feature.id}
                href={feature.href}
                className="home-confidence-card"
                data-confidence-feature={feature.id}
              >
                <span className="home-confidence-art">
                  {feature.imageSrc ? (
                    <Image
                      src={feature.imageSrc}
                      alt={feature.imageAlt || ''}
                      fill
                      unoptimized
                      sizes="(min-width: 1024px) 22vw, (min-width: 768px) 44vw, 100vw"
                      className="object-cover"
                    />
                  ) : null}
                </span>
                <span className="home-confidence-body">
                  <span className="home-confidence-kicker">Proof of the hand</span>
                  <b>{feature.title}</b>
                  <span className="home-confidence-copy">{feature.description}</span>
                  <span className="home-confidence-cta">{feature.cta} →</span>
                </span>
              </Link>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
