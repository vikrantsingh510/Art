import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ART_FINDER_BUDGET_OPTIONS,
  ART_FINDER_CONTACT_HREF,
  ART_FINDER_MOOD_OPTIONS,
  ART_FINDER_QUESTION_COUNT,
  ART_FINDER_QUESTIONS,
  ART_FINDER_RANKING_DISCLOSURE,
  ART_FINDER_RESULT_LIMIT,
  ART_FINDER_ROOM_OPTIONS,
  ART_FINDER_SALON_EMAIL,
  applyArtFinderAnswer,
  artFinderListQuery,
  artFinderProgressLabel,
  artFinderShowsResults,
  buildArtFinderCuratorMessage,
  buildArtFinderMailtoHref,
  buildArtFinderWhatsappHref,
  createArtFinderSession,
  paiseInArtFinderBudget,
  resetArtFinderSession,
  resolveArtFinderCuratorAction,
  rupeesToPaiseInteger,
  selectArtFinderResults,
} from '../lib/art-finder.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('Art Finder mood options use the prototype IDs and labels', () => {
  assert.deepEqual(
    ART_FINDER_MOOD_OPTIONS.map((option) => [option.id, option.label]),
    [
      ['serene', 'Calm and serene'],
      ['vibrant', 'Joyful and vibrant'],
      ['opulent', 'Grand and opulent'],
      ['graphic', 'Bold and graphic'],
    ],
  );
  assert.equal(ART_FINDER_QUESTIONS[0].prompt, 'What should the work make you feel?');
});

test('Art Finder room options are the six prototype quiz rooms and exclude Office', () => {
  assert.equal(ART_FINDER_ROOM_OPTIONS.length, 6);
  assert.deepEqual(
    ART_FINDER_ROOM_OPTIONS.map((option) => option.id),
    ['Living room', 'Dining room', 'Bedroom', 'Foyer', 'Study', 'Pooja room'],
  );
  assert.equal(
    ART_FINDER_ROOM_OPTIONS.some((option) => /office/i.test(`${option.id} ${option.label}`)),
    false,
  );
  assert.equal(ART_FINDER_QUESTIONS[1].prompt, 'Where will it live?');
});

test('Art Finder budget labels and exclusive paise ranges match the prototype', () => {
  assert.equal(ART_FINDER_QUESTIONS[2].prompt, 'What is your budget?');
  assert.deepEqual(
    ART_FINDER_BUDGET_OPTIONS.map((option) => [
      option.id,
      option.label,
      option.minPaise,
      option.maxExclusivePaise,
    ]),
    [
      ['0', 'Under ₹50,000', 0, rupeesToPaiseInteger(50_000)],
      ['1', '₹50,000 – 1.5 lakh', rupeesToPaiseInteger(50_000), rupeesToPaiseInteger(150_000)],
      ['2', '₹1.5 – 3 lakh', rupeesToPaiseInteger(150_000), rupeesToPaiseInteger(300_000)],
      ['3', 'Above ₹3 lakh', rupeesToPaiseInteger(300_000), null],
    ],
  );
  assert.equal(rupeesToPaiseInteger(50_000), 5_000_000);
  assert.equal(rupeesToPaiseInteger(150_000), 15_000_000);
  assert.equal(rupeesToPaiseInteger(300_000), 30_000_000);
  assert.throws(() => rupeesToPaiseInteger(49_999.99), RangeError);
});

test('Art Finder budget membership uses inclusive lower and exclusive upper paise bounds', () => {
  const underFiftyThousand = 4_999_999;
  const fiftyThousand = 5_000_000;
  const underOneLakhFifty = 14_999_999;
  const oneLakhFifty = 15_000_000;
  const underThreeLakh = 29_999_999;
  const threeLakh = 30_000_000;
  const aboveThreeLakh = 30_000_001;

  assert.equal(paiseInArtFinderBudget(underFiftyThousand, '0'), true);
  assert.equal(paiseInArtFinderBudget(fiftyThousand, '0'), false);
  assert.equal(paiseInArtFinderBudget(fiftyThousand, '1'), true);
  assert.equal(paiseInArtFinderBudget(underOneLakhFifty, '1'), true);
  assert.equal(paiseInArtFinderBudget(oneLakhFifty, '1'), false);
  assert.equal(paiseInArtFinderBudget(oneLakhFifty, '2'), true);
  assert.equal(paiseInArtFinderBudget(underThreeLakh, '2'), true);
  assert.equal(paiseInArtFinderBudget(threeLakh, '2'), false);
  assert.equal(paiseInArtFinderBudget(threeLakh, '3'), true);
  assert.equal(paiseInArtFinderBudget(aboveThreeLakh, '3'), true);
});

test('Art Finder list query converts exclusive upper bounds for inclusive API maxPricePaise', () => {
  assert.deepEqual(artFinderListQuery('0'), {
    limit: ART_FINDER_RESULT_LIMIT,
    maxPricePaise: 4_999_999,
  });
  assert.deepEqual(artFinderListQuery('1'), {
    limit: ART_FINDER_RESULT_LIMIT,
    minPricePaise: 5_000_000,
    maxPricePaise: 14_999_999,
  });
  assert.deepEqual(artFinderListQuery('2'), {
    limit: ART_FINDER_RESULT_LIMIT,
    minPricePaise: 15_000_000,
    maxPricePaise: 29_999_999,
  });
  assert.deepEqual(artFinderListQuery('3'), {
    limit: ART_FINDER_RESULT_LIMIT,
    minPricePaise: 30_000_000,
  });
  assert.equal(artFinderListQuery('1').limit, 6);
  assert.equal('mood' in artFinderListQuery('1'), false);
  assert.equal('room' in artFinderListQuery('1'), false);
  assert.equal('colour' in artFinderListQuery('1'), false);
  assert.equal('artform' in artFinderListQuery('1'), false);
});

test('quiz state progresses through three questions and start again resets answers', () => {
  assert.equal(ART_FINDER_QUESTION_COUNT, 3);
  assert.equal(artFinderProgressLabel(0), 'Art Finder · 1 of 3');
  assert.equal(artFinderProgressLabel(2), 'Art Finder · 3 of 3');

  let session = createArtFinderSession();
  assert.equal(session.stepIndex, 0);
  assert.equal(artFinderShowsResults(session), false);

  session = applyArtFinderAnswer(session, 'Office');
  assert.equal(session.stepIndex, 0);
  assert.equal(session.answers.mood, null);

  session = applyArtFinderAnswer(session, 'serene');
  session = applyArtFinderAnswer(session, 'Living room');
  session = applyArtFinderAnswer(session, '1');
  assert.equal(session.stepIndex, 3);
  assert.deepEqual(session.answers, {
    mood: 'serene',
    room: 'Living room',
    budget: '1',
  });
  assert.equal(artFinderShowsResults(session), true);

  session = applyArtFinderAnswer(session, 'vibrant');
  assert.equal(session.answers.mood, 'serene');

  session = resetArtFinderSession();
  assert.deepEqual(session, createArtFinderSession());
  assert.equal(artFinderShowsResults(session), false);
});

test('results keep published unique IDs, cap at six, and never pad', () => {
  const items = [
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', title: 'Dawn Lotus', status: 'published' },
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', title: 'Dawn Lotus duplicate' },
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', title: 'Draft Pond', status: 'draft' },
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', title: 'Sold Peacock', status: 'sold' },
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4', title: 'Evening River', status: 'published' },
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5', title: 'Temple Gold' },
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6', title: 'Monsoon Tree' },
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7', title: 'Quiet Court' },
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa8', title: 'Harvest White' },
    { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9', title: 'Seventh extra' },
  ];
  const selected = selectArtFinderResults(items);
  assert.deepEqual(selected.map((item) => item.id), [
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa6',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa7',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa8',
  ]);
  assert.equal(selected.length, 6);
  assert.equal(new Set(selected.map((item) => item.id)).size, 6);
  assert.equal(selected.some((item) => item.status === 'draft' || item.status === 'sold'), false);

  const shortlist = selectArtFinderResults([
    { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', title: 'Only one' },
    { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', title: 'Same id' },
  ]);
  assert.equal(shortlist.length, 1);
  assert.deepEqual(selectArtFinderResults([]), []);
  assert.deepEqual(selectArtFinderResults(null), []);
});

test('curator message preserves mood room budget and actual returned artwork titles', () => {
  const artworks = [
    { id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1', title: 'Kamal Talai' },
    { id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc2', title: "Artist's lotus" },
  ];
  const message = buildArtFinderCuratorMessage({
    moodId: 'serene',
    roomId: 'Living room',
    budgetId: '1',
    artworks,
  });
  assert.match(message, /Hello, I used the Art Finder on Art Nzuri/);
  assert.match(message, /Mood preference: Calm and serene \(serene\)/);
  assert.match(message, /Room: Living room/);
  assert.match(message, /Budget: ₹50,000 – 1\.5 lakh/);
  assert.match(message, /Recommended artworks:/);
  assert.match(message, /- Kamal Talai \(cccccccc-cccc-4ccc-8ccc-ccccccccccc1\)/);
  assert.match(message, /- Artist's lotus \(cccccccc-cccc-4ccc-8ccc-ccccccccccc2\)/);
  assert.match(message, /Could a curator help me refine my selection\?/);
  assert.doesNotMatch(message, /pichwai-0|tanjore-1/);
  assert.match(ART_FINDER_RANKING_DISCLOSURE, /not yet used to rank artworks/);
});

test('curator WhatsApp encoding handles spaces, rupee symbol and special characters', () => {
  const message = buildArtFinderCuratorMessage({
    moodId: 'opulent',
    roomId: 'Pooja room',
    budgetId: '0',
    artworks: [{ id: 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1', title: 'Gold — shrine & lotus' }],
  });
  const href = buildArtFinderWhatsappHref({
    e164: '+91 98765 43210',
    enabled: true,
    message,
  });
  assert.match(href, /^https:\/\/wa\.me\/919876543210\?text=/);
  assert.equal(href.includes('+'), false);
  const text = new URL(href).searchParams.get('text');
  assert.match(text, /Grand and opulent \(opulent\)/);
  assert.match(text, /Pooja room/);
  assert.match(text, /Under ₹50,000/);
  assert.match(text, /Gold — shrine & lotus/);
  assert.equal(href.includes(encodeURIComponent('₹')), true);
  assert.equal(href.includes(encodeURIComponent('Pooja room')), true);
});

test('WhatsApp disabled fallback keeps the same answers in mailto or /contact', () => {
  const message = buildArtFinderCuratorMessage({
    moodId: 'graphic',
    roomId: 'Study',
    budgetId: '3',
    artworks: [{ id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1', title: 'Warli night' }],
  });
  const mailto = resolveArtFinderCuratorAction({
    enquiry: { enabled: false, e164: '919876543210' },
    message,
  });
  assert.equal(mailto.type, 'mailto');
  assert.equal(mailto.href.startsWith(`mailto:${ART_FINDER_SALON_EMAIL}?`), true);
  const body = new URL(mailto.href).searchParams.get('body');
  assert.match(body, /Bold and graphic \(graphic\)/);
  assert.match(body, /Room: Study/);
  assert.match(body, /Above ₹3 lakh/);
  assert.match(body, /Warli night \(eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1\)/);

  const contact = resolveArtFinderCuratorAction({
    enquiry: null,
    email: '',
    message,
  });
  assert.deepEqual(contact, { type: 'contact', href: ART_FINDER_CONTACT_HREF });
  assert.equal(buildArtFinderMailtoHref({ email: '', message }), null);
  assert.equal(buildArtFinderWhatsappHref({ enabled: false, e164: '919876543210', message }), null);
});

test('contact page email is the Art Finder fallback destination and is not invented', () => {
  const contact = read('app/(gallery)/contact/page.js');
  assert.match(contact, new RegExp(`mailto:${ART_FINDER_SALON_EMAIL.replace('.', '\\.')}`));
  assert.equal(ART_FINDER_SALON_EMAIL, 'atelier@maisondart.example');
});

test('Art Finder modal uses the production listArtworks client and honest result states', () => {
  const modal = read('components/art-finder-modal.js');
  const launcher = read('components/art-finder-launcher.js');
  const util = read('lib/art-finder.js');
  const cardView = read('components/artwork-card-view.js');
  const homepage = read('components/homepage-gallery-technology.js');
  const guidedLook = read('components/guided-look-launcher.js');

  assert.match(modal, /createBrowserArtApi/);
  assert.match(modal, /listArtworks/);
  assert.match(modal, /artFinderListQuery/);
  assert.match(modal, /selectArtFinderResults/);
  assert.match(modal, /ArtworkCardView/);
  assert.match(cardView, /availabilityLabel\(artwork\)/);
  assert.match(cardView, /formatInrFromPaise\(artwork\.pricePaise\)/);
  assert.match(modal, /EmptyState/);
  assert.match(modal, /ErrorState/);
  assert.match(modal, /InlineLoader/);
  assert.match(modal, /ART_FINDER_RANKING_DISCLOSURE/);
  assert.match(modal, /Start again/);
  assert.match(modal, /Refine with a curator/);
  assert.match(modal, /aria-modal="true"/);
  assert.match(modal, /Escape/);
  assert.match(modal, /body\.style\.overflow/);
  assert.match(modal, /pendingButtonProps/);
  assert.match(modal, /getWhatsappEnquiry/);
  assert.match(modal, /buildArtFinderCuratorMessage/);
  assert.doesNotMatch(modal, /loadMatchRoomCatalogue|MATCH_ROOM_CATALOGUE_MAX_PAGES/);
  assert.doesNotMatch(modal, /limit:\s*100/);
  assert.doesNotMatch(util, /themes|guidedLook|colourTags|artform/);
  assert.doesNotMatch(util, /loadMatchRoomCatalogue/);
  assert.match(launcher, /data-gallery-tool="art-finder"/);
  assert.match(launcher, /aria-haspopup="dialog"/);
  assert.match(homepage, /ArtFinderLauncher/);
  assert.match(homepage, /GuidedLookLauncher/);
  assert.match(guidedLook, /data-gallery-tool="guided-look"/);
  assert.match(guidedLook, /GuidedLookModal/);
  assert.doesNotMatch(guidedLook, /ArtFinder/);
});

test('Art Finder does not change Phase 1 zoom, prototype HTML, or PDP WhatsApp helpers', () => {
  const prototype = read('../design-reference/art-nzuri/index.html');
  const gallery = read('components/artwork-gallery.js');
  const zoom = read('lib/artwork-zoom.js');
  const lightboxZoom = read('components/artwork-lightbox-zoom.js');
  const whatsapp = read('lib/whatsapp-enquiry.js');
  const styles = read('app/globals.css');

  assert.match(prototype, /const QZ=\{a:\[\]\}/);
  assert.match(gallery, /ArtworkLightboxZoom/);
  assert.match(lightboxZoom, /data-artwork-zoom-surface/);
  assert.match(zoom, /export function zoomTransformStyle/);
  assert.match(styles, /\.artwork-lightbox-backdrop \{[\s\S]*background:\s*#1f1519/);
  assert.match(whatsapp, /I would like to enquire about this artwork\./);
  assert.doesNotMatch(whatsapp, /Art Finder/);
});
