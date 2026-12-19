import { env } from "../config/env.js";
import { BadRequestError } from "./appError.js";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);
// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
const STANDARD_WEB_PORTS = new Set(["80", "443"]);
const LOOPBACK_HOSTS = new Set([
  "localhost",
  "0.0.0.0",
  "[::]",
  "[::1]",
  "[0:0:0:0:0:0:0:1]",
  "[::ffff:127.0.0.1]",
  "[::ffff:7f00:1]",
]);

export const CUSTOM_SLUG_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;
export const RESERVED_SLUGS = new Set([
  "api",
  "health",
  "auth",
  "dashboard",
  "analytics",
  "login",
  "register",
  "logout",
]);

function isLoopbackHost(hostname) {
  if (LOOPBACK_HOSTS.has(hostname)) {
    return true;
  }
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) {
    return true;
  }
  return /^\[::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}\]$/.test(hostname);
}

function getNormalizedHostParts(urlObj) {
  const hostname = urlObj.hostname.replace(/\.+$/, "").toLowerCase();
  const port = urlObj.port || (urlObj.protocol === "https:" ? "443" : "80");
  return { hostname, port };
}

const appUrlParts = getNormalizedHostParts(new URL(env.APP_URL));

function isSelfRedirect(parsedUrl) {
  const target = getNormalizedHostParts(parsedUrl);
  const samePort = target.port === appUrlParts.port;
  const bothStandardPorts =
    STANDARD_WEB_PORTS.has(target.port) && STANDARD_WEB_PORTS.has(appUrlParts.port);

  if (!samePort && !bothStandardPorts) {
    return false;
  }
  if (target.hostname === appUrlParts.hostname) {
    return true;
  }
  return isLoopbackHost(appUrlParts.hostname) && isLoopbackHost(target.hostname);
}

/**
 * Defense-in-depth check for redirect targets retrieved from cache or database.
 * Ensures only valid http/https URLs without credentials, control characters, or self-loops are redirected.
 */
export function isSafeRedirectTarget(rawUrl) {
  if (
    typeof rawUrl !== "string" ||
    !rawUrl ||
    rawUrl !== rawUrl.trim() ||
    CONTROL_CHAR_REGEX.test(rawUrl)
  ) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    return !isSelfRedirect(parsed);
  } catch {
    return false;
  }
}

/**
 * Validates and normalizes user-supplied target URLs.
 * Blocks non-HTTP(S) schemes, control characters, embedded credentials, and self-referential redirect loops.
 */
export function validateTargetUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    throw new BadRequestError("URL is required");
  }

  const trimmed = rawUrl.trim();
  if (CONTROL_CHAR_REGEX.test(trimmed)) {
    throw new BadRequestError("URL contains invalid control characters");
  }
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

  if (parsed.username || parsed.password) {
    throw new BadRequestError("URLs with embedded credentials are not allowed");
  }

  if (isSelfRedirect(parsed)) {
    throw new BadRequestError("Cannot shorten a URL pointing to this domain");
  }

  return parsed.toString();
}

/**
 * Validates and normalizes an optional custom slug.
 * Returns null when omitted/empty, or throws BadRequestError on invalid/reserved slugs.
 */
export function validateCustomSlug(slug) {
  if (slug === undefined || slug === null) {
    return null;
  }
  if (typeof slug !== "string") {
    throw new BadRequestError("Custom slug must be a string");
  }

  const trimmed = slug.trim();
  if (!trimmed) {
    return null;
  }

  if (!CUSTOM_SLUG_REGEX.test(trimmed)) {
    throw new BadRequestError(
      "Custom slug must be 3-32 characters using letters, numbers, hyphens, or underscores"
    );
  }

  if (RESERVED_SLUGS.has(trimmed.toLowerCase())) {
    throw new BadRequestError("This custom slug is reserved");
  }

  return trimmed;
}
