import { env } from "./env.js";

export const ACCESS_TOKEN_COOKIE_NAME = "accessToken";

const isProduction = env.NODE_ENV === "production";

export const cookieOptions = {
  httpOnly: true,
  sameSite: isProduction ? "none" : "lax",
  secure: isProduction,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
};

export const clearCookieOptions = {
  httpOnly: true,
  sameSite: isProduction ? "none" : "lax",
  secure: isProduction,
  path: "/",
};
