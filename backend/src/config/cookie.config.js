import { env } from "./env.js";

export const ACCESS_TOKEN_COOKIE_NAME = "accessToken";

const isProduction = env.NODE_ENV === "production";
const isSecureCookie = env.COOKIE_SECURE ?? isProduction;

export const cookieOptions = {
  httpOnly: true,
  sameSite: isSecureCookie ? "none" : "lax",
  secure: isSecureCookie,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
};

export const clearCookieOptions = {
  httpOnly: true,
  sameSite: isSecureCookie ? "none" : "lax",
  secure: isSecureCookie,
  path: "/",
};
