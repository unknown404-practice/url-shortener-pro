import { getUrlAnalyticsSummary, recordClickEvent } from "../dao/analytics.dao.js";
import { findUrlById } from "../dao/shortUrl.dao.js";
import { ForbiddenError, NotFoundError } from "../utils/appError.js";

export function parseUserAgent(ua = "") {
  const raw = typeof ua === "string" ? ua : "";

  let device = "Desktop";
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(raw)) {
    device = "Tablet";
  } else if (/mobile|iphone|ipod|android.*mobile|blackberry|opera mini|iemobile/i.test(raw)) {
    device = "Mobile";
  }

  let browser = "Other";
  if (/edg\//i.test(raw)) {
    browser = "Edge";
  } else if (/opr\/|opera/i.test(raw)) {
    browser = "Opera";
  } else if (/chrome|crios/i.test(raw)) {
    browser = "Chrome";
  } else if (/firefox|fxios/i.test(raw)) {
    browser = "Firefox";
  } else if (/safari/i.test(raw)) {
    browser = "Safari";
  } else if (/curl|postman|insomnia|bot|crawler/i.test(raw)) {
    browser = "Bot/CLI";
  }

  let os = "Other";
  if (/windows/i.test(raw)) {
    os = "Windows";
  } else if (/iphone|ipad|ipod/i.test(raw)) {
    os = "iOS";
  } else if (/android/i.test(raw)) {
    os = "Android";
  } else if (/mac os x|macintosh/i.test(raw)) {
    os = "macOS";
  } else if (/linux/i.test(raw)) {
    os = "Linux";
  }

  return { device, browser, os };
}

function normalizeReferrer(rawReferrer) {
  if (typeof rawReferrer !== "string" || !rawReferrer.trim()) {
    return "Direct";
  }
  try {
    const parsed = new URL(rawReferrer.trim());
    return parsed.hostname || "Direct";
  } catch {
    return rawReferrer.trim().slice(0, 120);
  }
}

export function logClickAsync(urlId, { userAgent = "", referrer = "" } = {}) {
  if (!urlId) return Promise.resolve(null);
  const { device, browser, os } = parseUserAgent(userAgent);
  const normalizedReferrer = normalizeReferrer(referrer);

  return recordClickEvent({
    urlId,
    referrer: normalizedReferrer,
    device,
    browser,
    os,
  }).catch((err) => {
    console.warn("Failed to record click event:", err?.message || err);
    return null;
  });
}

export async function getUrlAnalyticsService(urlId, userId, { timezone = "UTC" } = {}) {
  const urlDoc = await findUrlById(urlId);
  if (!urlDoc) {
    throw new NotFoundError("Short URL not found");
  }
  if (!urlDoc.user || urlDoc.user.toString() !== userId.toString()) {
    throw new ForbiddenError("You do not have permission to view analytics for this link");
  }

  const summary = await getUrlAnalyticsSummary(urlId, { timezone });
  return {
    ...summary,
    url: urlDoc,
  };
}
