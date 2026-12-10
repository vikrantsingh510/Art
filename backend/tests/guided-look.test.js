import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { artworkCreateBody, guidedLookConfig } from '../src/validators/artwork.validators.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('guided look is an optional jsonb column with a forward-only migration', () => {
  const sql = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/0014_artwork_guided_look.sql'),
    'utf8',
  );
  const journal = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/_journal.json'), 'utf8'),
  );
  assert.match(sql, /ALTER TABLE "artworks" ADD COLUMN "guided_look" jsonb/);
  assert.doesNotMatch(sql, /NOT NULL/);
  assert.equal(journal.entries[14]?.tag, '0014_artwork_guided_look');
});

test('guided look config validates regions and is not required to publish', () => {
  const ok = guidedLookConfig.safeParse({
    enabled: true,
    steps: [{
      title: 'The border',
      description: 'A painted edge.',
      region: { x: 0, y: 0, width: 0.3, height: 0.3 },
    }],
  });
  assert.equal(ok.success, true);

  const overflow = guidedLookConfig.safeParse({
    steps: [{
      title: 'Bad crop',
      description: 'Outside the image.',
      region: { x: 0.8, y: 0.8, width: 0.5, height: 0.5 },
    }],
  });
  assert.equal(overflow.success, false);

  const artwork = artworkCreateBody.safeParse({
    title: 'Lotus in Moonlight',
    artistName: 'Studio',
    pricePaise: 100,
  });
  assert.equal(artwork.success, true);
  assert.equal(artwork.data.guidedLook, undefined);
});
