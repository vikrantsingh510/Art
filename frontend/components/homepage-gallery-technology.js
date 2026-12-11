import Link from 'next/link';
import { ArtFinderLauncher } from '@/components/art-finder-launcher';
import { GuidedLookLauncher } from '@/components/guided-look-launcher';
import {
  IconFoldedMap,
  IconLayoutGrid,
  IconMessage,
  IconPalette,
  IconPlayCircle,
  IconScanFrame,
  IconSearchMinus,
  IconSearchPlus,
  IconShieldCheck,
} from '@/components/icons';
import { HomepageSectionHeading } from '@/components/homepage-section-heading';
import { Reveal } from '@/components/reveal';
import {
  HOMEPAGE_GALLERY_TECHNOLOGY,
  HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES,
} from '@/lib/homepage-gallery-technology';

const TOOL_ICONS = {
  message: IconMessage,
  layout: IconLayoutGrid,
  play: IconPlayCircle,
  scan: IconScanFrame,
  map: IconFoldedMap,
  palette: IconPalette,
  'search-plus': IconSearchPlus,
  'search-minus': IconSearchMinus,
  shield: IconShieldCheck,
};

function GalleryToolIcon({ name }) {
  const Icon = TOOL_ICONS[name];
  if (!Icon) {
    return null;
  }
  return <Icon className="home-tool-glyph" />;
}

export function HomepageGalleryTechnology({ deepZoomHref = null } = {}) {
  return (
    <section className="home-band" aria-labelledby={HOMEPAGE_GALLERY_TECHNOLOGY.titleId}>
      <div className="page-shell">
        <HomepageSectionHeading
          kick={HOMEPAGE_GALLERY_TECHNOLOGY.kick}
          title={HOMEPAGE_GALLERY_TECHNOLOGY.title}
          titleId={HOMEPAGE_GALLERY_TECHNOLOGY.titleId}
          description={HOMEPAGE_GALLERY_TECHNOLOGY.description}
        />
        <Reveal>
          <div className="home-tools">
            {HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES.map((feature) => {
              const body = (
                <>
                  <span className="home-tool-icon" aria-hidden="true">
                    <GalleryToolIcon name={feature.icon} />
                  </span>
                  <h3 className="font-display">{feature.title}</h3>
                  <p>{feature.description}</p>
                </>
              );
              if (feature.id === 'guided-look') {
                return (
                  <GuidedLookLauncher key={feature.id} variant="tool">
                    {body}
                  </GuidedLookLauncher>
                );
              }
              if (feature.id === 'art-finder') {
                return (
                  <ArtFinderLauncher key={feature.id}>
                    {body}
                  </ArtFinderLauncher>
                );
              }
              const href = feature.id === 'deep-zoom' ? (deepZoomHref || feature.href) : feature.href;
              if (href) {
                return (
                  <Link
                    key={feature.id}
                    href={href}
                    className="home-tool"
                    data-gallery-tool={feature.id}
                  >
                    {body}
                  </Link>
                );
              }
              return (
                <article
                  key={feature.id}
                  className="home-tool"
                  data-gallery-tool={feature.id}
                >
                  {body}
                </article>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
