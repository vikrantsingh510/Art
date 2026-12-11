import { HandmadeCompareSlider } from '@/components/handmade-compare-slider';
import { Reveal } from '@/components/reveal';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { Button } from '@/components/ui';
import { api } from '@/lib/api';
import {
  HANDMADE_COPY,
  HANDMADE_PROMISES,
  HANDMADE_SIGNS,
  HANDMADE_VERIFY_HREF,
  HANDMADE_VIEWING_HREF,
  selectHandmadeIllustrationArtwork,
} from '@/lib/handmade';
import { selectHomepageArtworks } from '@/lib/homepage-artworks';

export const metadata = {
  title: 'Original or print?',
  description: HANDMADE_COPY.description,
};

async function loadIllustrationArtwork() {
  try {
    const [featured, latest] = await Promise.all([
      api.listArtworks({ featured: 'true', limit: 8 }),
      api.listArtworks({ limit: 8 }),
    ]);
    return selectHandmadeIllustrationArtwork(
      selectHomepageArtworks(featured?.items, latest?.items, { limit: 8 }),
    );
  } catch {
    return null;
  }
}

export default async function HandmadePage() {
  const artwork = await loadIllustrationArtwork();

  return (
    <div className="handmade-page" data-testid="handmade-page">
      <div className="page-shell pt-6 md:pt-10">
        <SiteBreadcrumbs items={[{ href: '/', label: 'Home' }, { label: HANDMADE_COPY.breadcrumb }]} />
        <header className="handmade-intro">
          <p className="home-kick">{HANDMADE_COPY.kick}</p>
          <h1 className="font-display">{HANDMADE_COPY.title}</h1>
          <p>{HANDMADE_COPY.description}</p>
        </header>
      </div>

      <section className="home-band" aria-labelledby="handmade-signs-heading">
        <div className="page-shell">
          <div className="handmade-layout">
            <Reveal>
              <HandmadeCompareSlider artwork={artwork} />
            </Reveal>
            <Reveal>
              <div className="handmade-signs-panel">
                <h2 id="handmade-signs-heading" className="font-display">
                  {HANDMADE_COPY.signsTitle}
                </h2>
                <ol className="handmade-signs">
                  {HANDMADE_SIGNS.map((sign) => (
                    <li key={sign.title}>
                      <b>{sign.title}</b>
                      <span>{sign.body}</span>
                    </li>
                  ))}
                </ol>
                <div className="handmade-actions">
                  <Button href={HANDMADE_VERIFY_HREF}>Verify a certificate</Button>
                  <Button href={HANDMADE_VIEWING_HREF} variant="secondary">
                    Request a viewing
                  </Button>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="home-band home-band-soft" aria-labelledby="handmade-promise-heading">
        <div className="page-shell">
          <p className="home-kick">{HANDMADE_COPY.promiseKick}</p>
          <h2 id="handmade-promise-heading" className="font-display handmade-promise-title">
            {HANDMADE_COPY.promiseTitle}
          </h2>
          <div className="handmade-promises">
            {HANDMADE_PROMISES.map((item) => (
              <article key={item.title} className="handmade-promise">
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
