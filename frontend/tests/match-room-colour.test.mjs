import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ARTWORK_COLOUR_IDS } from '../lib/artwork-classification.js';
import {
  MATCH_ROOM_DEFAULT_HEX,
  MATCH_ROOM_DOMINANT_COUNT,
  MATCH_ROOM_MAX_FILE_BYTES,
  MATCH_ROOM_REF,
  MATCH_ROOM_SAMPLE_SIZE,
  MatchRoomColourError,
  classifyRgbColours,
  createMatchRoomColourSession,
  detectColoursFromFile,
  detectColoursFromHex,
  extractDominantRgbAverages,
  nearestColourCategory,
  parseHexColor,
  rgbDistanceSquared,
  rgbToHex,
  validateRoomPhotoFile,
} from '../lib/match-room-colour.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

function fakeFile({ name = 'room.jpg', type = 'image/jpeg', size = 2048 } = {}) {
  return { name, type, size };
}

function fillPixels(colours) {
  const data = new Uint8ClampedArray(MATCH_ROOM_SAMPLE_SIZE * MATCH_ROOM_SAMPLE_SIZE * 4);
  for (let index = 0; index < MATCH_ROOM_SAMPLE_SIZE * MATCH_ROOM_SAMPLE_SIZE; index += 1) {
    const [red, green, blue] = colours[index] || colours[colours.length - 1];
    const offset = index * 4;
    data[offset] = red;
    data[offset + 1] = green;
    data[offset + 2] = blue;
    data[offset + 3] = 255;
  }
  return data;
}

function mockCanvas(pixels, { failContext = false, failImageData = false } = {}) {
  const calls = { sizes: [], draws: [] };
  return {
    calls,
    createCanvasContext(width, height) {
      calls.sizes.push([width, height]);
      if (failContext) {
        return null;
      }
      return {
        drawImage(...args) {
          calls.draws.push(args);
        },
        getImageData() {
          if (failImageData) {
            throw new Error('tainted');
          }
          return { data: pixels };
        },
      };
    },
  };
}

test('prototype REF centroids and Phase 1 identifiers stay aligned', () => {
  assert.deepEqual(ARTWORK_COLOUR_IDS, [
    'vermilion',
    'indigo',
    'emerald',
    'gold',
    'earth',
    'ivory',
    'noir',
  ]);
  assert.deepEqual(MATCH_ROOM_REF.vermilion, [168, 36, 47]);
  assert.deepEqual(MATCH_ROOM_REF.indigo, [31, 53, 102]);
  assert.deepEqual(MATCH_ROOM_REF.emerald, [31, 90, 58]);
  assert.deepEqual(MATCH_ROOM_REF.gold, [201, 151, 58]);
  assert.deepEqual(MATCH_ROOM_REF.earth, [138, 74, 42]);
  assert.deepEqual(MATCH_ROOM_REF.ivory, [239, 230, 210]);
  assert.deepEqual(MATCH_ROOM_REF.noir, [29, 20, 22]);
  assert.deepEqual(Object.keys(MATCH_ROOM_REF), ARTWORK_COLOUR_IDS);
  assert.equal(MATCH_ROOM_DEFAULT_HEX, '#d9cbb8');
  assert.equal(MATCH_ROOM_SAMPLE_SIZE, 64);
  assert.equal(MATCH_ROOM_DOMINANT_COUNT, 5);
});

test('HEX parsing, RGB conversion and invalid HEX boundaries', () => {
  assert.deepEqual(parseHexColor('#d9cbb8'), [217, 203, 184]);
  assert.deepEqual(parseHexColor('d9cbb8'), [217, 203, 184]);
  assert.deepEqual(parseHexColor('#A8242F'), [168, 36, 47]);
  assert.equal(rgbToHex([217, 203, 184]), '#d9cbb8');
  assert.equal(rgbToHex([168, 36, 47]), '#a8242f');
  assert.equal(parseHexColor(''), null);
  assert.equal(parseHexColor('#fff'), null);
  assert.equal(parseHexColor('#d9cbb'), null);
  assert.equal(parseHexColor('#d9cbb88'), null);
  assert.equal(parseHexColor('#gggggg'), null);
  assert.equal(parseHexColor('not-a-colour'), null);
});

test('Euclidean RGB distance selects the nearest prototype centroid', () => {
  assert.equal(rgbDistanceSquared([0, 0, 0], [0, 0, 0]), 0);
  assert.equal(rgbDistanceSquared([168, 36, 47], MATCH_ROOM_REF.vermilion), 0);
  assert.equal(nearestColourCategory([168, 36, 47]), 'vermilion');
  assert.equal(nearestColourCategory([31, 53, 102]), 'indigo');
  assert.equal(nearestColourCategory([31, 90, 58]), 'emerald');
  assert.equal(nearestColourCategory([201, 151, 58]), 'gold');
  assert.equal(nearestColourCategory([138, 74, 42]), 'earth');
  assert.equal(nearestColourCategory([239, 230, 210]), 'ivory');
  assert.equal(nearestColourCategory([29, 20, 22]), 'noir');
  assert.equal(nearestColourCategory([0, 0, 0]), 'noir');
  assert.equal(nearestColourCategory([255, 255, 255]), 'ivory');
  assert.equal(nearestColourCategory(parseHexColor(MATCH_ROOM_DEFAULT_HEX)), 'ivory');
});

test('category mapping removes duplicates in first-seen order', () => {
  const classified = classifyRgbColours([
    MATCH_ROOM_REF.gold,
    MATCH_ROOM_REF.vermilion,
    MATCH_ROOM_REF.gold,
    MATCH_ROOM_REF.ivory,
  ]);
  assert.deepEqual(classified.categories, ['gold', 'vermilion', 'ivory']);
  assert.equal(classified.detectedColours.length, 4);
  assert.equal(classified.detectedColours[0].hex, rgbToHex(MATCH_ROOM_REF.gold));
});

test('manual wall colour uses the same nearest-centroid logic', () => {
  const result = detectColoursFromHex(MATCH_ROOM_DEFAULT_HEX);
  assert.equal(result.source, 'manual');
  assert.deepEqual(result.rgb, [217, 203, 184]);
  assert.equal(result.hex, '#d9cbb8');
  assert.deepEqual(result.categories, ['ivory']);
  assert.equal(result.detectedColours[0].category, 'ivory');
  assert.equal(detectColoursFromHex('#a8242f').categories[0], 'vermilion');
  assert.throws(() => detectColoursFromHex('#fff'), MatchRoomColourError);
  assert.throws(() => detectColoursFromHex(''), MatchRoomColourError);
});

test('3-bit histogram returns the top five bucket averages', () => {
  const colours = [];
  const sequence = [
    [16, 16, 16],
    [48, 16, 16],
    [80, 16, 16],
    [112, 16, 16],
    [144, 16, 16],
    [176, 16, 16],
  ];
  const counts = [1200, 900, 700, 500, 400, 396];
  sequence.forEach((rgb, index) => {
    for (let n = 0; n < counts[index]; n += 1) {
      colours.push(rgb);
    }
  });
  const averages = extractDominantRgbAverages(fillPixels(colours));
  assert.equal(averages.length, 5);
  assert.deepEqual(averages[0], [16, 16, 16]);
  assert.deepEqual(averages[1], [48, 16, 16]);
  assert.deepEqual(averages[4], [144, 16, 16]);
});

test('photo processing samples 64×64 and maps dominant colours to categories', async () => {
  const pixels = fillPixels([MATCH_ROOM_REF.indigo]);
  const canvas = mockCanvas(pixels);
  const created = [];
  const revoked = [];
  const result = await detectColoursFromFile(fakeFile(), {
    loadImage: async () => ({ width: 1600, height: 1200 }),
    createCanvasContext: canvas.createCanvasContext,
    createObjectUrl: (file) => {
      created.push(file);
      return 'blob:room-photo';
    },
    revokeObjectUrl: (url) => revoked.push(url),
    yieldForPaint: async () => {},
  });
  assert.deepEqual(canvas.calls.sizes, [[64, 64]]);
  assert.deepEqual(canvas.calls.draws[0].slice(1), [0, 0, 64, 64]);
  assert.equal(result.source, 'photo');
  assert.equal(result.sampleSize, 64);
  assert.deepEqual(result.categories, ['indigo']);
  assert.equal(result.previewUrl, 'blob:room-photo');
  assert.equal(created.length, 1);
  assert.deepEqual(revoked, []);
});

test('photo validation rejects empty, oversized and unsupported files', async () => {
  assert.throws(() => validateRoomPhotoFile(null), /photograph of your room/);
  assert.throws(() => validateRoomPhotoFile(fakeFile({ size: 0 })), /empty/);
  assert.throws(
    () => validateRoomPhotoFile(fakeFile({ size: MATCH_ROOM_MAX_FILE_BYTES + 1 })),
    /10 MB/,
  );
  assert.throws(
    () => validateRoomPhotoFile(fakeFile({ name: 'notes.pdf', type: 'application/pdf' })),
    /JPEG, PNG, WebP or GIF/,
  );
  assert.throws(
    () => validateRoomPhotoFile(fakeFile({ name: 'plan.svg', type: 'image/svg+xml' })),
    /JPEG, PNG, WebP or GIF/,
  );
  await assert.rejects(
    () => detectColoursFromFile(fakeFile({ size: 0 })),
    /empty/,
  );
  await assert.rejects(
    () => detectColoursFromFile(fakeFile({ name: 'notes.txt', type: 'text/plain' })),
    /JPEG, PNG, WebP or GIF/,
  );
  validateRoomPhotoFile(fakeFile({ name: 'wall.webp', type: 'image/webp' }));
  validateRoomPhotoFile(fakeFile({ name: 'wall.png', type: '' }));
});

test('undecodable images and canvas failures surface clear errors and revoke URLs', async () => {
  const revoked = [];
  await assert.rejects(
    () => detectColoursFromFile(fakeFile(), {
      loadImage: async () => {
        throw new Error('decode');
      },
      createObjectUrl: () => 'blob:bad',
      revokeObjectUrl: (url) => revoked.push(url),
      yieldForPaint: async () => {},
    }),
    (error) => {
      assert.equal(error instanceof MatchRoomColourError, true);
      assert.match(error.message, /Could not read that image/);
      return true;
    },
  );
  assert.deepEqual(revoked, ['blob:bad']);

  await assert.rejects(
    () => detectColoursFromFile(fakeFile(), {
      loadImage: async () => ({}),
      createCanvasContext: mockCanvas([], { failContext: true }).createCanvasContext,
      createObjectUrl: () => 'blob:canvas',
      revokeObjectUrl: (url) => revoked.push(url),
      yieldForPaint: async () => {},
    }),
    /could not analyse/,
  );

  await assert.rejects(
    () => detectColoursFromFile(fakeFile(), {
      loadImage: async () => ({}),
      createCanvasContext: mockCanvas([], { failImageData: true }).createCanvasContext,
      createObjectUrl: () => 'blob:data',
      revokeObjectUrl: (url) => revoked.push(url),
      yieldForPaint: async () => {},
    }),
    /could not analyse/,
  );
});

test('detector session updates manual category, photo loading, preview, replace and cleanup', async () => {
  const revoked = [];
  let photoIndex = 0;
  let releaseFirstPhoto;
  const firstPhoto = new Promise((resolve) => {
    releaseFirstPhoto = resolve;
  });
  const session = createMatchRoomColourSession({
    detectFromHex: detectColoursFromHex,
    revokeObjectUrl: (url) => revoked.push(url),
    detectFromFile: async () => {
      photoIndex += 1;
      if (photoIndex === 1) {
        await firstPhoto;
      }
      return {
        source: 'photo',
        previewUrl: `blob:photo-${photoIndex}`,
        categories: photoIndex === 1 ? ['earth'] : ['vermilion'],
        detectedColours: [{
          rgb: photoIndex === 1 ? MATCH_ROOM_REF.earth : MATCH_ROOM_REF.vermilion,
          hex: photoIndex === 1 ? '#8a4a2a' : '#a8242f',
          category: photoIndex === 1 ? 'earth' : 'vermilion',
        }],
        sampleSize: 64,
      };
    },
  });

  const initial = session.getState();
  assert.equal(initial.hex, MATCH_ROOM_DEFAULT_HEX);
  assert.deepEqual(initial.manualResult.categories, ['ivory']);
  assert.equal(initial.loading, false);

  assert.equal(initial.activeSource, 'manual');
  const afterManual = session.setManualHex('#1f3566');
  assert.deepEqual(afterManual.manualResult.categories, ['indigo']);
  assert.equal(afterManual.hex, '#1f3566');
  assert.equal(afterManual.activeSource, 'manual');

  const pending = session.selectPhoto(fakeFile());
  assert.equal(session.getState().loading, true);
  releaseFirstPhoto();
  await pending;
  assert.equal(session.getState().loading, false);
  assert.equal(session.getState().previewUrl, 'blob:photo-1');
  assert.deepEqual(session.getState().photoResult.categories, ['earth']);
  assert.equal(session.getState().activeSource, 'photo');

  await session.selectPhoto(fakeFile());
  assert.equal(session.getState().previewUrl, 'blob:photo-2');
  assert.deepEqual(session.getState().photoResult.categories, ['vermilion']);
  assert.deepEqual(revoked, ['blob:photo-1']);

  session.removePhoto();
  assert.equal(session.getState().previewUrl, null);
  assert.equal(session.getState().photoResult, null);
  assert.equal(session.getState().activeSource, 'manual');
  assert.deepEqual(revoked, ['blob:photo-1', 'blob:photo-2']);

  const failing = createMatchRoomColourSession({
    detectFromFile: async () => {
      throw new MatchRoomColourError('Use a JPEG, PNG, WebP or GIF photograph.', 'unsupported-type');
    },
  });
  await failing.selectPhoto(fakeFile({ type: 'application/pdf', name: 'a.pdf' }));
  assert.match(failing.getState().error, /JPEG, PNG, WebP or GIF/);
  assert.equal(failing.getState().previewUrl, null);
});

test('colour detection stays client-side; the development preview stays production-blocked', () => {
  const lib = read('lib/match-room-colour.js');
  const component = read('components/match-room-colour-detector.js');
  const page = read('app/dev/match-room/page.js');
  const homepage = read('lib/homepage-gallery-technology.js');
  const homepageSection = read('components/homepage-gallery-technology.js');

  assert.match(lib, /createObjectURL/);
  assert.doesNotMatch(lib, /fetch\(|supabase|FormData|\/api\/v1/);
  assert.doesNotMatch(component, /fetch\(|listArtworks|ArtworkCard/);
  assert.match(component, /data-testid="match-room-photo-input"/);
  assert.match(component, /data-testid="match-room-colour-input"/);
  assert.match(component, /data-testid="match-room-loading"/);
  assert.match(component, /data-testid="match-room-photo-preview"/);
  assert.match(component, /data-testid="match-room-error"/);
  assert.match(component, /data-testid="match-room-remove-photo"/);
  assert.match(component, /Reading your photograph/);
  assert.match(component, /Detected from your photograph/);
  assert.match(component, /Selected wall colour/);
  assert.match(component, /value="#d9cbb8"|MATCH_ROOM_DEFAULT_HEX/);
  assert.match(page, /NODE_ENV === 'production'/);
  assert.match(page, /notFound\(\)/);
  assert.match(page, /MatchRoomStudio/);
  assert.doesNotMatch(homepage, /href: '\/dev\/match-room'/);
  assert.match(homepage, /MATCH_MY_ROOM_ROUTE/);
  assert.match(homepageSection, /feature\.href/);
  assert.doesNotMatch(component, /harmonise|Statement contrast/);
  assert.doesNotMatch(lib, /harmonise|Statement contrast/);
});
