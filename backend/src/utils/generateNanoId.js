import { nanoid } from "nanoid";

/**
 * Generates a URL-safe random identifier.
 * Abstracted here so the ID strategy can be swapped without touching services.
 */
export function generateNanoId(length = 7) {
  const size = Number.isInteger(length) && length > 0 ? length : 7;
  return nanoid(size);
}
