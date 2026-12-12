import { findByShortUrl, incrementClicks, saveShortUrl } from "../dao/shortUrl.dao.js";
import { BadRequestError, NotFoundError } from "../utils/appError.js";
import { generateNanoId } from "../utils/generateNanoId.js";

export async function createShortUrlWithoutUser(url, expiresAt = null) {
  if (!url || typeof url !== "string" || !url.trim()) {
    throw new BadRequestError("URL is required");
  }

  const shortUrl = generateNanoId(7);
  return saveShortUrl({
    fullUrl: url.trim(),
    shortUrl,
    expiresAt,
  });
}

export async function resolveShortUrl(shortUrl) {
  const urlDoc = await findByShortUrl(shortUrl);

  if (!urlDoc || !urlDoc.isActive) {
    throw new NotFoundError("Short URL not found");
  }

  if (urlDoc.expiresAt && urlDoc.expiresAt <= new Date()) {
    throw new NotFoundError("Short URL has expired");
  }

  await incrementClicks(shortUrl);
  return urlDoc.full_url;
}
