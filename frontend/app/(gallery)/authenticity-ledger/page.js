import { AuthenticityLedgerDemo } from '@/components/authenticity-ledger-demo';
import { CertificateVerifyPanel } from '@/components/certificate-verify-panel';
import { Reveal } from '@/components/reveal';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { Button } from '@/components/ui';
import {
  AUTHENTICITY_LEDGER_CAPABILITIES,
  AUTHENTICITY_LEDGER_COPY,
  AUTHENTICITY_LEDGER_EXPLAINERS,
  AUTHENTICITY_LEDGER_VERIFY_HREF,
} from '@/lib/authenticity-ledger';
import { HANDMADE_ROUTE } from '@/lib/handmade';
import { SIGNS_OF_THE_HAND_ROUTE } from '@/lib/signs-of-the-hand';

export const metadata = {
  title: 'Authenticity ledger',
  description: AUTHENTICITY_LEDGER_COPY.description,
};

export default function AuthenticityLedgerPage() {
  return (
    <div className="ledger-page" data-testid="authenticity-ledger-page">
      <div className="page-shell pt-6 md:pt-10">
        <SiteBreadcrumbs
          items={[{ href: '/', label: 'Home' }, { label: AUTHENTICITY_LEDGER_COPY.breadcrumb }]}
        />
        <header className="handmade-intro">
          <p className="home-kick">{AUTHENTICITY_LEDGER_COPY.kick}</p>
          <h1 className="font-display">{AUTHENTICITY_LEDGER_COPY.title}</h1>
          <p>{AUTHENTICITY_LEDGER_COPY.description}</p>
        </header>
      </div>

      <section className="home-band" aria-labelledby="authenticity-ledger-registry-heading">
        <div className="page-shell">
          <h2 id="authenticity-ledger-registry-heading" className="font-display ledger-section-title">
            {AUTHENTICITY_LEDGER_COPY.registryTitle}
          </h2>
          <div className="ledger-explainers">
            {AUTHENTICITY_LEDGER_EXPLAINERS.map((item) => (
              <article key={item.title} className="ledger-explainer">
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-band home-band-soft" aria-labelledby="authenticity-ledger-lookup-heading">
        <div className="page-shell">
          <p className="home-kick">{AUTHENTICITY_LEDGER_COPY.lookupKick}</p>
          <h2 id="authenticity-ledger-lookup-heading" className="font-display ledger-section-title">
            {AUTHENTICITY_LEDGER_COPY.lookupTitle}
          </h2>
          <p className="ledger-lookup-note">{AUTHENTICITY_LEDGER_COPY.lookupNote}</p>
          <CertificateVerifyPanel />
        </div>
      </section>

      <section className="home-band" aria-labelledby="authenticity-ledger-demo-heading">
        <div className="page-shell">
          <div className="ledger-demo-layout">
            <Reveal>
              <p className="home-kick">{AUTHENTICITY_LEDGER_COPY.demoKick}</p>
              <h2 id="authenticity-ledger-demo-heading" className="font-display ledger-section-title">
                {AUTHENTICITY_LEDGER_COPY.demoTitle}
              </h2>
            </Reveal>
            <Reveal>
              <AuthenticityLedgerDemo />
            </Reveal>
          </div>
        </div>
      </section>

      <section className="home-band" aria-labelledby="authenticity-ledger-capabilities-heading">
        <div className="page-shell">
          <p className="home-kick">{AUTHENTICITY_LEDGER_COPY.capabilitiesKick}</p>
          <h2 id="authenticity-ledger-capabilities-heading" className="font-display ledger-section-title">
            {AUTHENTICITY_LEDGER_COPY.capabilitiesTitle}
          </h2>
          <div className="ledger-capabilities">
            {AUTHENTICITY_LEDGER_CAPABILITIES.map((item) => (
              <article key={item.title} className="ledger-capability">
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
          <div className="ledger-actions">
            <Button href={AUTHENTICITY_LEDGER_VERIFY_HREF}>
              {AUTHENTICITY_LEDGER_COPY.verifyCta}
            </Button>
            <Button href={HANDMADE_ROUTE} variant="secondary">
              {AUTHENTICITY_LEDGER_COPY.handmadeCta}
            </Button>
            <Button href={SIGNS_OF_THE_HAND_ROUTE} variant="secondary">
              {AUTHENTICITY_LEDGER_COPY.signsCta}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
