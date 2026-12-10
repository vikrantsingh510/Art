import { sendSuccess } from '../utils/ApiResponse.js';
import {
  addArtworkToCollection,
  createArtform,
  createCategory,
  createCollection,
  getArtformById,
  getCollectionById,
  listArtforms,
  listCategories,
  listCollections,
  replaceCollectionArtworks,
  updateArtform,
  updateCategory,
  updateCollection,
} from '../services/catalog.service.js';

export async function listPublicArtforms(_req, res) {
  const data = await listArtforms({ activeOnly: true });
  return sendSuccess(res, { data });
}

export async function createAdminArtform(req, res) {
  const data = await createArtform(req.body, req.user.id);
  return sendSuccess(res, { statusCode: 201, data });
}

export async function listAdminArtforms(_req, res) {
  const data = await listArtforms({ activeOnly: false, admin: true });
  return sendSuccess(res, { data });
}

export async function getAdminArtform(req, res) {
  const data = await getArtformById(req.params.id, { admin: true });
  return sendSuccess(res, { data });
}

export async function updateAdminArtform(req, res) {
  const data = await updateArtform(req.params.id, req.body, req.user.id);
  return sendSuccess(res, { data });
}

export async function listPublicCategories(_req, res) {
  const data = await listCategories({ activeOnly: true });
  return sendSuccess(res, { data });
}

export async function listPublicCollections(_req, res) {
  const data = await listCollections({ publishedOnly: true });
  return sendSuccess(res, { data });
}

export async function getPublicCollection(req, res) {
  const data = await getCollectionById(req.params.id, { publishedOnly: true });
  return sendSuccess(res, { data });
}

export async function listAdminCategories(_req, res) {
  const data = await listCategories({ activeOnly: false });
  return sendSuccess(res, { data });
}

export async function createAdminCategory(req, res) {
  const data = await createCategory(req.body, req.user.id);
  return sendSuccess(res, { statusCode: 201, data });
}

export async function updateAdminCategory(req, res) {
  const data = await updateCategory(req.params.id, req.body, req.user.id);
  return sendSuccess(res, { data });
}

export async function listAdminCollections(_req, res) {
  const data = await listCollections({ publishedOnly: false, includeCounts: true });
  return sendSuccess(res, { data });
}

export async function getAdminCollection(req, res) {
  const data = await getCollectionById(req.params.id, { publishedOnly: false, includeMembers: true });
  return sendSuccess(res, { data });
}

export async function createAdminCollection(req, res) {
  const data = await createCollection(req.body, req.user.id);
  return sendSuccess(res, { statusCode: 201, data });
}

export async function updateAdminCollection(req, res) {
  const data = await updateCollection(req.params.id, req.body, req.user.id);
  return sendSuccess(res, { data });
}

export async function addAdminCollectionArtwork(req, res) {
  const data = await addArtworkToCollection(req.params.id, req.body, req.user.id);
  return sendSuccess(res, { statusCode: 201, data });
}

export async function replaceAdminCollectionArtworks(req, res) {
  const data = await replaceCollectionArtworks(req.params.id, req.body.artworkIds, req.user.id);
  return sendSuccess(res, { data });
}

export default {
  listPublicCategories,
  listPublicCollections,
  getPublicCollection,
  listAdminCategories,
  createAdminCategory,
  updateAdminCategory,
  listAdminCollections,
  getAdminCollection,
  createAdminCollection,
  updateAdminCollection,
  addAdminCollectionArtwork,
  replaceAdminCollectionArtworks,
};
