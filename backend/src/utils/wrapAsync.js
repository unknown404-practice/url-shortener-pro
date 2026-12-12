/**
 * Wraps an async Express route handler and forwards rejected promises to next().
 */
export function wrapAsync(fn) {
  return function asyncHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
