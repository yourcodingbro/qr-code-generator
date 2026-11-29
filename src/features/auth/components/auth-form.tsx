"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Input } from "@yourcodingbro/components";
import { messages } from "@/config/messages";
import { signIn, signUp, type AuthFormState } from "@/features/auth/actions/auth-actions";
import { GoogleSignInButton } from "@/features/auth/components/google-sign-in-button";

type Mode = "login" | "register";

export function AuthForm({ mode }: { mode: Mode }) {
  const searchParams = useSearchParams();
  const [state, action, pending] = useActionState<AuthFormState, FormData>(
    mode === "login" ? signIn : signUp,
    {},
  );
  const t = messages.auth;
  // Only known codes map to messages; raw query text is never rendered.
  const urlErrors: Record<string, string> = { confirm: t.confirmFailed, oauth: t.oauthFailed };
  const urlError = urlErrors[searchParams.get("error") ?? ""];
  const fe = state.fieldErrors ?? {};

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">
          {mode === "login" ? t.loginTitle : t.registerTitle}
        </CardTitle>
        <CardDescription>
          {mode === "login" ? t.loginDescription : t.registerDescription}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <GoogleSignInButton />
        <FieldSeparator className="my-5">{t.or}</FieldSeparator>
        <form action={action} noValidate>
          <input type="hidden" name="next" value={searchParams.get("next") ?? ""} />
          <FieldGroup>
            {(state.error || urlError) && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{state.error ?? urlError}</AlertDescription>
              </Alert>
            )}
            {state.info && (
              <Alert role="status">
                <AlertDescription>{state.info}</AlertDescription>
              </Alert>
            )}
            <Field data-invalid={Boolean(fe.email)}>
              <FieldLabel htmlFor="email">{t.email}</FieldLabel>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                defaultValue={state.values?.email}
                aria-invalid={Boolean(fe.email)}
                aria-describedby={fe.email ? "email-error" : undefined}
              />
              {fe.email && <FieldError id="email-error">{fe.email}</FieldError>}
            </Field>
            <Field data-invalid={Boolean(fe.password)}>
              <FieldLabel htmlFor="password">{t.password}</FieldLabel>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                aria-invalid={Boolean(fe.password)}
                aria-describedby={fe.password ? "password-error" : undefined}
              />
              {fe.password && <FieldError id="password-error">{fe.password}</FieldError>}
            </Field>
            {mode === "register" && (
              <Field data-invalid={Boolean(fe.passwordConfirm)}>
                <FieldLabel htmlFor="passwordConfirm">{t.passwordConfirm}</FieldLabel>
                <Input
                  id="passwordConfirm"
                  name="passwordConfirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  aria-invalid={Boolean(fe.passwordConfirm)}
                  aria-describedby={fe.passwordConfirm ? "passwordConfirm-error" : undefined}
                />
                {fe.passwordConfirm && (
                  <FieldError id="passwordConfirm-error">{fe.passwordConfirm}</FieldError>
                )}
              </Field>
            )}
            <Button type="submit" size="lg" className="h-10 w-full" disabled={pending}>
              {pending && <Loader2 className="animate-spin" aria-hidden />}
              {mode === "login" ? t.submitLogin : t.submitRegister}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              {mode === "login" ? t.noAccount : t.hasAccount}{" "}
              <Link
                href={mode === "login" ? "/register" : "/login"}
                className="rounded font-medium text-[oklch(0.78_0.13_255)] underline-offset-4 hover:underline"
              >
                {mode === "login" ? messages.nav.register : messages.nav.login}
              </Link>
            </p>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
