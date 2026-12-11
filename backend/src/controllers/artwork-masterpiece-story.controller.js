import { sendSuccess } from '../utils/ApiResponse.js';
import {
  addAdminMasterpieceStoryStep,
  deleteAdminMasterpieceStoryStep,
  getAdminMasterpieceStory,
  getPublicMasterpieceStory,
  patchAdminMasterpieceStory,
  reorderAdminMasterpieceStorySteps,
  saveAdminMasterpieceStory,
  updateAdminMasterpieceStoryStep,
} from '../services/artwork-masterpiece-story.service.js';

export async function getPublicArtworkMasterpieceStory(req, res) {
  const data = await getPublicMasterpieceStory(req.params.id);
  return sendSuccess(res, { data });
}

export async function getAdminArtworkMasterpieceStory(req, res) {
  const data = await getAdminMasterpieceStory(req.params.id);
  return sendSuccess(res, { data });
}

export async function putAdminArtworkMasterpieceStory(req, res) {
  const data = await saveAdminMasterpieceStory(req.params.id, req.body, req.user.id);
  return sendSuccess(res, { data });
}

export async function patchAdminArtworkMasterpieceStory(req, res) {
  const data = await patchAdminMasterpieceStory(req.params.id, req.body, req.user.id);
  return sendSuccess(res, { data });
}

export async function postAdminArtworkMasterpieceStoryStep(req, res) {
  const data = await addAdminMasterpieceStoryStep(req.params.id, req.body, req.user.id);
  return sendSuccess(res, { statusCode: 201, data });
}

export async function patchAdminArtworkMasterpieceStoryStep(req, res) {
  const data = await updateAdminMasterpieceStoryStep(
    req.params.id,
    req.params.stepId,
    req.body,
    req.user.id,
  );
  return sendSuccess(res, { data });
}

export async function deleteAdminArtworkMasterpieceStoryStep(req, res) {
  const data = await deleteAdminMasterpieceStoryStep(req.params.id, req.params.stepId, req.user.id);
  return sendSuccess(res, { data });
}

export async function putAdminArtworkMasterpieceStoryOrder(req, res) {
  const data = await reorderAdminMasterpieceStorySteps(
    req.params.id,
    req.body.stepIds,
    req.user.id,
  );
  return sendSuccess(res, { data });
}
