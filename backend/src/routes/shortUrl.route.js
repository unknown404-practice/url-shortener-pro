import { Router } from "express";
import {
  createShortUrl,
  deleteShortUrl,
  getUrlAnalytics,
  redirectFromShortUrl,
  updateShortUrl,
} from "../controllers/shortUrl.controller.js";
import { attachUser } from "../middleware/attachUser.js";
import { authMiddleware } from "../middleware/auth.middleware.js";
import { createUrlRateLimiter } from "../middleware/rateLimiter.js";
import { validate } from "../middleware/validate.js";
import {
  analyticsQuerySchema,
  createShortUrlSchema,
  shortUrlParamSchema,
  updateShortUrlSchema,
  urlIdParamSchema,
} from "../validators/shortUrl.validator.js";

const router = Router();

router.post(
  "/api/create",
  createUrlRateLimiter,
  attachUser,
  validate(createShortUrlSchema),
  createShortUrl
);
router.patch(
  "/api/urls/:id",
  authMiddleware,
  validate({ params: urlIdParamSchema, body: updateShortUrlSchema }),
  updateShortUrl
);
router.delete(
  "/api/urls/:id",
  authMiddleware,
  validate({ params: urlIdParamSchema }),
  deleteShortUrl
);
router.get(
  "/api/urls/:id/analytics",
  authMiddleware,
  validate({ params: urlIdParamSchema, query: analyticsQuerySchema }),
  getUrlAnalytics
);
router.get("/:shortUrl", validate({ params: shortUrlParamSchema }), redirectFromShortUrl);

export default router;
