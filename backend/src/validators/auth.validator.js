import { z } from "zod";

const MAX_PASSWORD_LENGTH = 72;

export const registerSchema = z.object({
  name: z
    .string({
      required_error: "Name is required",
      invalid_type_error: "Name is required",
    })
    .trim()
    .min(1, "Name is required")
    .max(100, "Name must be at most 100 characters"),
  email: z
    .string({
      required_error: "Valid email is required",
      invalid_type_error: "Valid email is required",
    })
    .trim()
    .min(1, "Valid email is required")
    .email("Valid email is required")
    .toLowerCase(),
  password: z
    .string({
      required_error: "Password must be at least 6 characters",
      invalid_type_error: "Password must be at least 6 characters",
    })
    .min(6, "Password must be at least 6 characters")
    .max(MAX_PASSWORD_LENGTH, `Password must be at most ${MAX_PASSWORD_LENGTH} characters`),
});

export const loginSchema = z.object({
  email: z.string().trim().min(1).email().toLowerCase(),
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});
