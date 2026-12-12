import { env } from "../config/env.js";
import { BadRequestError } from "./appError.js";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);
const appHost = new URL(env.APP_URL).host.toLowerCase();

/**
 * Validates and normalizes user-supplied target URLs.
 * Blocks non-HTTP(S) schemes (javascript:, data:, vbscript:, file:) and self-referential redirect loops.
 */
export function validateTargetUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    throw new BadRequestError("URL is required");
  }

  const trimmed = rawUrl.trim();
  if (trimmed.length > 2048) {
    throw new BadRequestError("URL exceeds maximum length of 2048 characters");
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestError("Invalid URL format");
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new BadRequestError("Only http and https URLs are allowed");
  }

  if (parsed.host.toLowerCase() === appHost) {
    throw new BadRequestError("Cannot shorten a URL pointing to this domain");
  }

  return parsed.toString();
}
