import { ACCESS_TOKEN_COOKIE_NAME } from "../config/cookie.config.js";
import { findUserById } from "../dao/user.dao.js";
import { UnauthorizedError } from "../utils/appError.js";
import { verifyToken } from "../utils/jwt.js";
import { wrapAsync } from "../utils/wrapAsync.js";

export const authMiddleware = wrapAsync(async (req, _res, next) => {
  const token = req.cookies?.[ACCESS_TOKEN_COOKIE_NAME];
  if (!token) {
    throw new UnauthorizedError("Unauthorized");
  }

  let decoded;
  try {
    decoded = verifyToken(token);
  } catch {
    throw new UnauthorizedError("Unauthorized");
  }

  if (!decoded?.id) {
    throw new UnauthorizedError("Unauthorized");
  }

  const user = await findUserById(decoded.id);
  if (!user) {
    throw new UnauthorizedError("Unauthorized");
  }

  req.user = user;
  next();
});
