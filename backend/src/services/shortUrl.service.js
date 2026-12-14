import {
  findActiveAndIncrementClicks,
  getCustomSlug,
  saveShortUrl,
} from "../dao/shortUrl.dao.js";
import { AppError, BadRequestError, ConflictError, NotFoundError } from "../utils/appError.js";
import { generateNanoId } from "../utils/generateNanoId.js";
import { validateTargetUrl } from "../utils/urlValidator.js";

const MAX_NANOID_RETRIES = 3;
const CUSTOM_SLUG_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;
const RESERVED_SLUGS = new Set(["api", "health", "auth", "dashboard", "analytics"]);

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

  if (slug !== undefined && slug !== null && typeof slug !== "string") {
    throw new BadRequestError("Custom slug must be a string");
  }

  const normalizedSlug = typeof slug === "string" ? slug.trim() : "";
  if (!normalizedSlug) {
    return saveWithAutoNanoId({ fullUrl, userId, expiresAt });
  }

  if (!CUSTOM_SLUG_REGEX.test(normalizedSlug)) {
    throw new BadRequestError(
      "Custom slug must be 3-32 characters using letters, numbers, hyphens, or underscores"
    );
  }

  if (RESERVED_SLUGS.has(normalizedSlug.toLowerCase())) {
    throw new BadRequestError("This custom slug is reserved");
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
  const urlDoc = await findActiveAndIncrementClicks(shortUrl);

  if (!urlDoc) {
    throw new NotFoundError("Short URL not found");
  }

  return urlDoc.full_url;
}
