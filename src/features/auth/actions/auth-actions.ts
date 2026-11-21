"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { messages } from "@/config/messages";
import { loginSchema, registerSchema, safeNextPath } from "@/features/auth/schemas";
import { createSupabaseServerClient } from "@/supabase/server";

export type AuthFormState = {
  error?: string;
  info?: string;
  fieldErrors?: Partial<Record<"email" | "password" | "passwordConfirm", string>>;
  values?: { email?: string };
};

function fieldErrorsOf(issues: { path: PropertyKey[]; message: string }[]) {
  const result: AuthFormState["fieldErrors"] = {};
  for (const issue of issues) {
    const key = issue.path[0] as keyof NonNullable<AuthFormState["fieldErrors"]>;
    result[key] ??= issue.message;
  }
  return result;
}

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsOf(parsed.error.issues), values: { email } };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { error: messages.auth.invalidCredentials, values: { email } };
  }
  redirect(safeNextPath(formData.get("next")));
}

export async function signUp(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = registerSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    passwordConfirm: formData.get("passwordConfirm"),
  });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsOf(parsed.error.issues), values: { email } };
  }

  const origin = (await headers()).get("origin");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: origin ? { emailRedirectTo: `${origin}/auth/confirm` } : undefined,
  });
  if (error) {
    return { error: error.message || messages.auth.genericError, values: { email } };
  }
  // With email confirmation enabled there is no session until the link is opened.
  if (!data.session) {
    return { info: messages.auth.checkEmail, values: { email } };
  }
  redirect("/dashboard");
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
