import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  HOMEPAGE_GALLERY_TECHNOLOGY,
  HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES,
  MATCH_MY_ROOM_ROUTE,
  deepZoomArtworkHref,
  selectDeepZoomArtwork,
} from '../lib/homepage-gallery-technology.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('gallery technology copy is the nine specified features', () => {
  assert.equal(HOMEPAGE_GALLERY_TECHNOLOGY.kick, 'Gallery technology');
  assert.equal(HOMEPAGE_GALLERY_TECHNOLOGY.title, 'See it, place it, live with it');
  assert.equal(
    HOMEPAGE_GALLERY_TECHNOLOGY.description,
    'Tools that help you choose with confidence, from anywhere in the world.',
  );
  assert.equal(HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES.length, 9);
  assert.deepEqual(
    HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES.map((item) => [item.id, item.icon, item.title, item.description]),
    [
      [
        'ai-advisor',
        'message',
        'Nzuri AI art advisor',
        'Describe your space or share a photo of your room. Our AI advisor suggests works from the collection and explains each tradition.',
      ],
      [
        'wall-planner',
        'layout',
        'Gallery wall planner',
        'Arrange several works on your wall at true scale — in a row, a grid or a salon hang.',
      ],
      [
        'guided-look',
        'play',
        'Guided look',
        'An animated, narrated tour through the details of each artwork.',
      ],
      [
        'view-on-wall',
        'scan',
        'View on your wall',
        'Use your camera or a photo of your wall and place any artwork at true scale, framed and lit.',
      ],
      [
        'virtual-gallery',
        'map',
        '3D virtual gallery',
        'Walk through our exhibitions room by room, on any device.',
      ],
      [
        'match-room',
        'palette',
        'Match my room',
        'Upload a photo of your room. We read its palette and suggest works that harmonise or contrast.',
      ],
      [
        'art-finder',
        'search-plus',
        'Art Finder',
        'Three quick questions to a personal shortlist chosen for your space.',
      ],
      [
        'deep-zoom',
        'search-minus',
        'Deep zoom and magnifier',
        'See every brushstroke and gold-leaf edge, up to eight times closer.',
      ],
      [
        'verify-certificate',
        'shield',
        'Verify a certificate',
        'Check any Art Nzuri certificate of authenticity in seconds.',
      ],
    ],
  );
  for (const feature of HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES) {
    if (feature.id === 'wall-planner') {
      assert.equal(feature.href, '/planner');
    } else if (feature.id === 'virtual-gallery') {
      assert.equal(feature.href, '/gallery');
    } else if (feature.id === 'match-room') {
      assert.equal(feature.href, MATCH_MY_ROOM_ROUTE);
      assert.equal(feature.href, '/match-my-room');
    } else if (feature.id === 'verify-certificate') {
      assert.equal(feature.href, '/verify');
    } else {
      assert.equal('href' in feature, false);
    }
  }
});

test('gallery technology homepage section is presentational and uses local icons', () => {
  const page = read('app/(gallery)/(salon)/page.js');
  const component = read('components/homepage-gallery-technology.js');
  const icons = read('components/icons.js');
  const styles = read('app/globals.css');

  const houseIndex = page.indexOf('The house');
  const toolsIndex = page.indexOf('<HomepageGalleryTechnology');
  const curatorIndex = page.indexOf('<HomepageCuratorChoice');
  assert.ok(houseIndex > 0 && toolsIndex > houseIndex && toolsIndex < curatorIndex);

  assert.match(component, /HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES\.map/);
  assert.match(component, /data-gallery-tool=\{feature\.id\}/);
  assert.match(component, /<article/);
  assert.match(component, /GuidedLookLauncher/);
  assert.match(component, /aria-hidden="true"/);
  assert.match(component, /IconMessage/);
  assert.match(component, /IconLayoutGrid/);
  assert.match(component, /IconPlayCircle/);
  assert.match(component, /IconScanFrame/);
  assert.match(component, /IconFoldedMap/);
  assert.match(component, /IconPalette/);
  assert.match(component, /IconSearchPlus/);
  assert.match(component, /IconSearchMinus/);
  assert.match(component, /IconShieldCheck/);
  assert.match(component, /feature\.href/);
  assert.match(component, /href=\{href\}/);
  assert.match(component, /deepZoomHref/);
  assert.match(read('lib/homepage-gallery-technology.js'), /MATCH_MY_ROOM_ROUTE/);
  assert.doesNotMatch(component, /fetch\(|api\./);
  assert.doesNotMatch(page, /#planner|#gallery|#verify|#product-tanjore/);
  assert.match(page, /HomepageGalleryTechnology/);
  assert.match(page, /deepZoomHref=\{deepZoomHref\}/);
  assert.match(page, /selectDeepZoomArtwork\(artworks\)/);
  assert.doesNotMatch(page, /#product-tanjore|#certificate-/);

  assert.match(icons, /export function IconMessage/);
  assert.match(icons, /export function IconSearchPlus/);
  assert.match(icons, /export function IconShieldCheck/);
  assert.doesNotMatch(icons, /lucide|heroicons|react-icons/);

  assert.match(styles, /\.home-tools \{[\s\S]*?grid-template-columns: 1fr;/);
  assert.match(styles, /\.home-tools \{\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(styles, /\.home-tools \{\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
});

test('deep zoom tile uses a published catalogue artwork and never a prototype id', () => {
  const artwork = {
    id: '506b0baa-f6e2-4d19-9922-7979b314fa69',
    images: [{ storagePath: '506b0baa-f6e2-4d19-9922-7979b314fa69/1-moment.jpg', isPrimary: true }],
  };
  assert.equal(deepZoomArtworkHref(artwork), `/artwork/${artwork.id}`);
  assert.equal(selectDeepZoomArtwork([artwork]).id, artwork.id);
  assert.equal(deepZoomArtworkHref({ id: 'tanjore-1' }), null);
  assert.equal(selectDeepZoomArtwork([{ id: 'pichwai-2' }]), null);
  assert.equal(selectDeepZoomArtwork([]), null);
  assert.equal(
    HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES.find((feature) => feature.id === 'deep-zoom')?.href,
    undefined,
  );
});
