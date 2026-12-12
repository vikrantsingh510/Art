import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ADMIN_NAV_LINKS } from '../lib/admin-nav.js';
import { blogCoverStoragePath, isBlogCoverPath } from '../lib/blog-cover.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('customer navigation includes Journal at /journal', () => {
  const nav = read('lib/storefront-nav.js');
  const mobile = read('components/mobile-nav.js');
  const footer = read('components/site-footer.js');
  for (const source of [nav, mobile, footer]) {
    assert.match(source, /href: '\/journal'|href="\/journal"/);
    assert.match(source, /Journal/);
  }
});

test('admin navigation includes Journal at /admin/blogs', () => {
  assert.equal(
    ADMIN_NAV_LINKS.some((link) => link.href === '/admin/blogs' && link.label === 'Journal'),
    true,
  );
});

test('journal listing and detail pages set metadata, canonical URLs and cover Open Graph', () => {
  const listing = read('app/(gallery)/journal/page.js');
  const detail = read('app/(gallery)/journal/[slug]/page.js');
  assert.match(listing, /title: 'Journal'/);
  assert.match(listing, /journalCanonical\('\/journal'\)/);
  assert.match(listing, /openGraph/);
  assert.match(detail, /generateMetadata/);
  assert.match(detail, /loadBlogBySlug/);
  assert.match(detail, /journalCanonical\(`\/journal\/\$\{slug\}`\)/);
  assert.match(detail, /openGraph/);
  assert.match(detail, /coverUrl/);
  assert.match(detail, /type: 'article'/);
  assert.match(detail, /notFound\(\)/);
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/journal/[slug]/not-found.js')), true);
});

test('homepage journal teaser uses compact 16:10 cards without changing the listing card', () => {
  const teaser = read('components/homepage-journal-teaser.js');
  const card = read('components/journal-card.js');
  const css = read('app/globals.css');
  const page = read('app/(gallery)/(salon)/page.js');
  const listing = read('app/(gallery)/journal/page.js');

  assert.match(teaser, /Stories, guides and care/);
  assert.match(teaser, /href="\/journal"/);
  assert.match(teaser, /variant="homepage"/);
  assert.match(card, /variant = 'listing'/);
  assert.match(card, /href = `\/journal\/\$\{blog\.slug\}`/);
  assert.match(card, /aspect-\[16\/9\]/);
  assert.match(card, /Read the entry/);
  assert.match(css, /\.home-journal-card-media \{[\s\S]*aspect-ratio:\s*16 \/ 10/);
  assert.match(css, /\.home-journal-card-media img \{[\s\S]*object-fit:\s*cover/);
  assert.match(css, /\.home-journal-grid \{[\s\S]*repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(listing, /<JournalCard key=\{blog\.id\} blog=\{blog\} \/>/);
  assert.doesNotMatch(listing, /variant="homepage"/);
  assert.doesNotMatch(page, /#journal/);
  const journalIndex = page.indexOf('<HomepageJournalTeaser');
  const faqIndex = page.indexOf('<HomepageFaq faq={faq} />');
  const advisoryIndex = page.indexOf('<HomepageAdvisory');
  assert.ok(journalIndex > 0 && journalIndex < faqIndex);
  assert.ok(faqIndex > 0 && faqIndex < advisoryIndex);
});

test('journal detail links related artworks to /artwork/{id}', () => {
  const detail = read('app/(gallery)/journal/[slug]/page.js');
  const card = read('components/artwork-card.js');
  const view = read('components/artwork-card-view.js');
  const journalCard = read('components/journal-card.js');
  assert.match(detail, /ArtworkCard/);
  assert.match(detail, /blog\.artworks/);
  assert.match(detail, /priority/);
  assert.match(detail, /editorial-image-hover/);
  assert.match(journalCard, /editorial-image-hover/);
  assert.match(journalCard, /editorial-card-title/);
  assert.match(card, /ArtworkCardView/);
  assert.match(view, /href=\{`\/artwork\/\$\{artwork\.id\}`\}/);
  assert.match(view, /hover=\{false\}/);
});

test('cover upload uses the artwork-images blogs/{blogId}/cover.{ext} prefix', () => {
  const blogId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  assert.equal(blogCoverStoragePath(blogId, 'hero.WEBP'), `blogs/${blogId}/cover.webp`);
  assert.equal(isBlogCoverPath(blogId, `blogs/${blogId}/cover.webp`), true);
  const form = read('components/blog-form.js');
  const upload = read('lib/artwork-image-upload.js');
  assert.match(form, /blogCoverStoragePath/);
  assert.match(form, /uploadArtworkImageFile/);
  assert.match(form, /useArtworkImageConstraints/);
  assert.match(form, /retryConstraints/);
  assert.match(upload, /ARTWORK_IMAGES_BUCKET/);
  assert.doesNotMatch(form, /service_role|SERVICE_ROLE/);
  assert.doesNotMatch(read('lib/blog-cover.js'), /service_role|SERVICE_ROLE/);
});
