import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('shared chrome uses a single bottom-nav token and clears the footer', () => {
  const css = read('app/globals.css');
  const footer = read('components/site-footer.js');
  assert.match(css, /--bottom-nav-space:\s*calc\(var\(--bottom-nav-height\) \+ env\(safe-area-inset-bottom/);
  assert.match(css, /\.site-main \{[\s\S]*padding-bottom:\s*0;/);
  assert.match(css, /@media \(max-width: 767\.98px\)[\s\S]*\.site-main[\s\S]*var\(--bottom-nav-space\)/);
  assert.match(css, /@media \(max-width: 767\.98px\)[\s\S]*\.site-footer[\s\S]*var\(--bottom-nav-space\)/);
  assert.match(css, /@media \(min-width: 768px\)[\s\S]*\.site-bottom-nav[\s\S]*display:\s*none/);
  assert.match(css, /@media \(max-width: 767\.98px\)[\s\S]*\.site-toast-region[\s\S]*var\(--toast-clearance\)/);
  assert.match(footer, /site-footer/);
});

test('header search stays reachable while the theme toggle compacts below desktop', () => {
  const css = read('app/globals.css');
  const header = read('components/site-header.js');
  assert.match(header, /HeaderSearch variant="icon"/);
  assert.match(header, /ThemeToggle/);
  assert.match(css, /@media \(max-width: 1023\.98px\)[\s\S]*\.site-theme-toggle[\s\S]*width:\s*44px/);
  assert.match(css, /@media \(max-width: 1023\.98px\)[\s\S]*html:not\(\.nz-dark\) \.site-theme-toggle \.sun[\s\S]*stroke:\s*var\(--color-ink\)/);
  assert.match(css, /@media \(max-width: 1023\.98px\)[\s\S]*html\.nz-dark \.site-theme-toggle \.moon[\s\S]*stroke:\s*var\(--color-gold\)/);
  assert.match(css, /@media \(max-width: 1023\.98px\)[\s\S]*\.hero-frame[\s\S]*margin-top:\s*0/);
  assert.match(css, /@media \(max-width: 600px\)[\s\S]*\.site-logo img[\s\S]*max-width:\s*min\(9\.75rem, 36vw\)/);
  assert.match(css, /@media \(max-width: 1023\.98px\)[\s\S]*\.site-search-mast/);
});

test('tablet uses the drawer, not mega navigation or bottom navigation', () => {
  const css = read('app/globals.css');
  const header = read('components/site-header.js');
  const mobile = read('components/mobile-nav.js');
  assert.match(header, /MobileNav/);
  assert.match(header, /DesktopMegaNav/);
  assert.match(mobile, /event\.key === 'Escape'/);
  assert.match(css, /@media \(max-width: 1023\.98px\)[\s\S]*\.site-burger[\s\S]*display:\s*grid/);
  assert.match(css, /@media \(max-width: 1023\.98px\)[\s\S]*\.site-mega-nav/);
  assert.match(css, /@media \(min-width: 768px\)[\s\S]*\.site-bottom-nav[\s\S]*display:\s*none/);
});

test('bottom navigation keeps five destinations and an active state', () => {
  const bottom = read('components/site-bottom-nav.js');
  assert.match(bottom, /href="\/"/);
  assert.match(bottom, /href="\/explore"/);
  assert.match(bottom, /href="\/gallery"/);
  assert.match(bottom, /href="\/account\/wishlist"/);
  assert.match(bottom, /href="\/cart"/);
  assert.match(bottom, /is-active/);
  assert.match(bottom, /wishlistCount > 0/);
  assert.match(bottom, /cartCount > 0/);
  assert.doesNotMatch(bottom, /href="\/account"/);
});

test('PDP mobile order puts purchase information before empty hand signs', () => {
  const page = read('app/(gallery)/artwork/[id]/page.js');
  const galleryIndex = page.indexOf('className="pdp-gallery"');
  const infoIndex = page.indexOf('className="pdp-info"');
  const crumbsIndex = page.indexOf('<SiteBreadcrumbs');
  const acquireIndex = page.indexOf('pdp-inline-acquire');
  const barIndex = page.indexOf('<PdpPurchaseBar');
  const signsIndex = page.lastIndexOf('<ArtworkHandSigns');
  assert.equal(galleryIndex > -1 && infoIndex > galleryIndex, true);
  assert.equal(crumbsIndex > infoIndex, true);
  assert.equal(acquireIndex > crumbsIndex, true);
  assert.equal(signsIndex > acquireIndex, true);
  assert.equal(barIndex > -1 && signsIndex > -1, true);
  assert.match(page, /pdp-zoom-touch/);
  assert.match(page, /Tap image to zoom/);
  assert.match(page, /pdp-zoom-hover/);
  assert.match(page, /Hover to magnify/);
  assert.match(page, /PdpPurchaseBar/);
});

test('sticky PDP purchase bar stays above the bottom navigation and uses the cart API', () => {
  const bar = read('components/pdp-purchase-bar.js');
  const actions = read('components/collection-actions.js');
  const css = read('app/globals.css');
  assert.match(bar, /AddToCartButton/);
  assert.match(bar, /AddToWishlistButton/);
  assert.match(bar, /if \(!purchasable\)/);
  assert.match(actions, /compact = false/);
  assert.match(actions, /client\.addCartItem\(artworkId\)/);
  assert.match(css, /\.pdp-purchase-bar \{[\s\S]*bottom:\s*0/);
  assert.match(css, /@media \(max-width: 767\.98px\)[\s\S]*\.pdp-purchase-bar[\s\S]*var\(--bottom-nav-space\)/);
  assert.match(css, /@media \(max-width: 1023\.98px\)[\s\S]*\.pdp-inline-acquire[\s\S]*display:\s*none/);
});

test('account navigation is compact below desktop widths', () => {
  const nav = read('components/account-nav.js');
  const layout = read('app/(gallery)/account/layout.js');
  const css = read('app/globals.css');
  assert.match(nav, /className="account-nav"/);
  assert.match(layout, /AccountNav/);
  assert.match(css, /@media \(max-width: 1023\.98px\)[\s\S]*\.account-nav[\s\S]*overflow-x:\s*auto/);
});

test('admin shell uses a drawer below 1024px and keeps the sidebar on desktop', () => {
  const shell = read('components/admin-shell.js');
  const nav = read('components/admin-nav.js');
  const css = read('app/globals.css');
  assert.match(shell, /'use client'/);
  assert.match(shell, /aria-expanded=\{open\}/);
  assert.match(shell, /aria-controls=\{drawerId\}/);
  assert.match(shell, /event\.key === 'Escape'/);
  assert.match(shell, /admin-nav-overlay/);
  assert.match(shell, /AdminNav onNavigate=\{closeNav\}/);
  assert.match(shell, /LogoutButton/);
  assert.match(nav, /onNavigate/);
  assert.match(nav, /aria-current=\{active \? 'page' : undefined\}/);
  assert.match(css, /@media \(min-width: 1024px\)[\s\S]*\.admin-shell[\s\S]*grid-template-columns:\s*16rem/);
  assert.match(css, /@media \(max-width: 1023\.98px\)[\s\S]*\.admin-shell-nav[\s\S]*position:\s*fixed/);
  assert.doesNotMatch(shell, /SiteBottomNav/);
});

test('admin lists stack into labelled cards on phones without dropping actions', () => {
  const css = read('app/globals.css');
  const orders = read('app/admin/orders/page.js');
  const commissions = read('app/admin/commissions/page.js');
  const viewings = read('app/admin/viewings/page.js');
  const artworks = read('app/admin/artworks/page.js');
  assert.match(css, /@media \(max-width: 767\.98px\)[\s\S]*\.admin-table thead[\s\S]*display:\s*none/);
  assert.match(css, /content:\s*attr\(data-label\)/);
  assert.doesNotMatch(orders, /min-w-\[48rem\]/);
  assert.doesNotMatch(commissions, /min-w-\[40rem\]/);
  assert.doesNotMatch(viewings, /min-w-\[40rem\]/);
  assert.match(orders, /className="admin-table/);
  assert.match(orders, /data-label="Order"/);
  assert.match(artworks, /data-label="Artwork"/);
  assert.match(artworks, /DeleteArtworkButton/);
});

test('artwork form keeps multi-select names and sticky save without merging APIs', () => {
  const form = read('components/artwork-form.js');
  const multi = read('components/checkbox-multi-select.js');
  assert.match(form, /CheckboxMultiSelect/);
  assert.match(form, /name="categoryIds"/);
  assert.match(form, /name="collectionIds"/);
  assert.match(form, /formData\.getAll\('categoryIds'\)/);
  assert.match(form, /formData\.getAll\('collectionIds'\)/);
  assert.match(form, /admin-sticky-actions/);
  assert.match(multi, /type="checkbox"/);
  assert.doesNotMatch(form, /<select[^>]*multiple/);
  assert.doesNotMatch(form, /Hold Ctrl or Cmd/);
});

test('viewing availability hours wrap instead of using a fixed four-column grid', () => {
  const availability = read('components/admin-viewing-availability.js');
  const css = read('app/globals.css');
  assert.match(availability, /viewing-hours-row/);
  assert.doesNotMatch(availability, /grid-cols-\[7rem_2rem_8rem_8rem\]/);
  assert.match(css, /\.viewing-hours-row \{[\s\S]*grid-template-columns:\s*minmax\(0, 1fr\)/);
});

test('listing stage and PDP physical fit remain unchanged', () => {
  const card = read('components/artwork-card.js');
  const gallery = read('components/artwork-gallery.js');
  const image = read('components/artwork-image.js');
  assert.match(card, /fit = 'stage'/);
  assert.match(gallery, /fit="physical"/);
  assert.match(image, /fit === 'physical'/);
  assert.match(image, /width: 4, height: 5/);
});
