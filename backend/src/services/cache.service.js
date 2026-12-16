import {
  deleteCachedShortUrl,
  getCachedShortUrl,
  setCachedShortUrl,
} from "../config/redis.config.js";

export async function getCachedUrl(slug) {
  return getCachedShortUrl(slug);
}

export async function setCachedUrl(slug, payload) {
  return setCachedShortUrl(slug, payload);
}

export async function invalidateCachedUrl(slug) {
  return deleteCachedShortUrl(slug);
}
