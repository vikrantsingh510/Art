import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ADMIN_NAV_LINKS } from '../lib/admin-nav.js';
import {
  artformCoverStoragePath,
  artformDedicatedCoverUrl,
  isArtformCoverPath,
} from '../lib/artform-cover.js';
import { artformCoverUrl } from '../lib/homepage-artforms.js';
import { artformExploreHref } from '../lib/storefront-nav.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('admin navigation lists Artforms separately from Collections', () => {
  assert.equal(
    ADMIN_NAV_LINKS.some((link) => link.href === '/admin/artforms' && link.label === 'Artforms'),
    true,
  );
  assert.equal(
    ADMIN_NAV_LINKS.filter((link) => link.label === 'Artforms').length,
    1,
  );
});

test('admin artform listing, create and edit screens include cover management', () => {
  const listing = read('app/admin/artforms/page.js');
  const createPage = read('app/admin/artforms/new/page.js');
  const editPage = read('app/admin/artforms/[id]/edit/page.js');
  const form = read('components/artform-form.js');
  const upload = read('components/artform-cover-upload.js');
  const composer = read('components/artwork-classification-fields.js');

  assert.match(listing, /Create artform/);
  assert.match(listing, /No artforms yet/);
  assert.match(listing, /ErrorState/);
  assert.match(listing, /artformDedicatedCoverUrl\(artform\.coverImagePath, artform\.updatedAt\)/);
  assert.match(listing, /\/admin\/artforms\/\$\{artform\.id\}\/edit/);

  assert.match(createPage, /ArtformForm/);
  assert.match(createPage, /mode="create"/);
  assert.match(editPage, /adminArtform/);
  assert.match(editPage, /mode="edit"/);
  assert.match(editPage, /artform=\{artform\}/);

  assert.match(form, /Save artform/);
  assert.match(form, /Cancel/);
  assert.match(form, /artformCoverStoragePath/);
  assert.match(form, /uploadArtworkImageFile/);
  assert.match(form, /useArtworkImageConstraints/);
  assert.match(form, /retryConstraints/);
  assert.match(form, /coverImagePath: path/);
  assert.match(form, /hadPendingCover \? nextCoverPath/);
  assert.match(form, /deleteArtworkImageFile/);
  assert.match(form, /mode !== 'edit' \|\| savedId !== current\.id/);
  assert.match(form, /data-testid="artform-form"/);
  assert.doesNotMatch(form, /service_role|SERVICE_ROLE/);
  assert.match(form, /uploadArtworkImageFile[\s\S]*updateArtform[\s\S]*deleteArtworkImageFile/);

  assert.match(upload, /data-testid="artform-cover-upload"/);
  assert.match(upload, /Change image/);
  assert.match(upload, /Remove image/);
  assert.match(upload, /JPEG, PNG, WebP or AVIF/);
  assert.match(upload, /Artform cover preview/);
  assert.match(upload, /onPendingFile\(file\)/);
  assert.doesNotMatch(upload, /service_role|SERVICE_ROLE/);

  assert.match(composer, /ArtformCoverUpload/);
  assert.match(composer, /Retry cover upload/);
  assert.match(composer, /updateArtform/);
});

test('cover upload uses the artwork-images artforms/{artformId}/cover.{ext} prefix', () => {
  const artformId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const uniqueId = '11111111-1111-4111-8111-111111111111';
  assert.equal(
    artformCoverStoragePath(artformId, 'hero.WEBP', uniqueId),
    `artforms/${artformId}/cover-${uniqueId}.webp`,
  );
  assert.match(
    artformCoverStoragePath(artformId, 'hero.PNG'),
    new RegExp(`^artforms/${artformId}/cover-[0-9a-f-]+\\.png$`),
  );
  assert.equal(isArtformCoverPath(artformId, `artforms/${artformId}/cover.webp`), true);
  assert.equal(
    isArtformCoverPath(artformId, `artforms/${artformId}/cover-${uniqueId}.webp`),
    true,
  );
  assert.equal(isArtformCoverPath(artformId, 'collections/cover.webp'), false);
  const publicUrl = (storagePath) => (
    `https://example.supabase.co/storage/v1/object/public/artwork-images/${storagePath}`
  );
  const coverUrl = artformDedicatedCoverUrl(
    `artforms/${artformId}/cover.webp`,
    '2026-12-10T12:00:00.000Z',
    { publicUrl },
  );
  assert.match(coverUrl, /\/artforms\/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb\/cover\.webp/);
  assert.match(coverUrl, /v=2026-12-10T12%3A00%3A00\.000Z/);
  assert.match(read('lib/artwork-image-upload.js'), /ARTWORK_IMAGES_BUCKET/);
  assert.match(read('lib/api-client.js'), /adminArtforms: \(options\) => client.get\('\/admin\/artforms'/);
  assert.match(read('lib/api-client.js'), /updateArtform: \(id, body, options\) => client.patch\(`\/admin\/artforms\/\$\{id\}`/);
  assert.doesNotMatch(read('lib/artform-cover.js'), /service_role|SERVICE_ROLE/);
});

test('create form upload failure does not mark the artform as successfully covered', () => {
  const form = read('components/artform-form.js');
  const composer = read('components/artwork-classification-fields.js');
  assert.match(form, /hadPendingCover/);
  assert.match(form, /setError\(caught instanceof ApiClientError \? caught\.message : caught\.message\)/);
  assert.match(form, /setSavedId\(current\.id\)/);
  assert.doesNotMatch(form, /Artform published/);
  assert.match(composer, /Artform saved\. Retry the cover upload/);
  assert.match(composer, /setSavedArtform\(created\)/);
  assert.match(composer, /persistComposerCover/);
});

test('homepage tiles prefer a dedicated artform cover over an assigned artwork image', () => {
  const tiles = read('components/homepage-artform-tiles.js');
  const publicUrl = (storagePath) => (
    `https://example.supabase.co/storage/v1/object/public/artwork-images/${storagePath}`
  );
  const dedicated = artformCoverUrl({
    coverImagePath: 'artforms/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/cover.jpg',
    updatedAt: '2026-12-10T08:00:00.000Z',
    coverImage: { storagePath: '506b0baa-f6e2-4d19-9922-7979b314fa69/pichwai.jpg', altText: 'Lot' },
  }, { publicUrl });
  assert.match(dedicated, /artforms\/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa\/cover\.jpg/);
  assert.doesNotMatch(dedicated, /pichwai\.jpg/);

  assert.equal(
    artformCoverUrl({
      coverImage: { storagePath: '506b0baa-f6e2-4d19-9922-7979b314fa69/pichwai.jpg' },
    }),
    '/media/display/506b0baa-f6e2-4d19-9922-7979b314fa69/pichwai.jpg',
  );
  assert.equal(artformCoverUrl({ coverImagePath: null, coverImage: null }), null);

  assert.match(tiles, /artformCoverUrl\(artform\)/);
  assert.match(tiles, /home-artform-tile-empty/);
  assert.match(tiles, /artformExploreHref\(artform\.slug\)/);
  assert.equal(artformExploreHref('pichwai'), '/explore?artform=pichwai');
  assert.doesNotMatch(tiles, /ArtistsToKnow|Master Artists/);
});
