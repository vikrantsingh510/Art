import { Button } from '@/components/ui';

export function HomepageAdvisory() {
  return (
    <section className="home-band home-band-dark" aria-labelledby="homepage-advisory-heading">
      <div className="page-shell home-advisory">
        <div>
          <p className="home-kick">For collectors and designers</p>
          <h2 id="homepage-advisory-heading" className="font-display">
            A conversation about the work, before you decide.
          </h2>
          <p>
            Building a hanging, choosing a first original, or asking about a listed work — write to the salon. This is an enquiry, not an online booking form.
          </p>
          <div className="home-advisory-actions">
            <Button href="/contact">Contact the salon</Button>
            <Button href="/about" variant="secondary">About the house</Button>
          </div>
        </div>
      </div>
    </section>
  );
}
