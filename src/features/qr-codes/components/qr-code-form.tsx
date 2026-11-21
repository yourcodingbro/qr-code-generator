"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { messages } from "@/config/messages";
import { updateQrCode } from "@/features/qr-codes/actions/qr-code-actions";
import {
  createQrCodeFormSchema,
  type QrCodeFormInput,
  type QrCodeFormValues,
} from "@/features/qr-codes/schemas/qr-code-schema";

/** Edits name and destination of an existing QR code (creation: QrCodeCreateForm). */
type Props = { qrBaseUrl: string; qrCodeId: string; defaultValues: QrCodeFormInput };

export function QrCodeForm(props: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const schema = useMemo(() => createQrCodeFormSchema(props.qrBaseUrl), [props.qrBaseUrl]);
  const form = useForm<QrCodeFormInput, unknown, QrCodeFormValues>({
    resolver: zodResolver(schema),
    defaultValues: props.defaultValues,
    mode: "onBlur",
  });
  const { errors, isDirty } = form.formState;
  const t = messages.qr;

  const onSubmit = form.handleSubmit((values) => {
    startTransition(async () => {
      const result = await updateQrCode(props.qrCodeId, values);

      if (!result.ok) {
        for (const [key, message] of Object.entries(result.fieldErrors ?? {})) {
          if (key === "name" || key === "destinationUrl") form.setError(key, { message });
        }
        if (!result.fieldErrors) toast.error(result.error);
        return;
      }

      toast.success(t.saved);
      form.reset(values);
      router.refresh();
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup className="gap-6">
        <Field data-invalid={Boolean(errors.name)}>
          <FieldLabel htmlFor="qr-name">{t.name}</FieldLabel>
          <Input
            id="qr-name"
            placeholder={t.namePlaceholder}
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "qr-name-error" : undefined}
            {...form.register("name")}
          />
          {errors.name && <FieldError id="qr-name-error">{errors.name.message}</FieldError>}
        </Field>
        <Field data-invalid={Boolean(errors.destinationUrl)}>
          <FieldLabel htmlFor="qr-destination">{t.destinationUrl}</FieldLabel>
          <Input
            id="qr-destination"
            type="url"
            inputMode="url"
            placeholder={t.destinationPlaceholder}
            autoComplete="off"
            aria-invalid={Boolean(errors.destinationUrl)}
            aria-describedby={
              errors.destinationUrl ? "qr-destination-error" : "qr-destination-hint"
            }
            {...form.register("destinationUrl")}
          />
          {errors.destinationUrl ? (
            <FieldError id="qr-destination-error">{errors.destinationUrl.message}</FieldError>
          ) : (
            <FieldDescription id="qr-destination-hint">{t.destinationHint}</FieldDescription>
          )}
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
