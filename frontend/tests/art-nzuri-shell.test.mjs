import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  PRICE_BANDS,
  asEntityList,
  categoryExploreHref,
  featuredExploreHref,
  priceBandHref,
  takeNavEntities,
} from '../lib/storefront-nav.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(frontendRoot, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

function exists(relativePath) {
  return fs.existsSync(path.join(frontendRoot, relativePath));
}

test('Phase 0 fonts, metadata and brand assets use Art Nzuri', () => {
  const layout = read('app/layout.js');
  assert.match(layout, /Cormorant_Garamond/);
  assert.match(layout, /Jost/);
  assert.match(layout, /default: 'Art Nzuri'/);
  assert.match(layout, /template: '%s · Art Nzuri'/);
  assert.match(layout, /\/brand\/art-nzuri-emblem\.svg/);
  assert.doesNotMatch(layout, /Maison d'Art|Playfair_Display|Manrope/);

  const css = read('app/globals.css');
  assert.match(css, /--color-plum:\s*#2b1530/);
  assert.match(css, /--color-gold:\s*#b8913f/);
  assert.match(css, /--color-bronze:\s*#b8913f/);
  assert.match(css, /--color-antique:\s*#8f6c26/);
  assert.match(css, /--color-surface:\s*#ffffff/);
  assert.match(css, /html\.nz-dark/);
  assert.match(css, /--paper:\s*#ffffff/);
  assert.match(css, /--color-on-surface:\s*#1f1519/);
  assert.match(css, /--motion-fast:\s*180ms/);
  assert.match(css, /--motion:\s*280ms/);
  assert.match(css, /--motion-slow:\s*400ms/);

  [
    'public/brand/art-nzuri-logo-horizontal.svg',
    'public/brand/art-nzuri-logo-horizontal-reverse.svg',
    'public/brand/art-nzuri-logo-stacked.svg',
    'public/brand/art-nzuri-emblem.svg',
    'app/icon.svg',
  ].forEach((file) => {
    assert.equal(exists(file), true, `missing ${file}`);
  });
});

test('storefront chrome uses Art Nzuri wordmark and live routes only', () => {
  const header = read('components/site-header.js');
  const footer = read('components/site-footer.js');
  const mobile = read('components/mobile-nav.js');
  const mega = read('components/desktop-mega-nav.js');
  const search = read('components/header-search.js');
  const searchModal = read('components/storefront-search-modal.js');
  const bottom = read('components/site-bottom-nav.js');
  const chrome = [header, footer, mobile, mega, search, searchModal, bottom].join('\n');

  assert.match(header, /BrandLogo/);
  assert.match(footer, /BrandLogo/);
  assert.match(header, /STOREFRONT_PRIMARY_LINKS/);
  assert.match(header, /ThemeToggle/);
  assert.match(mega, /href="\/collections"/);
  assert.match(mobile, /href="\/journal"/);
  assert.match(footer, /href="\/journal"/);
  assert.match(search, /action="\/explore"/);
  assert.match(search, /name="q"/);
  assert.match(search, /event\.key !== '\/'/);
  assert.match(searchModal, /event\.key === 'Escape'/);
  assert.match(searchModal, /createLiveSearch/);
  assert.match(searchModal, /signal/);
  assert.match(mobile, /event\.key === 'Escape'/);
  assert.match(mobile, /setOpen\(false\)/);
  assert.match(mobile, /mobile-nav-overlay/);
  assert.match(mega, /featuredExploreHref/);
  assert.match(mega, /categoryExploreHref/);
  assert.match(mega, /priceBandHref/);
  assert.match(footer, /href="\/privacy"/);
  assert.match(footer, /href="\/terms"/);
  assert.match(footer, /href="\/contact"/);
  assert.match(bottom, /href="\/"/);
  assert.match(bottom, /href="\/explore"/);
  assert.match(bottom, /href="\/gallery"/);
  assert.match(bottom, /href="\/account\/wishlist"/);
  assert.match(bottom, /href="\/cart"/);
  assert.match(mobile, /href="\/gallery"/);

  assert.doesNotMatch(chrome, /Maison d['’]Art/);
  assert.doesNotMatch(chrome, /href="#"/);
  assert.doesNotMatch(chrome, /98100 00000|919810000000/);
  assert.doesNotMatch(chrome, /localStorage/);
  assert.doesNotMatch(chrome, /Gift card|Workshops|Art DNA|Gallery Wall Planner/i);
  assert.doesNotMatch(footer, /PayPal|Visa|Mastercard|Amex/i);
});

test('wishlist and bag counts remain live server props', () => {
  const header = read('components/site-header.js');
  const layout = read('app/(gallery)/layout.js');
  const bottom = read('components/site-bottom-nav.js');
  assert.match(header, /wishlistCount > 0/);
  assert.match(header, /cartCount > 0/);
  assert.match(bottom, /wishlistCount > 0/);
  assert.match(bottom, /cartCount > 0/);
  assert.match(layout, /cart\?\.count \?\? cart\?\.items\?\.length \?\? 0/);
  assert.match(layout, /wishlist\?\.count \?\? wishlist\?\.items\?\.length \?\? 0/);
  assert.match(layout, /SiteBottomNav/);
  assert.doesNotMatch(header, /localStorage/);
  assert.doesNotMatch(layout, /api\.getCart|api\.getWishlist/);
});

test('storefront nav helpers only emit live explore query keys', () => {
  assert.equal(featuredExploreHref(), '/explore?featured=true');
  assert.equal(categoryExploreHref('cat-1'), '/explore?categoryId=cat-1');
  assert.equal(
    priceBandHref(PRICE_BANDS[0]),
    '/explore?maxPricePaise=10000000',
  );
  assert.deepEqual(asEntityList({ items: [{ id: '1', name: 'Madhubani' }] }), [
    { id: '1', name: 'Madhubani' },
  ]);
  assert.deepEqual(
    takeNavEntities(
      [
        { name: 'No slug' },
        { name: 'With slug', slug: 'meera' },
      ],
      6,
      'slug',
    ),
    [{ name: 'With slug', slug: 'meera' }],
  );
});

test('admin chrome is not rewritten by the storefront shell', () => {
  const adminLayout = read('app/admin/layout.js');
  const adminShell = read('components/admin-shell.js');
  assert.match(adminLayout, /Maison d'Art console/);
  assert.match(adminShell, /Maison d&apos;Art/);
  assert.doesNotMatch(adminLayout, /SiteHeader|SiteFooter|SiteBottomNav|WhatsappFloat/);
});

test('reference logo files remain untouched copies', () => {
  const copied = fs.readFileSync(path.join(frontendRoot, 'public/brand/art-nzuri-emblem.svg'), 'utf8');
  const reference = fs.readFileSync(
    path.join(repoRoot, 'design-reference/art-nzuri/assets/logo/art-nzuri-emblem.svg'),
    'utf8',
  );
  assert.equal(copied, reference);
});

test('dark mode persists locally, skips admin, and uses prototype tokens', () => {
  const theme = read('lib/theme.js');
  const layout = read('app/layout.js');
  const css = read('app/globals.css');
  const toggle = read('components/theme-toggle.js');
  const adminLock = read('components/admin-theme-lock.js');
  assert.match(theme, /nz_theme/);
  assert.match(theme, /nz-dark/);
  assert.match(theme, /localStorage/);
  assert.match(theme, /prefers-color-scheme: dark/);
  assert.match(theme, /pathname\.indexOf\('\/admin'\)===0/);
  assert.match(layout, /THEME_BOOTSTRAP_SCRIPT/);
  assert.match(layout, /suppressHydrationWarning/);
  assert.match(toggle, /applyTheme/);
  assert.match(adminLock, /THEME_DARK_CLASS/);
  assert.match(css, /html\.nz-dark\s*\{[\s\S]*--color-surface:\s*#1b1619/);
  assert.match(css, /\.admin-app\s*\{[\s\S]*--color-surface:\s*#f7f4f0/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.site-theme-knob/);
});

test('toast primitive announces real results only and respects reduced motion', () => {
  const toast = read('lib/toast.js');
  const viewport = read('components/toast-viewport.js');
  const css = read('app/globals.css');
  const gallery = read('app/(gallery)/layout.js');
  assert.match(toast, /TOAST_DURATION_MS = 2400/);
  assert.match(toast, /success.*error.*warning.*info/);
  assert.match(viewport, /aria-live="polite"/);
  assert.match(viewport, /role="status"/);
  assert.match(gallery, /ToastViewport/);
  assert.match(css, /\.site-toast/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.site-toast/);
});

test('site settings empty state omits contact and social, and keeps rotating announcements', () => {
  const announcement = read('components/site-announcement.js');
  const footer = read('components/site-footer.js');
  const settings = read('lib/site-settings.js');
  const loaders = read('lib/gallery-entity-loaders.js');
  const css = read('app/globals.css');
  const search = read('components/header-search.js');
  const header = read('components/site-header.js');
  assert.match(announcement, /DEFAULT_ANNOUNCEMENT_LINES/);
  assert.match(announcement, /setInterval/);
  assert.doesNotMatch(announcement, /return null/);
  assert.match(settings, /Private viewings by appointment at our Gurugram studio/);
  assert.match(css, /\.site-announcement \{[\s\S]*background:\s*#2b1530/);
  assert.match(css, /html\.nz-dark \.site-announcement \{[\s\S]*background:\s*#2b1530/);
  assert.match(css, /html\.nz-dark \.site-announcement \{[\s\S]*color:\s*#efe2c9/);
  assert.match(search, /Search artworks, artists, artforms/);
  assert.match(search, /site-search-inline/);
  assert.match(header, /CurrencySelect variant="mast"/);
  assert.match(header, /HeaderSearch variant="mast"/);
  assert.match(header, /HeaderSearch variant="icon"/);
  assert.match(footer, /settings\?\.contactEmail/);
  assert.match(footer, /SITE_SOCIAL_LABELS/);
  assert.doesNotMatch(footer, /concierge@artnzuri\.com/);
  assert.match(settings, /EMPTY_SITE_SETTINGS/);
  assert.match(loaders, /loadSiteSettings/);
  assert.match(loaders, /getSiteSettings/);
});
