import {
  getCachedUrl,
  invalidateCachedUrl,
  setCachedUrl,
} from "./cache.service.js";
import {
  findActiveAndIncrementClicks,
  getCustomSlug,
  incrementClicksById,
  saveShortUrl,
} from "../dao/shortUrl.dao.js";
import { AppError, ConflictError, NotFoundError } from "../utils/appError.js";
import { generateNanoId } from "../utils/generateNanoId.js";
import { validateCustomSlug, validateTargetUrl } from "../utils/urlValidator.js";

const MAX_NANOID_RETRIES = 3;

async function saveWithAutoNanoId({ fullUrl, userId = null, expiresAt = null }) {
  for (let attempt = 1; attempt <= MAX_NANOID_RETRIES; attempt++) {
    const shortUrl = generateNanoId(7);
    try {
      return await saveShortUrl({
        fullUrl,
        shortUrl,
        userId,
        expiresAt,
      });
    } catch (err) {
      if (err?.code === 11000 && attempt < MAX_NANOID_RETRIES) {
        continue;
      }
      if (err?.code === 11000) {
        throw new AppError("Could not generate a unique short URL, please try again", 503);
      }
      throw err;
    }
  }
}

export async function createShortUrlWithoutUser(url, expiresAt = null) {
  const fullUrl = validateTargetUrl(url);
  return saveWithAutoNanoId({ fullUrl, expiresAt });
}

export async function createShortUrlWithUser(url, userId, slug = null, expiresAt = null) {
  const fullUrl = validateTargetUrl(url);
  const normalizedSlug = validateCustomSlug(slug);

  if (!normalizedSlug) {
    return saveWithAutoNanoId({ fullUrl, userId, expiresAt });
  }

  const existing = await getCustomSlug(normalizedSlug);
  if (existing) {
    throw new ConflictError("Custom slug already exists");
  }

  try {
    return await saveShortUrl({
      fullUrl,
      shortUrl: normalizedSlug,
      userId,
      expiresAt,
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw new ConflictError("Custom slug already exists");
    }
    throw err;
  }
}

export async function resolveShortUrl(shortUrl) {
  const cached = await getCachedUrl(shortUrl);
  if (cached && cached.id && typeof cached.full_url === "string") {
    const expiresAtMs = cached.expiresAt ? new Date(cached.expiresAt).getTime() : null;
    const isExpired = Number.isFinite(expiresAtMs) && expiresAtMs <= Date.now();
    if (cached.isActive === false || isExpired) {
      await invalidateCachedUrl(shortUrl);
      throw new NotFoundError("Short URL not found");
    }

    if (cached.isActive === true && /^[a-f\d]{24}$/i.test(String(cached.id))) {
      const updated = await incrementClicksById(cached.id);
      if (updated) {
        return cached.full_url;
      }
    }

    // Cache entry is stale or malformed; evict and fall back to MongoDB.
    await invalidateCachedUrl(shortUrl);
  }

  const urlDoc = await findActiveAndIncrementClicks(shortUrl);

  if (!urlDoc) {
    throw new NotFoundError("Short URL not found");
  }

  await setCachedUrl(shortUrl, {
    id: urlDoc._id.toString(),
    full_url: urlDoc.full_url,
    expiresAt: urlDoc.expiresAt,
    isActive: urlDoc.isActive,
  });

  return urlDoc.full_url;
}
