import { findActiveAndIncrementClicks, saveShortUrl } from "../dao/shortUrl.dao.js";
import { NotFoundError } from "../utils/appError.js";
import { generateNanoId } from "../utils/generateNanoId.js";
import { validateTargetUrl } from "../utils/urlValidator.js";

const MAX_NANOID_RETRIES = 3;

export async function createShortUrlWithoutUser(url, expiresAt = null) {
  const fullUrl = validateTargetUrl(url);

  for (let attempt = 1; attempt <= MAX_NANOID_RETRIES; attempt++) {
    const shortUrl = generateNanoId(7);
    try {
      return await saveShortUrl({
        fullUrl,
        shortUrl,
        expiresAt,
      });
    } catch (err) {
      if (err?.code === 11000 && attempt < MAX_NANOID_RETRIES) {
        continue;
      }
      throw err;
    }
  }
}

export async function resolveShortUrl(shortUrl) {
  const urlDoc = await findActiveAndIncrementClicks(shortUrl);

  if (!urlDoc) {
    throw new NotFoundError("Short URL not found");
  }

  return urlDoc.full_url;
}
