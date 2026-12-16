import { Router } from "express";
import { createShortUrl, redirectFromShortUrl } from "../controllers/shortUrl.controller.js";
import { attachUser } from "../middleware/attachUser.js";
import { createUrlRateLimiter } from "../middleware/rateLimiter.js";
import { validate } from "../middleware/validate.js";
import { createShortUrlSchema, shortUrlParamSchema } from "../validators/shortUrl.validator.js";

const router = Router();

router.post(
  "/api/create",
  createUrlRateLimiter,
  attachUser,
  validate(createShortUrlSchema),
  createShortUrl
);
router.get("/:shortUrl", validate({ params: shortUrlParamSchema }), redirectFromShortUrl);

export default router;
