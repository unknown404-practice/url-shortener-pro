import { z } from "zod";
import { validateCustomSlug, validateTargetUrl } from "../utils/urlValidator.js";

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
    try {
      return validateCustomSlug(val);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: err.message,
      });
      return z.NEVER;
    }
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
