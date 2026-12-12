import {
  ACCESS_TOKEN_COOKIE_NAME,
  clearCookieOptions,
  cookieOptions,
} from "../config/cookie.config.js";
import { loginUserService, registerUserService, sanitizeUser } from "../services/auth.service.js";
import { wrapAsync } from "../utils/wrapAsync.js";

export const registerUser = wrapAsync(async (req, res) => {
  const { user, token } = await registerUserService(req.body ?? {});

  res.cookie(ACCESS_TOKEN_COOKIE_NAME, token, cookieOptions);
  res.status(201).json({ user });
});

export const loginUser = wrapAsync(async (req, res) => {
  const { user, token } = await loginUserService(req.body ?? {});

  res.cookie(ACCESS_TOKEN_COOKIE_NAME, token, cookieOptions);
  res.status(200).json({ user });
});

export const logoutUser = wrapAsync(async (_req, res) => {
  res.clearCookie(ACCESS_TOKEN_COOKIE_NAME, clearCookieOptions);
  res.status(200).json({ message: "Logged out" });
});

export const getCurrentUser = wrapAsync(async (req, res) => {
  res.status(200).json({ user: sanitizeUser(req.user) });
});
