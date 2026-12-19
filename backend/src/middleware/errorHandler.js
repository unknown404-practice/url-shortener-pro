import { env } from "../config/env.js";
import { AppError, BadRequestError, ConflictError } from "../utils/appError.js";

/**
 * Global Express error handler. Normalizes Mongoose and AppError instances into JSON.
 */
export function errorHandler(err, _req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let normalizedError = err;

  if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && err?.status === 400)) {
    normalizedError = new BadRequestError("Invalid JSON payload");
  } else if (err instanceof URIError || err?.name === "URIError") {
    normalizedError = new BadRequestError("Invalid URL encoding");
  } else if (err?.code === 11000) {
    const duplicateField = Object.keys(err.keyPattern || {})[0] || "resource";
    normalizedError = new ConflictError(`Duplicate value for ${duplicateField}`);
  } else if (err?.name === "ValidationError") {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    normalizedError = new BadRequestError(messages.join(", ") || "Validation failed");
  } else if (err?.name === "CastError") {
    normalizedError = new BadRequestError(`Invalid ${err.path || "identifier"}`);
  }

  const isAppError = normalizedError instanceof AppError;
  const statusCode = isAppError ? normalizedError.statusCode : 500;
  const message = isAppError ? normalizedError.message : "Internal server error";

  if (!isAppError && env.NODE_ENV !== "test") {
    console.error("Unhandled error:", err);
  }

  const payload = {
    success: false,
    message,
  };

  if (env.NODE_ENV === "development" && !isAppError) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}
