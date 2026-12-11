import { and, asc, eq, exists, inArray, sql } from 'drizzle-orm';
import { db } from '../config/database.js';
import {
  artworkImages,
  artworkMasterpieceStories,
  artworkMasterpieceStorySteps,
  artworks,
} from '../db/schema/index.js';
import {
  MASTERPIECE_STORY_DEFAULT_LABEL,
  MASTERPIECE_STORY_DESCRIPTION_MAX,
  MASTERPIECE_STORY_HEADING_MAX,
  MASTERPIECE_STORY_INTRO_DESCRIPTION_MAX,
  MASTERPIECE_STORY_LABEL_MAX,
  MASTERPIECE_STORY_MAX_STEPS,
  assertMasterpieceRegion,
  emptyMasterpieceStory,
  isMasterpieceStoryPublishable,
  mapAdminMasterpieceStory,
  mapPublicMasterpieceStory,
  masterpiecePublishErrors,
  parseMasterpieceRegion,
  trimMasterpieceText,
} from '../lib/artwork-masterpiece-story.js';
import { ApiError } from '../utils/ApiError.js';
import { isUndefinedTable } from '../utils/pg-error.js';
import { writeAuditLog } from './audit.service.js';

async function loadArtworkRow(artworkId) {
  const [row] = await db.select({
    id: artworks.id,
    status: artworks.status,
  }).from(artworks).where(eq(artworks.id, artworkId)).limit(1);
  if (!row) {
    throw new ApiError(404, 'Artwork not found');
  }
  return row;
}

async function loadStoryBundle(artworkId, executor = db) {
  const [story] = await executor
    .select()
    .from(artworkMasterpieceStories)
    .where(eq(artworkMasterpieceStories.artworkId, artworkId))
    .limit(1);
  if (!story) {
    return { story: null, steps: [] };
  }
  const steps = await executor
    .select()
    .from(artworkMasterpieceStorySteps)
    .where(eq(artworkMasterpieceStorySteps.storyId, story.id))
    .orderBy(asc(artworkMasterpieceStorySteps.displayOrder));
  return { story, steps };
}

function regionColumns(region) {
  const next = assertMasterpieceRegion(region);
  return {
    regionX: String(next.x),
    regionY: String(next.y),
    regionWidth: String(next.width),
    regionHeight: String(next.height),
  };
}

function normalizeIntro(input = {}) {
  const introLabel = trimMasterpieceText(input.introLabel, MASTERPIECE_STORY_LABEL_MAX)
    || MASTERPIECE_STORY_DEFAULT_LABEL;
  return {
    introLabel,
    introHeading: trimMasterpieceText(input.introHeading, MASTERPIECE_STORY_HEADING_MAX),
    introDescription: trimMasterpieceText(
      input.introDescription,
      MASTERPIECE_STORY_INTRO_DESCRIPTION_MAX,
    ),
  };
}

function normalizeStepInput(step, index) {
  let region;
  try {
    region = assertMasterpieceRegion(step?.region);
  } catch (error) {
    throw new ApiError(400, `Step ${index + 1}: ${error.message}`);
  }
  const heading = trimMasterpieceText(step?.heading, MASTERPIECE_STORY_HEADING_MAX);
  const description = trimMasterpieceText(step?.description, MASTERPIECE_STORY_DESCRIPTION_MAX);
  if (!heading) {
    throw new ApiError(400, `Step ${index + 1} needs a heading.`);
  }
  if (!description) {
    throw new ApiError(400, `Step ${index + 1} needs a description.`);
  }
  return {
    id: typeof step?.id === 'string' && step.id ? step.id : undefined,
    heading,
    description,
    region,
  };
}

function assertCanEnable(story) {
  const errors = masterpiecePublishErrors(story);
  if (errors.length > 0) {
    throw new ApiError(400, 'The story is not complete enough to publish.', errors.map((message) => ({
      path: 'story',
      message,
    })));
  }
}

async function replaceSteps(tx, storyId, steps) {
  await tx.delete(artworkMasterpieceStorySteps)
    .where(eq(artworkMasterpieceStorySteps.storyId, storyId));
  if (steps.length === 0) {
    return [];
  }
  const inserted = await tx.insert(artworkMasterpieceStorySteps).values(
    steps.map((step, index) => ({
      storyId,
      heading: step.heading,
      description: step.description,
      displayOrder: index,
      ...regionColumns(step.region),
    })),
  ).returning();
  return inserted.sort((a, b) => a.displayOrder - b.displayOrder);
}

export async function getAdminMasterpieceStory(artworkId) {
  await loadArtworkRow(artworkId);
  const { story, steps } = await loadStoryBundle(artworkId);
  if (!story) {
    return { ...emptyMasterpieceStory(artworkId), artworkId };
  }
  return mapAdminMasterpieceStory(story, steps);
}

export async function getPublicMasterpieceStory(artworkId) {
  const artwork = await loadArtworkRow(artworkId);
  if (artwork.status !== 'published') {
    throw new ApiError(404, 'Artwork not found');
  }
  const { story, steps } = await loadStoryBundle(artworkId);
  const mapped = mapPublicMasterpieceStory(story, steps, { artworkPublished: true });
  if (!mapped) {
    throw new ApiError(404, 'Inside a Masterpiece story is not published for this artwork.');
  }
  return mapped;
}

export async function saveAdminMasterpieceStory(artworkId, body, actorUserId) {
  await loadArtworkRow(artworkId);
  const intro = normalizeIntro(body);
  const incomingSteps = Array.isArray(body.steps) ? body.steps : [];
  if (incomingSteps.length > MASTERPIECE_STORY_MAX_STEPS) {
    throw new ApiError(400, `A story can have at most ${MASTERPIECE_STORY_MAX_STEPS} steps.`);
  }
  const steps = incomingSteps.map((step, index) => normalizeStepInput(step, index));
  const enabled = body.enabled === true;
  if (enabled) {
    assertCanEnable({
      introHeading: intro.introHeading,
      introDescription: intro.introDescription,
      steps,
    });
  }

  const saved = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(artworkMasterpieceStories)
      .where(eq(artworkMasterpieceStories.artworkId, artworkId))
      .limit(1);

    let storyRow;
    if (existing) {
      [storyRow] = await tx.update(artworkMasterpieceStories)
        .set({
          enabled,
          ...intro,
          updatedAt: new Date(),
        })
        .where(eq(artworkMasterpieceStories.id, existing.id))
        .returning();
    } else {
      [storyRow] = await tx.insert(artworkMasterpieceStories)
        .values({
          artworkId,
          enabled,
          ...intro,
        })
        .returning();
    }

    const stepRows = await replaceSteps(tx, storyRow.id, steps);
    await writeAuditLog({
      actorUserId,
      action: 'artwork.masterpiece_story.save',
      entityType: 'artwork',
      entityId: artworkId,
      metadata: {
        enabled,
        stepCount: stepRows.length,
      },
      executor: tx,
    });
    return mapAdminMasterpieceStory(storyRow, stepRows);
  });

  return saved;
}

export async function patchAdminMasterpieceStory(artworkId, body, actorUserId) {
  await loadArtworkRow(artworkId);
  const { story, steps } = await loadStoryBundle(artworkId);
  if (!story && body.enabled === true) {
    throw new ApiError(400, 'Save a complete story before publishing.');
  }

  const intro = {
    introLabel: body.introLabel === undefined
      ? (story?.introLabel || MASTERPIECE_STORY_DEFAULT_LABEL)
      : (trimMasterpieceText(body.introLabel, MASTERPIECE_STORY_LABEL_MAX) || MASTERPIECE_STORY_DEFAULT_LABEL),
    introHeading: body.introHeading === undefined
      ? (story?.introHeading || '')
      : trimMasterpieceText(body.introHeading, MASTERPIECE_STORY_HEADING_MAX),
    introDescription: body.introDescription === undefined
      ? (story?.introDescription || '')
      : trimMasterpieceText(body.introDescription, MASTERPIECE_STORY_INTRO_DESCRIPTION_MAX),
  };

  const mappedSteps = story
    ? mapAdminMasterpieceStory(story, steps).steps
    : [];
  const enabled = body.enabled === undefined ? Boolean(story?.enabled) : body.enabled === true;
  if (enabled) {
    assertCanEnable({
      introHeading: intro.introHeading,
      introDescription: intro.introDescription,
      steps: mappedSteps,
    });
  }

  const saved = await db.transaction(async (tx) => {
    let storyRow = story;
    if (!storyRow) {
      [storyRow] = await tx.insert(artworkMasterpieceStories)
        .values({
          artworkId,
          enabled,
          ...intro,
        })
        .returning();
    } else {
      [storyRow] = await tx.update(artworkMasterpieceStories)
        .set({
          enabled,
          ...intro,
          updatedAt: new Date(),
        })
        .where(eq(artworkMasterpieceStories.id, storyRow.id))
        .returning();
    }
    await writeAuditLog({
      actorUserId,
      action: 'artwork.masterpiece_story.patch',
      entityType: 'artwork',
      entityId: artworkId,
      metadata: { enabled },
      executor: tx,
    });
    const stepRows = story
      ? steps
      : [];
    return mapAdminMasterpieceStory(storyRow, stepRows);
  });

  return saved;
}

async function requireStory(artworkId, executor = db) {
  const { story, steps } = await loadStoryBundle(artworkId, executor);
  if (!story) {
    throw new ApiError(404, 'Inside a Masterpiece story not found.');
  }
  return { story, steps };
}

export async function addAdminMasterpieceStoryStep(artworkId, body, actorUserId) {
  await loadArtworkRow(artworkId);
  const step = normalizeStepInput(body, 0);

  const saved = await db.transaction(async (tx) => {
    let { story, steps } = await loadStoryBundle(artworkId, tx);
    if (steps.length >= MASTERPIECE_STORY_MAX_STEPS) {
      throw new ApiError(400, `A story can have at most ${MASTERPIECE_STORY_MAX_STEPS} steps.`);
    }
    if (!story) {
      [story] = await tx.insert(artworkMasterpieceStories)
        .values({
          artworkId,
          enabled: false,
          introLabel: MASTERPIECE_STORY_DEFAULT_LABEL,
          introHeading: '',
          introDescription: '',
        })
        .returning();
      steps = [];
    }
    const [created] = await tx.insert(artworkMasterpieceStorySteps)
      .values({
        storyId: story.id,
        heading: step.heading,
        description: step.description,
        displayOrder: steps.length,
        ...regionColumns(step.region),
      })
      .returning();
    await writeAuditLog({
      actorUserId,
      action: 'artwork.masterpiece_story.step_add',
      entityType: 'artwork',
      entityId: artworkId,
      metadata: { stepId: created.id },
      executor: tx,
    });
    const nextSteps = [...steps, created];
    return mapAdminMasterpieceStory(story, nextSteps);
  });

  return saved;
}

export async function updateAdminMasterpieceStoryStep(artworkId, stepId, body, actorUserId) {
  await loadArtworkRow(artworkId);
  const saved = await db.transaction(async (tx) => {
    const { story, steps } = await requireStory(artworkId, tx);
    const current = steps.find((item) => item.id === stepId);
    if (!current) {
      throw new ApiError(404, 'Story step not found.');
    }
    const next = normalizeStepInput({
      heading: body.heading ?? current.heading,
      description: body.description ?? current.description,
      region: body.region || parseMasterpieceRegion({
        x: current.regionX,
        y: current.regionY,
        width: current.regionWidth,
        height: current.regionHeight,
      }),
    }, current.displayOrder);
    const [updated] = await tx.update(artworkMasterpieceStorySteps)
      .set({
        heading: next.heading,
        description: next.description,
        ...regionColumns(next.region),
        updatedAt: new Date(),
      })
      .where(and(
        eq(artworkMasterpieceStorySteps.id, stepId),
        eq(artworkMasterpieceStorySteps.storyId, story.id),
      ))
      .returning();
    await writeAuditLog({
      actorUserId,
      action: 'artwork.masterpiece_story.step_update',
      entityType: 'artwork',
      entityId: artworkId,
      metadata: { stepId },
      executor: tx,
    });
    const nextSteps = steps.map((item) => (item.id === stepId ? updated : item));
    return mapAdminMasterpieceStory(story, nextSteps);
  });
  return saved;
}

export async function deleteAdminMasterpieceStoryStep(artworkId, stepId, actorUserId) {
  await loadArtworkRow(artworkId);
  const saved = await db.transaction(async (tx) => {
    const { story, steps } = await requireStory(artworkId, tx);
    const current = steps.find((item) => item.id === stepId);
    if (!current) {
      throw new ApiError(404, 'Story step not found.');
    }
    const remaining = steps.filter((item) => item.id !== stepId);
    if (story.enabled && remaining.length === 0) {
      throw new ApiError(400, 'A published story needs at least one step. Disable publication first.');
    }
    const rewritten = remaining.map((item, index) => ({
      heading: item.heading,
      description: item.description,
      region: parseMasterpieceRegion({
        x: item.regionX,
        y: item.regionY,
        width: item.regionWidth,
        height: item.regionHeight,
      }),
    }));
    if (story.enabled) {
      assertCanEnable({
        introHeading: story.introHeading,
        introDescription: story.introDescription,
        steps: rewritten,
      });
    }
    const stepRows = await replaceSteps(tx, story.id, rewritten);
    await writeAuditLog({
      actorUserId,
      action: 'artwork.masterpiece_story.step_delete',
      entityType: 'artwork',
      entityId: artworkId,
      metadata: { stepId },
      executor: tx,
    });
    return mapAdminMasterpieceStory(story, stepRows);
  });
  return saved;
}

export async function reorderAdminMasterpieceStorySteps(artworkId, stepIds, actorUserId) {
  await loadArtworkRow(artworkId);
  const ids = Array.isArray(stepIds) ? stepIds : [];
  const saved = await db.transaction(async (tx) => {
    const { story, steps } = await requireStory(artworkId, tx);
    if (ids.length !== steps.length || new Set(ids).size !== steps.length) {
      throw new ApiError(400, 'Reorder must include each existing step exactly once.');
    }
    const byId = new Map(steps.map((item) => [item.id, item]));
    for (const id of ids) {
      if (!byId.has(id)) {
        throw new ApiError(400, 'Reorder includes an unknown step.');
      }
    }
    for (const [index, id] of ids.entries()) {
      await tx.update(artworkMasterpieceStorySteps)
        .set({ displayOrder: 1000 + index, updatedAt: new Date() })
        .where(and(
          eq(artworkMasterpieceStorySteps.id, id),
          eq(artworkMasterpieceStorySteps.storyId, story.id),
        ));
    }
    for (const [index, id] of ids.entries()) {
      await tx.update(artworkMasterpieceStorySteps)
        .set({ displayOrder: index, updatedAt: new Date() })
        .where(and(
          eq(artworkMasterpieceStorySteps.id, id),
          eq(artworkMasterpieceStorySteps.storyId, story.id),
        ));
    }
    const stepRows = ids.map((id, index) => ({
      ...byId.get(id),
      displayOrder: index,
    }));
    await writeAuditLog({
      actorUserId,
      action: 'artwork.masterpiece_story.reorder',
      entityType: 'artwork',
      entityId: artworkId,
      metadata: { stepIds: ids },
      executor: tx,
    });
    return mapAdminMasterpieceStory(story, stepRows);
  });
  return saved;
}

export async function masterpieceAvailabilityByArtworkIds(artworkIds) {
  if (!Array.isArray(artworkIds) || artworkIds.length === 0) {
    return new Map();
  }
  try {
    const rows = await db.select({
      artworkId: artworkMasterpieceStories.artworkId,
      enabled: artworkMasterpieceStories.enabled,
      introHeading: artworkMasterpieceStories.introHeading,
      introDescription: artworkMasterpieceStories.introDescription,
      stepCount: sql`count(${artworkMasterpieceStorySteps.id})`.mapWith(Number),
    })
      .from(artworkMasterpieceStories)
      .leftJoin(
        artworkMasterpieceStorySteps,
        eq(artworkMasterpieceStorySteps.storyId, artworkMasterpieceStories.id),
      )
      .where(inArray(artworkMasterpieceStories.artworkId, artworkIds))
      .groupBy(
        artworkMasterpieceStories.artworkId,
        artworkMasterpieceStories.enabled,
        artworkMasterpieceStories.introHeading,
        artworkMasterpieceStories.introDescription,
      );

    return new Map(rows.map((row) => [
      row.artworkId,
      row.enabled === true
        && isMasterpieceStoryPublishable({
          introHeading: row.introHeading,
          introDescription: row.introDescription,
          steps: Array.from({ length: Number(row.stepCount) || 0 }, () => ({
            heading: 'x',
            description: 'x',
            region: { x: 0, y: 0, width: 1, height: 1 },
          })),
        }),
    ]));
  } catch (error) {
    if (isUndefinedTable(error)) {
      return new Map();
    }
    throw error;
  }
}

export function masterpieceStoryAvailableFilter() {
  return exists(
    db.select({ one: sql`1` })
      .from(artworkMasterpieceStories)
      .where(and(
        eq(artworkMasterpieceStories.artworkId, artworks.id),
        eq(artworkMasterpieceStories.enabled, true),
        sql`length(trim(${artworkMasterpieceStories.introHeading})) > 0`,
        sql`length(trim(${artworkMasterpieceStories.introDescription})) > 0`,
        exists(
          db.select({ one: sql`1` })
            .from(artworkMasterpieceStorySteps)
            .where(eq(artworkMasterpieceStorySteps.storyId, artworkMasterpieceStories.id)),
        ),
        exists(
          db.select({ one: sql`1` })
            .from(artworkImages)
            .where(eq(artworkImages.artworkId, artworks.id)),
        ),
      )),
  );
}

export default {
  getAdminMasterpieceStory,
  getPublicMasterpieceStory,
  saveAdminMasterpieceStory,
  patchAdminMasterpieceStory,
  addAdminMasterpieceStoryStep,
  updateAdminMasterpieceStoryStep,
  deleteAdminMasterpieceStoryStep,
  reorderAdminMasterpieceStorySteps,
  masterpieceAvailabilityByArtworkIds,
  masterpieceStoryAvailableFilter,
};
