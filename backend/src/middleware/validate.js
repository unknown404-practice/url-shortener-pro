import { BadRequestError, UnauthorizedError } from "../utils/appError.js";

/**
 * Generic Zod request validation middleware.
 * Accepts either a Zod schema (validates req.body) or a map of { body, params, query }.
 */
export function validate(schemaOrMap, options = {}) {
  const { statusCode = 400, message: overrideMessage = null } = options;

  const schemas =
    typeof schemaOrMap?.safeParse === "function"
      ? { body: schemaOrMap }
      : schemaOrMap;

  return (req, _res, next) => {
    for (const target of ["params", "query", "body"]) {
      const schema = schemas?.[target];
      if (!schema) continue;

      const result = schema.safeParse(req[target] ?? {});
      if (!result.success) {
        if (statusCode === 401) {
          return next(new UnauthorizedError(overrideMessage || "Invalid credentials"));
        }
        const firstIssue = result.error.issues[0];
        const errorMessage = overrideMessage || firstIssue?.message || "Validation failed";
        return next(new BadRequestError(errorMessage));
      }

      req[target] = result.data;
    }

    next();
  };
}
