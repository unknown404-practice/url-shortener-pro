import { env } from "../config/env.js";
import { getUrlAnalyticsService } from "../services/analytics.service.js";
import {
  createShortUrlWithoutUser,
  createShortUrlWithUser,
  deleteUserUrlService,
  resolveShortUrl,
  updateUserUrlService,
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
  const fullUrl = await resolveShortUrl(shortUrl, {
    userAgent: req.get("user-agent") || "",
    referrer: req.get("referer") || req.get("referrer") || "",
  });

  res.redirect(302, fullUrl);
});

export const updateShortUrl = wrapAsync(async (req, res) => {
  const updated = await updateUserUrlService(req.params.id, req.user._id, req.body ?? {});
  res.status(200).json({ url: updated });
});

export const deleteShortUrl = wrapAsync(async (req, res) => {
  await deleteUserUrlService(req.params.id, req.user._id);
  res.status(200).json({ message: "Deleted" });
});

export const getUrlAnalytics = wrapAsync(async (req, res) => {
  const analytics = await getUrlAnalyticsService(req.params.id, req.user._id, {
    timezone: req.query?.tz || "UTC",
  });
  res.status(200).json(analytics);
});
