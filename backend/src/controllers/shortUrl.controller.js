import { env } from "../config/env.js";
import { createShortUrlWithoutUser, resolveShortUrl } from "../services/shortUrl.service.js";
import { wrapAsync } from "../utils/wrapAsync.js";

export const createShortUrl = wrapAsync(async (req, res) => {
  const { url, expiresAt } = req.body;
  const parsedExpiresAt = expiresAt ? new Date(expiresAt) : null;

  const created = await createShortUrlWithoutUser(url, parsedExpiresAt);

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
