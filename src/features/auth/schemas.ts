import { z } from "zod";

import { messages } from "@/config/messages";

const email = z.email({ error: messages.auth.invalidEmail }).trim().toLowerCase();

export const loginSchema = z.object({
  email,
  password: z.string().min(1, { error: messages.auth.passwordTooShort }),
});

export const registerSchema = z
  .object({
    email,
    password: z.string().min(8, { error: messages.auth.passwordTooShort }).max(72),
    passwordConfirm: z.string(),
  })
  .refine((v) => v.password === v.passwordConfirm, {
    error: messages.auth.passwordMismatch,
    path: ["passwordConfirm"],
  });

/** Only allow same-origin relative paths as post-login targets. */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") return "/dashboard";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/dashboard";
  }
  return value;
}
