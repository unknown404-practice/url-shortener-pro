import { ACCESS_TOKEN_COOKIE_NAME } from "../config/cookie.config.js";
import { findUserById } from "../dao/user.dao.js";
import { UnauthorizedError } from "../utils/appError.js";
import { verifyToken } from "../utils/jwt.js";
import { wrapAsync } from "../utils/wrapAsync.js";

export async function resolveUserFromCookie(req) {
  const token = req.cookies?.[ACCESS_TOKEN_COOKIE_NAME];
  if (typeof token !== "string" || !token) {
    return null;
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch {
    return null;
  }

  if (typeof decoded?.id !== "string" || !decoded.id) {
    return null;
  }

  try {
    return await findUserById(decoded.id);
  } catch (err) {
    if (err?.name === "CastError") {
      return null;
    }
    throw err;
  }
}

export const authMiddleware = wrapAsync(async (req, _res, next) => {
  const user = await resolveUserFromCookie(req);
  if (!user) {
    throw new UnauthorizedError("Unauthorized");
  }

  req.user = user;
  next();
});
