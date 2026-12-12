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

  if (typeof decoded?.id !== "string" || !decoded.id) {
    throw new UnauthorizedError("Unauthorized");
  }

  let user;
  try {
    user = await findUserById(decoded.id);
  } catch (err) {
    if (err?.name === "CastError") {
      throw new UnauthorizedError("Unauthorized");
    }
    throw err;
  }

  if (!user) {
    throw new UnauthorizedError("Unauthorized");
  }

  req.user = user;
  next();
});
