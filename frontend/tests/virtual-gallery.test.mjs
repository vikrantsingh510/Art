import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ARTFORM_ALIASES,
  GALLERY_CAMERA,
  GALLERY_MAX_WORKS,
  VIRTUAL_EXHIBITIONS,
  VIRTUAL_GALLERY_ROUTE,
  applyGalleryMove,
  artworkDetailHref,
  artworkHasGalleryImage,
  artworkHasStructuredArtforms,
  artworkMatchesExhibition,
  attachArtworkCategories,
  buildExhibitionRooms,
  clampGalleryDepth,
  clampGalleryRoom,
  createGalleryCamera,
  distributeGalleryWalls,
  exhibitionWorks,
  galleryCameraTransform,
  galleryKeyboardAction,
  galleryPerspective,
  isVirtualGalleryEligible,
  nextGalleryRoom,
  publishedGalleryArtworks,
} from '../lib/virtual-gallery.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

function artwork(id, extras = {}) {
  return {
    id,
    title: extras.title || `Work ${id}`,
    status: extras.status || 'published',
    artistName: extras.artistName || 'Meera',
    medium: extras.medium || '',
    technique: extras.technique || '',
    material: extras.material || '',
    description: extras.description || '',
    pricePaise: extras.pricePaise ?? 14500000,
    categoryIds: extras.categoryIds || [],
    categories: extras.categories || [],
    images: extras.images || [{ storagePath: `${id}/primary.jpg`, isPrimary: true }],
    ...extras,
  };
}

test('virtual gallery route exists as a production storefront page', () => {
  assert.equal(VIRTUAL_GALLERY_ROUTE, '/gallery');
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/gallery/page.js')), true);
  const page = read('app/(gallery)/gallery/page.js');
  assert.match(page, /listArtworks\(\{ limit: 100 \}\)/);
  assert.match(page, /listCategories/);
  assert.match(page, /<VirtualGallery artworks=\{artworks\} categories=\{categories\} \/>/);
  assert.doesNotMatch(page, /tanjore-1|pichwai-1|gond-0|#product-/);
});

test('three prototype exhibitions keep names, colours and artform groupings', () => {
  assert.equal(VIRTUAL_EXHIBITIONS.length, 3);
  assert.deepEqual(
    VIRTUAL_EXHIBITIONS.map((item) => [item.name, item.wallColor, item.ink, item.artforms]),
    [
      ['The Gilded Edit', '#173a2d', '#f3e6c4', ['tanjore', 'miniature', 'pichwai']],
      ['Songs of the Forest', '#ece3d2', '#2b1530', ['gond', 'warli', 'madhubani', 'kalighat']],
      ['Temple and Scroll', '#5a1f26', '#f3e6c4', ['mural', 'pattachitra', 'phad', 'kalamkari', 'lippan']],
    ],
  );
  assert.equal(GALLERY_MAX_WORKS, 11);
  assert.ok(ARTFORM_ALIASES.pichwai.includes('nathdwara'));
  assert.ok(ARTFORM_ALIASES.madhubani.includes('mithila'));
});

test('published-only catalogue filtering excludes drafts and works without images', () => {
  const published = artwork('pub', { medium: 'Pichwai' });
  const draft = artwork('draft', { status: 'draft', medium: 'Pichwai' });
  const missingImage = artwork('blank', { medium: 'Pichwai', images: [] });
  const unpublished = artwork('priv', { status: 'unpublished', medium: 'Gond' });

  assert.equal(isVirtualGalleryEligible(published), true);
  assert.equal(isVirtualGalleryEligible(draft), false);
  assert.equal(isVirtualGalleryEligible(missingImage), false);
  assert.equal(artworkHasGalleryImage(missingImage), false);
  assert.deepEqual(
    publishedGalleryArtworks([published, draft, missingImage, unpublished]).map((item) => item.id),
    ['pub'],
  );
});

test('artform mapping accepts naming variations and ignores unrelated works', () => {
  const gilded = VIRTUAL_EXHIBITIONS[0];
  const forest = VIRTUAL_EXHIBITIONS[1];
  const temple = VIRTUAL_EXHIBITIONS[2];

  const pichwai = artwork('p1', { title: 'Monsoon Sky with Lotus', medium: 'Natural pigment Pichwai' });
  const nathdwara = artwork('p2', { categories: [{ id: 'c1', name: 'Nathdwara', slug: 'nathdwara' }] });
  const mithila = artwork('m1', { technique: 'Mithila ink' });
  const lippan = artwork('l1', { description: 'Mud mirror work from Kutch' });
  const oil = artwork('o1', { medium: 'Oil on canvas', title: 'Riverside dusk' });

  assert.equal(artworkMatchesExhibition(pichwai, gilded), true);
  assert.equal(artworkMatchesExhibition(nathdwara, gilded), true);
  assert.equal(artworkMatchesExhibition(mithila, forest), true);
  assert.equal(artworkMatchesExhibition(lippan, temple), true);
  assert.equal(artworkMatchesExhibition(oil, gilded), false);
  assert.equal(artworkMatchesExhibition(oil, forest), false);
  assert.equal(artworkMatchesExhibition(oil, temple), false);
  assert.equal(artworkMatchesExhibition(artwork('d1', { status: 'draft', medium: 'Pichwai' }), gilded), false);
});

test('category ids resolve through the public taxonomy without inventing works', () => {
  const categories = [
    { id: 'cat-p', name: 'Pichwai', slug: 'pichwai' },
    { id: 'cat-g', name: 'Gond', slug: 'gond' },
  ];
  const linked = attachArtworkCategories(
    [artwork('a1', { categoryIds: ['cat-p'], medium: '' })],
    categories,
  );
  assert.equal(linked[0].categories[0].name, 'Pichwai');
  assert.equal(artworkMatchesExhibition(linked[0], VIRTUAL_EXHIBITIONS[0]), true);
});

test('wall distribution follows the prototype 3-3-3-2 layout and does not pad with fakes', () => {
  const eleven = Array.from({ length: 12 }, (_, index) => artwork(`w${index}`, { medium: 'Pichwai' }));
  const works = exhibitionWorks(eleven, VIRTUAL_EXHIBITIONS[0]);
  assert.equal(works.length, 11);
  assert.deepEqual(works.map((item) => item.id), eleven.slice(0, 11).map((item) => item.id));

  const walls = distributeGalleryWalls(works);
  assert.equal(walls.front.length, 3);
  assert.equal(walls.right.length, 3);
  assert.equal(walls.left.length, 3);
  assert.equal(walls.back.length, 2);

  const two = distributeGalleryWalls(works.slice(0, 2));
  assert.equal(two.front.length, 2);
  assert.equal(two.right.length, 0);
  assert.equal(two.left.length, 0);
  assert.equal(two.back.length, 0);

  const empty = buildExhibitionRooms([artwork('oil', { medium: 'Oil on linen', title: 'Innocence' })]);
  assert.equal(empty.every((room) => room.empty), true);
  assert.equal(empty[0].works.length, 0);
});

test('artwork links use production ids rather than prototype hashes', () => {
  assert.equal(artworkDetailHref({ id: '11111111-1111-4111-8111-111111111111' }), '/artwork/11111111-1111-4111-8111-111111111111');
  assert.equal(artworkDetailHref({}), null);
  const component = read('components/virtual-gallery.js');
  assert.match(component, /artworkDetailHref/);
  assert.match(component, /<Link href=\{href\} className="pl"/);
  assert.doesNotMatch(component, /#product-|tanjore-1|pichwai-2/);
});

test('camera rotation, depth clamping, next room and direct selection', () => {
  let camera = createGalleryCamera();
  assert.equal(camera.yaw, 0);
  assert.equal(camera.cz, 520);

  camera = applyGalleryMove(camera, 'left');
  assert.equal(camera.yaw, -20);
  camera = applyGalleryMove(camera, 'right');
  assert.equal(camera.yaw, 0);
  const component = read('components/virtual-gallery.js');
  assert.match(component, /\^r\\d\+\$/);
  assert.doesNotMatch(component, /key\[0\] === 'r'/);

  camera = applyGalleryMove(camera, 'fwd');
  assert.equal(camera.cz, 370);
  camera = applyGalleryMove({ yaw: 0, cz: 700 }, 'back');
  assert.equal(camera.cz, 700);
  camera = applyGalleryMove({ yaw: 0, cz: -500 }, 'fwd');
  assert.equal(camera.cz, -500);
  assert.equal(clampGalleryDepth(900), 700);
  assert.equal(clampGalleryDepth(-900), -500);

  assert.equal(nextGalleryRoom(0), 1);
  assert.equal(nextGalleryRoom(2), 0);
  assert.equal(clampGalleryRoom(1), 1);
  assert.equal(clampGalleryRoom(9), 2);
  assert.equal(clampGalleryRoom(-1), 0);

  assert.equal(galleryPerspective(1200), 900);
  assert.equal(galleryPerspective(400), 320);
  assert.match(galleryCameraTransform(20, 520, 900), /rotateY\(20deg\)/);
});

test('keyboard controls ignore form fields', () => {
  assert.equal(galleryKeyboardAction('ArrowLeft'), 'left');
  assert.equal(galleryKeyboardAction('ArrowRight'), 'right');
  assert.equal(galleryKeyboardAction('ArrowUp'), 'fwd');
  assert.equal(galleryKeyboardAction('ArrowDown'), 'back');
  assert.equal(galleryKeyboardAction('Escape'), null);
  const input = { closest: (selector) => selector.includes('input') ? true : null };
  assert.equal(galleryKeyboardAction('ArrowLeft', { target: input }), null);
  const navLink = {
    closest(selector) {
      if (selector.includes('.g3-page')) {
        return null;
      }
      if (selector.includes('a[href]')) {
        return true;
      }
      return null;
    },
  };
  assert.equal(galleryKeyboardAction('ArrowUp', { target: navLink }), null);
});

test('structured artforms map to rooms, dedupe one exhibition and beat legacy text', () => {
  const gilded = VIRTUAL_EXHIBITIONS[0];
  const forest = VIRTUAL_EXHIBITIONS[1];
  const temple = VIRTUAL_EXHIBITIONS[2];

  const pichwai = artwork('pichwai', {
    artforms: [{ id: '1', slug: 'pichwai', name: 'Pichwai' }],
    medium: 'Oil on Canvas',
    description: 'A Gond village scene',
  });
  const gond = artwork('gond', {
    artforms: [{ id: '2', slug: 'gond', name: 'Gond' }],
    medium: 'Natural Pigments',
  });
  const pattachitra = artwork('scroll', {
    artforms: [{ id: '3', slug: 'pattachitra', name: 'Pattachitra' }],
  });
  const bothGilded = artwork('gilded-pair', {
    artforms: [
      { id: '1', slug: 'pichwai', name: 'Pichwai' },
      { id: '4', slug: 'tanjore', name: 'Tanjore' },
    ],
  });
  const crossRoom = artwork('cross', {
    artforms: [
      { id: '1', slug: 'pichwai', name: 'Pichwai' },
      { id: '2', slug: 'gond', name: 'Gond' },
    ],
  });
  const draft = artwork('draft-pichwai', {
    status: 'draft',
    artforms: [{ id: '1', slug: 'pichwai', name: 'Pichwai' }],
  });
  const legacy = artwork('legacy', { medium: 'Natural pigment Pichwai' });
  const oil = artwork('oil', { medium: 'Oil on Canvas', title: 'Riverside dusk' });

  assert.equal(artworkHasStructuredArtforms(pichwai), true);
  assert.equal(artworkMatchesExhibition(pichwai, gilded), true);
  assert.equal(artworkMatchesExhibition(pichwai, forest), false);
  assert.equal(artworkMatchesExhibition(gond, forest), true);
  assert.equal(artworkMatchesExhibition(pattachitra, temple), true);
  assert.equal(artworkMatchesExhibition(draft, gilded), false);
  assert.equal(artworkMatchesExhibition(legacy, gilded), true);
  assert.equal(artworkMatchesExhibition(oil, gilded), false);

  const rooms = buildExhibitionRooms([
    pichwai,
    gond,
    pattachitra,
    bothGilded,
    crossRoom,
    draft,
    legacy,
    oil,
  ]);
  assert.deepEqual(rooms[0].works.map((item) => item.id).sort(), ['cross', 'gilded-pair', 'legacy', 'pichwai']);
  assert.equal(rooms[0].works.filter((item) => item.id === 'gilded-pair').length, 1);
  assert.deepEqual(rooms[1].works.map((item) => item.id).sort(), ['cross', 'gond']);
  assert.deepEqual(rooms[2].works.map((item) => item.id), ['scroll']);
  assert.equal(rooms.every((room) => !room.works.some((item) => item.id === 'draft-pichwai')), true);
  assert.equal(rooms.every((room) => !room.works.some((item) => item.id === 'oil')), true);
});

test('admin-created artforms map by exhibition assignment and do not infer rooms from the name', () => {
  const assigned = artwork('custom-gilded', {
    artforms: [{
      id: 'new-1',
      slug: 'banithani',
      name: 'Banithani',
      exhibition: 'gilded-edit',
    }],
  });
  const unassigned = artwork('custom-none', {
    artforms: [{
      id: 'new-2',
      slug: 'mural-study',
      name: 'Mural Study',
      exhibition: null,
    }],
    description: 'A Gond village mural',
  });

  assert.equal(artworkMatchesExhibition(assigned, VIRTUAL_EXHIBITIONS[0]), true);
  assert.equal(artworkMatchesExhibition(assigned, VIRTUAL_EXHIBITIONS[1]), false);
  assert.equal(artworkMatchesExhibition(assigned, VIRTUAL_EXHIBITIONS[2]), false);
  assert.equal(artworkMatchesExhibition(unassigned, VIRTUAL_EXHIBITIONS[0]), false);
  assert.equal(artworkMatchesExhibition(unassigned, VIRTUAL_EXHIBITIONS[1]), false);
  assert.equal(artworkMatchesExhibition(unassigned, VIRTUAL_EXHIBITIONS[2]), false);

  const rooms = buildExhibitionRooms([assigned, unassigned]);
  assert.deepEqual(rooms[0].works.map((item) => item.id), ['custom-gilded']);
  assert.equal(rooms[1].works.length, 0);
  assert.equal(rooms[2].works.length, 0);
  assert.equal(artworkMatchesExhibition(artwork('pichwai-seed', {
    artforms: [{ id: '1', slug: 'pichwai', name: 'Pichwai' }],
  }), VIRTUAL_EXHIBITIONS[0]), true);
});

test('legacy keyword matching still works only when structured artforms are absent', () => {
  const noisy = artwork('noisy', {
    medium: 'Pichwai',
    description: 'Gond and Pattachitra notes',
  });
  const rooms = buildExhibitionRooms([noisy]);
  assert.deepEqual(rooms.map((room) => room.works.map((item) => item.id)), [['noisy'], [], []]);

  const empty = buildExhibitionRooms([artwork('blank-oil', { medium: 'Oil on linen', title: 'Innocence' })]);
  assert.equal(empty.every((room) => room.empty), true);
});

test('virtual gallery uses CSS 3D, production images, and shared tanpura', () => {
  const component = read('components/virtual-gallery.js');
  const page = read('app/(gallery)/gallery/page.js');
  const styles = read('app/globals.css');
  const homepage = read('lib/homepage-gallery-technology.js');
  const tools = read('components/homepage-gallery-technology.js');
  const bottom = read('components/site-bottom-nav.js');

  assert.match(component, /className="g3d"/);
  assert.match(component, /className="cam"/);
  assert.match(component, /className=\{`wall3/);
  assert.match(component, /className="g3dui"/);
  assert.match(component, /subscribeTanpura/);
  assert.match(component, /startTanpura/);
  assert.match(component, /stopTanpura/);
  assert.match(component, /from '@\/lib\/tanpura'/);
  assert.match(component, /ArtworkImageFade/);
  assert.match(component, /object-contain/);
  assert.match(component, /prefers-reduced-motion|g3d/);
  assert.match(component, /dragClickThreshold|movedRef/);
  assert.match(component, /hasPointerCapture/);
  assert.match(component, /releaseGalleryPointer/);
  assert.match(component, /galleryKeyboardAction/);
  assert.match(component, /Next room/);
  assert.match(component, /Look left/);
  assert.doesNotMatch(component, /three|@react-three|WebGLRenderer/);
  assert.doesNotMatch(page, /localStorage/);

  assert.match(styles, /\.g3d \{[\s\S]*perspective|transform-style: preserve-3d/);
  assert.match(styles, /\.g3d \.cam \{[\s\S]*transform-style: preserve-3d/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.g3d \.cam/);
  assert.match(styles, /\.site-bottom-nav \{[\s\S]*repeat\(5, minmax\(0, 1fr\)\)/);

  assert.match(homepage, /href: '\/gallery'/);
  assert.match(tools, /feature\.href/);
  assert.match(bottom, /href="\/gallery"/);
});
