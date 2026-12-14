import { env } from "../config/env.js";
import {
  createShortUrlWithoutUser,
  createShortUrlWithUser,
  resolveShortUrl,
} from "../services/shortUrl.service.js";
import { BadRequestError } from "../utils/appError.js";
import { wrapAsync } from "../utils/wrapAsync.js";

export const createShortUrl = wrapAsync(async (req, res) => {
  const { url, slug, expiresAt } = req.body ?? {};
  let parsedExpiresAt = null;

  if (expiresAt instanceof Date) {
    parsedExpiresAt = expiresAt;
  } else if (expiresAt !== undefined && expiresAt !== null && expiresAt !== "") {
    if (typeof expiresAt !== "string") {
      throw new BadRequestError("Invalid expiresAt date");
    }
    parsedExpiresAt = new Date(expiresAt);
    if (Number.isNaN(parsedExpiresAt.getTime())) {
      throw new BadRequestError("Invalid expiresAt date");
    }
  }

  if (parsedExpiresAt && parsedExpiresAt <= new Date()) {
    throw new BadRequestError("expiresAt must be in the future");
  }

  const created = req.user
    ? await createShortUrlWithUser(url, req.user._id, slug, parsedExpiresAt)
    : await createShortUrlWithoutUser(url, parsedExpiresAt);

  res.status(201).json({
    shortUrl: `${env.APP_URL}/${created.short_url}`,
    data: created,
  });
});

export const redirectFromShortUrl = wrapAsync(async (req, res) => {
  const { shortUrl } = req.params;
  const fullUrl = await resolveShortUrl(shortUrl);

  res.redirect(302, fullUrl);
});
