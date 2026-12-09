import { Router } from 'express';
import {
  getAdminHomepageFaqSettingsHandler,
  getAdminHomepageFeaturedArtistSettingsHandler,
  getAdminHomepageHeroSettingsHandler,
  getAdminSiteSettingsHandler,
  getAdminWhatsappSettingsHandler,
  getPublicSiteSettingsHandler,
  updateAdminHomepageFaqSettingsHandler,
  updateAdminHomepageFeaturedArtistSettingsHandler,
  updateAdminHomepageHeroSettingsHandler,
  updateAdminSiteSettingsHandler,
  updateAdminWhatsappSettingsHandler,
} from '../controllers/settings.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import {
  homepageFaqSettingsBody,
  homepageFeaturedArtistSettingsBody,
  homepageHeroSettingsBody,
  siteSettingsBody,
  whatsappSettingsBody,
} from '../validators/settings.validators.js';

export const settingsPublicRouter = Router();
export const settingsAdminRouter = Router();

settingsPublicRouter.get('/site', asyncHandler(getPublicSiteSettingsHandler));

settingsAdminRouter.get('/whatsapp', asyncHandler(getAdminWhatsappSettingsHandler));
settingsAdminRouter.put(
  '/whatsapp',
  validate({ body: whatsappSettingsBody }),
  asyncHandler(updateAdminWhatsappSettingsHandler),
);
settingsAdminRouter.get('/homepage-hero', asyncHandler(getAdminHomepageHeroSettingsHandler));
settingsAdminRouter.put(
  '/homepage-hero',
  validate({ body: homepageHeroSettingsBody }),
  asyncHandler(updateAdminHomepageHeroSettingsHandler),
);
settingsAdminRouter.get(
  '/homepage-featured-artist',
  asyncHandler(getAdminHomepageFeaturedArtistSettingsHandler),
);
settingsAdminRouter.put(
  '/homepage-featured-artist',
  validate({ body: homepageFeaturedArtistSettingsBody }),
  asyncHandler(updateAdminHomepageFeaturedArtistSettingsHandler),
);
settingsAdminRouter.get('/homepage-faq', asyncHandler(getAdminHomepageFaqSettingsHandler));
settingsAdminRouter.put(
  '/homepage-faq',
  validate({ body: homepageFaqSettingsBody }),
  asyncHandler(updateAdminHomepageFaqSettingsHandler),
);
settingsAdminRouter.get('/site', asyncHandler(getAdminSiteSettingsHandler));
settingsAdminRouter.put(
  '/site',
  validate({ body: siteSettingsBody }),
  asyncHandler(updateAdminSiteSettingsHandler),
);
