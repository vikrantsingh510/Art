import { HomepageSectionHeading } from '@/components/homepage-section-heading';
import { JournalCard } from '@/components/journal-card';
import { Reveal } from '@/components/reveal';

export function HomepageJournalTeaser({ blogs }) {
  const items = Array.isArray(blogs) ? blogs : [];
  if (items.length === 0) {
    return null;
  }

  return (
    <section
      className="home-band"
      aria-labelledby="homepage-journal-heading"
      data-testid="homepage-journal"
    >
      <div className="page-shell">
        <Reveal stagger={2}>
          <HomepageSectionHeading
            kick="The Journal"
            title="Stories, guides and care"
            titleId="homepage-journal-heading"
            href="/journal"
            linkLabel="Read the journal"
          />
          <div className="home-journal-grid">
            {items.map((blog) => (
              <JournalCard key={blog.id || blog.slug} blog={blog} variant="homepage" />
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
