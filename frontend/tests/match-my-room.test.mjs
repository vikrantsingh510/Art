import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES,
  MATCH_MY_ROOM_ROUTE,
} from '../lib/homepage-gallery-technology.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('production Match my room route reuses the studio and stays public', () => {
  assert.equal(MATCH_MY_ROOM_ROUTE, '/match-my-room');
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/match-my-room/page.js')), true);

  const page = read('app/(gallery)/match-my-room/page.js');
  assert.match(page, /title: 'Match my room'/);
  assert.match(page, /Upload a photo of your room, or pick its main wall colour/);
  assert.match(page, /MatchRoomStudio/);
  assert.match(page, /PageIntro/);
  assert.match(page, /SiteBreadcrumbs/);
  assert.doesNotMatch(page, /notFound\(|NODE_ENV/);
  assert.doesNotMatch(page, /requireAuth|getCurrentUser/);
  assert.doesNotMatch(page, /listArtworks|createBrowserArtApi/);
});

test('homepage Match my room tile navigates to the production route', () => {
  const matchRoom = HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES.find((feature) => feature.id === 'match-room');
  assert.equal(matchRoom.title, 'Match my room');
  assert.equal(
    matchRoom.description,
    'Upload a photo of your room. We read its palette and suggest works that harmonise or contrast.',
  );
  assert.equal(matchRoom.href, '/match-my-room');
  assert.equal(
    HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES.filter((feature) => feature.id === 'match-room').length,
    1,
  );

  const homepage = read('lib/homepage-gallery-technology.js');
  const section = read('components/homepage-gallery-technology.js');
  assert.match(homepage, /href: MATCH_MY_ROOM_ROUTE/);
  assert.doesNotMatch(homepage, /href: '\/dev\/match-room'/);
  assert.match(section, /href=\{href\}/);
  assert.match(section, /className="home-tool"/);
});

test('development preview remains blocked in production and does not replace the storefront page', () => {
  const dev = read('app/dev/match-room/page.js');
  assert.match(dev, /NODE_ENV === 'production'/);
  assert.match(dev, /notFound\(\)/);
  assert.match(dev, /MatchRoomStudio/);
  assert.doesNotMatch(dev, /match-my-room-page/);
});

test('photo processing stays in the browser and recommendations keep Phase 3 contracts', () => {
  const detector = read('components/match-room-colour-detector.js');
  const colour = read('lib/match-room-colour.js');
  const studio = read('components/match-room-studio.js');
  const recs = read('components/match-room-recommendations.js');
  const card = read('components/match-room-recommendation-card.js');
  const view = read('components/artwork-card-view.js');
  const page = read('app/(gallery)/match-my-room/page.js');

  assert.match(detector, /Upload room photo/);
  assert.match(detector, /Replace photograph/);
  assert.match(detector, /Remove photograph/);
  assert.match(detector, /aria-label="Upload a room photograph"/);
  assert.match(detector, /type="color"/);
  assert.match(detector, /setManualHex/);
  assert.doesNotMatch(detector, /fetch\(|FormData|supabase|localStorage|sessionStorage/);
  assert.doesNotMatch(colour, /fetch\(|FormData|supabase|localStorage|sessionStorage/);
  assert.doesNotMatch(page, /fetch\(|FormData|supabase/);
  assert.match(read('app/globals.css'), /\.site-bottom-nav \{[\s\S]*?width: 100%;/);
  assert.match(read('app/globals.css'), /\.match-room-page \{[\s\S]*?overflow-x: clip;/);

  assert.match(studio, /MatchRoomColourDetector/);
  assert.match(studio, /MatchRoomRecommendations/);
  assert.match(studio, /matchRoomActiveCategories/);
  assert.match(recs, /Harmonise with your space/);
  assert.match(recs, /Make a statement/);
  assert.match(recs, /match-room-catalogue-loading/);
  assert.match(recs, /match-room-catalogue-error/);
  assert.match(recs, /Matching artworks will appear as the collection is classified/);
  assert.match(recs, /Explore all Harmonise artworks/);
  assert.match(recs, /Explore all Statement Contrast artworks/);
  assert.match(detector, /JPEG, PNG, WebP or GIF/);
  assert.match(card, /ArtworkCardView/);
  assert.match(card, /showFavourite=\{false\}/);
  assert.match(view, /\/artwork\/\$\{artwork\.id\}/);
  assert.match(view, /formatInrFromPaise/);
});
