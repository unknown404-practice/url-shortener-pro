import { env } from "../config/env.js";
import { BadRequestError } from "./appError.js";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function getNormalizedHostParts(urlObj) {
  const hostname = urlObj.hostname.replace(/\.+$/, "").toLowerCase();
  const port = urlObj.port || (urlObj.protocol === "https:" ? "443" : "80");
  return { hostname, port };
}

const appUrlParts = getNormalizedHostParts(new URL(env.APP_URL));

function isSelfRedirect(parsedUrl) {
  const target = getNormalizedHostParts(parsedUrl);
  if (target.port !== appUrlParts.port) {
    return false;
  }
  if (target.hostname === appUrlParts.hostname) {
    return true;
  }
  return LOOPBACK_HOSTS.has(appUrlParts.hostname) && LOOPBACK_HOSTS.has(target.hostname);
}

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

  if (isSelfRedirect(parsed)) {
    throw new BadRequestError("Cannot shorten a URL pointing to this domain");
  }

  return parsed.toString();
}
