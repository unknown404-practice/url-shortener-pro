import { wrapAsync } from "../utils/wrapAsync.js";
import { resolveUserFromCookie } from "./auth.middleware.js";

/**
 * Optional auth middleware: attaches req.user when accessToken cookie is valid,
 * otherwise continues as anonymous without throwing.
 */
export const attachUser = wrapAsync(async (req, _res, next) => {
  req.user = await resolveUserFromCookie(req);
  next();
});
