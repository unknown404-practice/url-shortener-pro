import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
if (process.env.NODE_ENV !== "test") {
  dotenv.config({ path: path.resolve(__dirname, "../../.env") });
  dotenv.config();
}

const emptyToUndefined = (v) =>
  typeof v === "string" && v.trim() === "" ? undefined : v;

const urlListSchema = z
  .string()
  .trim()
  .transform((val) =>
    val
      .split(",")
      .map((item) => item.trim().replace(/\/+$/, ""))
      .filter(Boolean)
  )
  .refine((urls) => urls.length > 0 && urls.every((u) => z.string().url().safeParse(u).success), {
    message: "Must be a valid URL or comma-separated list of URLs",
  });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  MONGO_URI: z.string().trim().min(1, "MONGO_URI is required"),
  REDIS_URL: z.string().trim().min(1).default("redis://localhost:6379"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  JWT_EXPIRES_IN: z.string().trim().default("7d"),
  APP_URL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .url()
      .default(process.env.RENDER_EXTERNAL_URL?.trim() || "http://localhost:3000")
      .transform((v) => v.replace(/\/+$/, ""))
  ),
  FRONTEND_URL: z.preprocess(
    emptyToUndefined,
    urlListSchema.default("http://localhost:5173")
  ),
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  FRONTEND_URL: parsed.data.FRONTEND_URL[0],
  FRONTEND_URLS: parsed.data.FRONTEND_URL,
};
