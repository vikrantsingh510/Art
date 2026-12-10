import { Router } from 'express';
import { searchStorefrontHandler } from '../controllers/search.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { searchQuery } from '../validators/search.validators.js';

export const searchPublicRouter = Router();

searchPublicRouter.get('/', validate({ query: searchQuery }), asyncHandler(searchStorefrontHandler));

export default searchPublicRouter;
