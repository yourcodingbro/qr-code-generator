"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@yourcodingbro/components";
import { messages } from "@/config/messages";
import { updateProfileNames } from "@/features/profile/actions";
import {
  profileNamesSchema,
  type ProfileNamesInput,
  type ProfileNamesValues,
} from "@/features/profile/schemas";

export function ProfileForm({
  email,
  defaultValues,
}: {
  email: string | null;
  defaultValues: ProfileNamesInput;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const submittingRef = useRef(false);
  const form = useForm<ProfileNamesInput, unknown, ProfileNamesValues>({
    resolver: zodResolver(profileNamesSchema),
    defaultValues,
    mode: "onBlur",
  });
  const { errors, isDirty } = form.formState;
  const t = messages.profile;

  function submit(values: ProfileNamesValues) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    startTransition(async () => {
      const result = await updateProfileNames(values);
      submittingRef.current = false;
      if (!result.ok) {
        for (const [key, message] of Object.entries(result.fieldErrors ?? {})) {
          if (key === "firstName" || key === "lastName") form.setError(key, { message });
        }
        if (!result.fieldErrors) toast.error(result.error);
        return;
      }
      toast.success(t.saved);
      form.reset({ firstName: values.firstName, lastName: values.lastName ?? "" });
      // Re-fetch the layout so the header shows the new name immediately.
      router.refresh();
    });
  }

  return (
    <form onSubmit={(event) => void form.handleSubmit(submit)(event)} noValidate>
      <FieldGroup className="gap-6">
        <div className="grid gap-6 sm:grid-cols-2">
          <Field data-invalid={Boolean(errors.firstName)}>
            <FieldLabel htmlFor="profile-first-name">{t.firstName}</FieldLabel>
            <Input
              id="profile-first-name"
              autoComplete="given-name"
              aria-invalid={Boolean(errors.firstName)}
              aria-describedby={errors.firstName ? "profile-first-name-error" : undefined}
              {...form.register("firstName")}
            />
            {errors.firstName && (
              <FieldError id="profile-first-name-error">{errors.firstName.message}</FieldError>
            )}
          </Field>
          <Field data-invalid={Boolean(errors.lastName)}>
            <FieldLabel htmlFor="profile-last-name">{t.lastName}</FieldLabel>
            <Input
              id="profile-last-name"
              autoComplete="family-name"
              aria-invalid={Boolean(errors.lastName)}
              aria-describedby={errors.lastName ? "profile-last-name-error" : undefined}
              {...form.register("lastName")}
            />
            {errors.lastName && (
              <FieldError id="profile-last-name-error">{errors.lastName.message}</FieldError>
            )}
          </Field>
        </div>
        <Field>
          <FieldLabel htmlFor="profile-email">{t.email}</FieldLabel>
          <Input
            id="profile-email"
            value={email ?? ""}
            readOnly
            aria-readonly
            aria-describedby="profile-email-hint"
            className="text-muted-foreground"
          />
          <FieldDescription id="profile-email-hint">{t.emailHint}</FieldDescription>
        </Field>
        <div>
          <Button type="submit" size="lg" className="h-10 px-4" disabled={pending || !isDirty}>
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            {pending ? t.saving : t.save}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
