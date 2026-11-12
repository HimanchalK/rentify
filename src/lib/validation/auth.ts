import { z } from "zod";

// bcrypt only uses the first 72 BYTES of a password, so longer ones are refused
// (counting bytes, because some characters take more than one).
const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .refine((v) => new TextEncoder().encode(v).length <= 72, "Password is too long (72 bytes maximum)");

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name").max(100, "Name is too long"),
    email: z.string().trim().toLowerCase().email("Enter a valid email address").max(254, "Email is too long"),
    phone: z
      .string()
      .trim()
      .refine((v) => v === "" || /^[0-9+\-\s]{7,20}$/.test(v), "Enter a valid phone number")
      .optional(),
    password,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password").max(128),
});
