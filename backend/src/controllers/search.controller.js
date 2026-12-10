import { searchStorefront } from '../services/search.service.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export async function searchStorefrontHandler(req, res) {
  const data = await searchStorefront(req.query.q);
  return sendSuccess(res, { data });
}

export default {
  searchStorefrontHandler,
};
