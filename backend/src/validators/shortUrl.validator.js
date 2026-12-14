import { z } from "zod";
import { validateTargetUrl } from "../utils/urlValidator.js";

export const CUSTOM_SLUG_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;
export const RESERVED_SLUGS = new Set(["api", "health", "auth", "dashboard", "analytics"]);

const urlSchema = z.any().transform((val, ctx) => {
  try {
    return validateTargetUrl(val);
  } catch (err) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: err.message,
    });
    return z.NEVER;
  }
});

const slugSchema = z
  .any()
  .optional()
  .transform((val, ctx) => {
    if (val === undefined || val === null) {
      return null;
    }
    if (typeof val !== "string") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Custom slug must be a string",
      });
      return z.NEVER;
    }

    const trimmed = val.trim();
    if (!trimmed) {
      return null;
    }

    if (!CUSTOM_SLUG_REGEX.test(trimmed)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "Custom slug must be 3-32 characters using letters, numbers, hyphens, or underscores",
      });
      return z.NEVER;
    }

    if (RESERVED_SLUGS.has(trimmed.toLowerCase())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "This custom slug is reserved",
      });
      return z.NEVER;
    }

    return trimmed;
  });

const expiresAtSchema = z
  .any()
  .optional()
  .transform((val, ctx) => {
    if (val === undefined || val === null || val === "") {
      return null;
    }
    if (typeof val !== "string") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid expiresAt date",
      });
      return z.NEVER;
    }

    const parsed = new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid expiresAt date",
      });
      return z.NEVER;
    }

    if (parsed <= new Date()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "expiresAt must be in the future",
      });
      return z.NEVER;
    }

    return parsed;
  });

export const createShortUrlSchema = z.object({
  url: urlSchema,
  slug: slugSchema,
  expiresAt: expiresAtSchema,
});

export const shortUrlParamSchema = z.object({
  shortUrl: z
    .string()
    .trim()
    .min(1, "Short URL slug is required")
    .max(128, "Invalid short URL slug"),
});
