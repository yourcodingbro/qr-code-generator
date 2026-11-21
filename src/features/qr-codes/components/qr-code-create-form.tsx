"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { messages } from "@/config/messages";
import { createQrCode } from "@/features/qr-codes/actions/qr-code-actions";
import {
  createQrCodeCreateSchema,
  type QrCodeCreateInput,
  type QrCodeCreateValues,
} from "@/features/qr-codes/schemas/qr-code-schema";
import { buildRedirectUrl, createQrSlug } from "@/lib/qr/create-slug";
import { DEFAULT_QR_STYLE } from "@/lib/qr/qr-style";
import { cn } from "@/lib/utils";

import { qrEditorCardClass } from "./qr-editor-spacing";
import { QrPreview } from "./style/qr-preview";
import { QrStyleControls } from "./style/qr-style-controls";

/**
 * One form for details + appearance. Nothing is saved until submit; the live
 * preview encodes the future /r/[slug] URL using a client-generated slug.
 */
export function QrCodeCreateForm({ qrBaseUrl }: { qrBaseUrl: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  // Blocks a second submit before React re-renders the disabled button.
  const submittingRef = useRef(false);
  const schema = useMemo(() => createQrCodeCreateSchema(qrBaseUrl), [qrBaseUrl]);
  const form = useForm<QrCodeCreateInput, unknown, QrCodeCreateValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", destinationUrl: "", slug: "", style: DEFAULT_QR_STYLE },
    mode: "onBlur",
  });
  const { errors } = form.formState;
  const style = useWatch({ control: form.control, name: "style" });
  const slug = useWatch({ control: form.control, name: "slug" });
  const t = messages.qr;

  // Generated after mount so server and client render the same markup.
  useEffect(() => {
    form.setValue("slug", createQrSlug());
  }, [form]);

  const previewUrl = buildRedirectUrl(slug || "··········", qrBaseUrl);
  const busy = pending || done;

  function submit(values: QrCodeCreateValues) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    startTransition(async () => {
      const result = await createQrCode(values);
      if (!result.ok) {
        submittingRef.current = false;
        const fieldErrors = result.fieldErrors ?? {};
        for (const [key, message] of Object.entries(fieldErrors)) {
          if (key === "name" || key === "destinationUrl") form.setError(key, { message });
        }
        if (fieldErrors.style || fieldErrors.slug) toast.error(t.styleInvalid);
        else if (!result.fieldErrors) toast.error(result.error);
        return;
      }
      setDone(true);
      toast.success(t.created);
      router.push(`/dashboard/qr-codes/${result.data.id}`);
    });
  }

  const styleError = errors.style
    ? errors.style.foreground?.message === "low_contrast"
      ? t.lowContrast
      : t.styleInvalid
    : null;

  return (
    <form
      onSubmit={(event) => void form.handleSubmit(submit)(event)}
      noValidate
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8"
    >
      <div className="grid min-w-0 gap-6 lg:gap-8">
        <Card className={qrEditorCardClass}>
          <CardHeader>
            <CardTitle>{t.detailsSection}</CardTitle>
          </CardHeader>
          <CardContent>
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
            </FieldGroup>
          </CardContent>
        </Card>

        <Card className={qrEditorCardClass}>
          <CardHeader>
            <CardTitle>{t.style}</CardTitle>
            <CardDescription>{t.saveStyleHint}</CardDescription>
          </CardHeader>
          <CardContent>
            <QrStyleControls
              value={style}
              onChange={(next) =>
                form.setValue("style", next, { shouldDirty: true, shouldValidate: true })
              }
            />
          </CardContent>
        </Card>
      </div>

      <Card className={cn(qrEditorCardClass, "lg:sticky lg:top-24")}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {t.preview} <Badge variant="secondary">{t.previewBadge}</Badge>
          </CardTitle>
          <CardDescription>{t.previewPendingUrl}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <QrPreview data={previewUrl} style={style} label={`${t.preview}: ${previewUrl}`} />
          <code
            className="block rounded-lg border bg-background/60 px-3 py-2 font-mono text-xs break-all text-muted-foreground"
            data-testid="preview-url"
          >
            {previewUrl}
          </code>
          {styleError && <FieldError>{styleError}</FieldError>}
          <Button type="submit" size="lg" className="h-10 w-full" disabled={busy || !slug}>
            {busy && <Loader2 className="animate-spin" aria-hidden />}
            {busy ? t.creating : t.create}
          </Button>
        </CardContent>
      </Card>
    </form>
  );
}
