import bcrypt from "bcryptjs";
import { createUser, findUserByEmail, findUserByEmailWithPassword } from "../dao/user.dao.js";
import { BadRequestError, ConflictError, UnauthorizedError } from "../utils/appError.js";
import { signToken } from "../utils/jwt.js";

// Precomputed bcrypt hash (10 rounds) used to equalize login timing when a user is not found.
const DUMMY_PASSWORD_HASH = "$2a$10$CwTycUXWue0Thq9StjUM0uJ8N8G6b9n4M1x0X8s9sN1s1s1s1s1sW";
const MAX_PASSWORD_LENGTH = 72;

export function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function registerUserService({ name, email, password }) {
  if (typeof name !== "string" || !name.trim()) {
    throw new BadRequestError("Name is required");
  }
  if (typeof email !== "string" || !email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw new BadRequestError("Valid email is required");
  }
  if (typeof password !== "string" || password.length < 6) {
    throw new BadRequestError("Password must be at least 6 characters");
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new BadRequestError(`Password must be at most ${MAX_PASSWORD_LENGTH} characters`);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await findUserByEmail(normalizedEmail);
  if (existingUser) {
    throw new ConflictError("Email already registered");
  }

  const user = await createUser({
    name: name.trim(),
    email: normalizedEmail,
    password,
  });

  const token = signToken({ id: user._id.toString() });
  return { user: sanitizeUser(user), token };
}

export async function loginUserService({ email, password }) {
  if (
    typeof email !== "string" ||
    !email.trim() ||
    typeof password !== "string" ||
    !password ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    throw new UnauthorizedError("Invalid credentials");
  }

  const user = await findUserByEmailWithPassword(email);
  if (!user) {
    await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
    throw new UnauthorizedError("Invalid credentials");
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new UnauthorizedError("Invalid credentials");
  }

  const token = signToken({ id: user._id.toString() });
  return { user: sanitizeUser(user), token };
}
