/**
 * Apply the Lotus in Moonlight Inside a Masterpiece story through the
 * existing CMS service: save as a draft, then publish.
 *
 * Uses saveAdminMasterpieceStory / patchAdminMasterpieceStory so region
 * validation, completeness rules and audit logs stay in force.
 */
import { client } from '../src/config/database.js';
import {
  patchAdminMasterpieceStory,
  saveAdminMasterpieceStory,
} from '../src/services/artwork-masterpiece-story.service.js';
import {
  LOTUS_IN_MOONLIGHT_ARTWORK_ID,
  lotusInMoonlightStoryPutBody,
} from '../../frontend/lib/lotus-in-moonlight-masterpiece-story.js';

const disableOnly = process.argv.includes('--disable');

const [admin] = await client`
  SELECT user_id
  FROM public.user_roles
  WHERE role = 'admin'
  LIMIT 1
`;

if (!admin?.user_id) {
  throw new Error('No admin profile exists; cannot publish through the CMS service.');
}

try {
  if (disableOnly) {
    const unpublished = await patchAdminMasterpieceStory(
      LOTUS_IN_MOONLIGHT_ARTWORK_ID,
      { enabled: false },
      admin.user_id,
    );
    console.log(JSON.stringify({
      phase: 'unpublished',
      artworkId: unpublished.artworkId,
      enabled: unpublished.enabled,
      stepCount: unpublished.steps.length,
    }, null, 2));
  } else {
    const draft = await saveAdminMasterpieceStory(
      LOTUS_IN_MOONLIGHT_ARTWORK_ID,
      lotusInMoonlightStoryPutBody({ enabled: false }),
      admin.user_id,
    );
    console.log(JSON.stringify({
      phase: 'draft',
      artworkId: draft.artworkId,
      enabled: draft.enabled,
      canPublish: draft.canPublish,
      publishErrors: draft.publishErrors,
      stepCount: draft.steps.length,
      headings: draft.steps.map((step) => step.heading),
    }, null, 2));

    if (!draft.canPublish) {
      throw new Error(`Draft is not publishable: ${draft.publishErrors.join('; ')}`);
    }

    const published = await patchAdminMasterpieceStory(
      LOTUS_IN_MOONLIGHT_ARTWORK_ID,
      { enabled: true },
      admin.user_id,
    );
    console.log(JSON.stringify({
      phase: 'published',
      artworkId: published.artworkId,
      enabled: published.enabled,
      canPublish: published.canPublish,
      stepCount: published.steps.length,
    }, null, 2));
  }
} finally {
  await client.end({ timeout: 2 });
}
