"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@yourcodingbro/components";
import Link from "next/link";
import { Controller, FormProvider, useForm, useWatch, type Resolver } from "react-hook-form";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@yourcodingbro/components";
import { messages } from "@/config/messages";
import { createQrCode } from "@/features/qr-codes/actions/qr-code-actions";
import { DestinationFields } from "@/features/qr-codes/dynamic-url/components/destination-fields";
import { campaignUtmValue } from "@/features/qr-codes/dynamic-url/lib/utm";
import type { UtmFormValues } from "@/features/qr-codes/dynamic-url/prefill";
import { EventFields } from "@/features/qr-codes/events/components/event-fields";
import type { EventFormInput } from "@/features/qr-codes/events/schema";
import { FeedbackFields } from "@/features/qr-codes/feedback/components/feedback-fields";
import type { FeedbackFormInput } from "@/features/qr-codes/feedback/schema";
import { emptyPrefill, type QrCreatePrefill } from "@/features/qr-codes/prefill";
import {
  createQrCodeCreateSchema,
  type QrCodeCreateValues,
} from "@/features/qr-codes/schemas/qr-code-schema";
import type { QrType } from "@/features/qr-codes/types";
import type { QrStyle } from "@/lib/qr/qr-style";
import { createQrSlug } from "@/lib/qr/create-slug";
import { qrPayloadUrl } from "@/lib/qr/public-page";
import { DEFAULT_QR_STYLE } from "@/lib/qr/qr-style";

import { QrCodeCard } from "./qr-code-card";
import { QrEditorLayout } from "./qr-editor-layout";
import { qrEditorCardClass } from "./qr-editor-spacing";
import { QrPagePreview } from "./qr-page-preview";

const NO_CAMPAIGN = "none";

/** Values of every type's fields; the schema validates only the chosen type's part. */
type CreateFormValues = {
  type: QrType;
  name: string;
  slug: string;
  style: QrStyle;
  campaignId: string;
  utm: UtmFormValues;
  destinationUrl: string;
  event: EventFormInput;
  feedback: FeedbackFormInput;
};

export type QrCodeCreateFormProps = {
  qrBaseUrl: string;
  /** Dynamic URL (default), Event page or Feedback form. */
  type?: QrType;
  /** The user's campaigns for the campaign picker. */
  campaigns: { id: string; name: string }[];
  /** Starting values (duplicate or "new code in campaign"); nothing is saved until submit. */
  prefill?: QrCreatePrefill;
  /** Where "Mégse" leads; cancelling never creates anything. */
  cancelHref: string;
};

/**
 * One form for details + appearance. Nothing is saved until submit; the live
 * preview encodes the future /r/[slug] URL using a client-generated slug.
 */
export function QrCodeCreateForm({
  qrBaseUrl,
  type = "url",
  campaigns,
  prefill,
  cancelHref,
}: QrCodeCreateFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  // Blocks a second submit before React re-renders the disabled button.
  const submittingRef = useRef(false);
  const schema = useMemo(() => createQrCodeCreateSchema(qrBaseUrl), [qrBaseUrl]);
  const start = prefill ?? emptyPrefill(type);
  const form = useForm<CreateFormValues, unknown, QrCodeCreateValues>({
    // The union schema picks the member by `type` and drops the other types' fields.
    resolver: zodResolver(schema) as unknown as Resolver<
      CreateFormValues,
      unknown,
      QrCodeCreateValues
    >,
    defaultValues: {
      type: start.type,
      name: start.name,
      destinationUrl: start.destinationUrl,
      slug: "",
      style: start.style ?? DEFAULT_QR_STYLE,
      campaignId: start.campaignId ?? "",
      utm: start.utm,
      event: start.event,
      feedback: start.feedback,
    },
    mode: "onBlur",
  });
  const { errors } = form.formState;
  const style = useWatch({ control: form.control, name: "style" });
  const slug = useWatch({ control: form.control, name: "slug" });
  const campaignId = useWatch({ control: form.control, name: "campaignId" });
  const t = messages.qr;

  // Generated after mount so server and client render the same markup.
  useEffect(() => {
    form.setValue("slug", createQrSlug());
  }, [form]);

  // What the code will encode: /r/… for URL codes, the public page for Event / Feedback.
  const qrUrl = qrPayloadUrl(start.type, slug || "··········", qrBaseUrl);
  const busy = pending || done;

  // Runs after client validation passed. The server receives the raw form input and
  // validates it itself: the parsed output (e.g. null for a blank UTM field, UTC times of
  // an event) is not valid input for the same schema a second time.
  function submit() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    const input = form.getValues();
    startTransition(async () => {
      const result = await createQrCode(input);
      if (!result.ok) {
        submittingRef.current = false;
        const fieldErrors = result.fieldErrors ?? {};
        for (const [key, message] of Object.entries(fieldErrors)) {
          if (key === "name" || key === "destinationUrl") form.setError(key, { message });
          if (key === "event") form.setError("event.title", { message });
          if (key === "feedback") form.setError("feedback.title", { message });
        }
        const invalid = (["name", "destinationUrl", "event.title", "feedback.title"] as const).find(
          (field) => form.getFieldState(field).invalid,
        );
        if (invalid) form.setFocus(invalid);
        if (fieldErrors.style || fieldErrors.slug) toast.error(t.styleInvalid);
        else if (fieldErrors.utm) toast.error(messages.utm.invalid);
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
    <FormProvider {...form}>
      <form onSubmit={(event) => void form.handleSubmit(submit)(event)} noValidate aria-busy={busy}>
        <QrEditorLayout
          actions={(position) => (
            <>
              {position === "bottom" && (
                <Button asChild variant="ghost" size="lg" className="h-10">
                  <Link href={cancelHref}>{t.cancel}</Link>
                </Button>
              )}
              <Button type="submit" size="lg" className="h-10" disabled={busy || !slug}>
                {busy && <Loader2 className="animate-spin" aria-hidden />}
                {busy ? t.creating : t.create}
              </Button>
            </>
          )}
          preview={
            <>
              {start.type !== "url" && (
                <QrPagePreview
                  type={start.type}
                  slug={slug || "··········"}
                  pageUrl={qrUrl}
                  qrBaseUrl={qrBaseUrl}
                />
              )}
              <QrCodeCard
                data={qrUrl}
                style={style}
                onApplyStyle={(next) =>
                  form.setValue("style", next, { shouldDirty: true, shouldValidate: true })
                }
                styleDirty={false}
                styleError={styleError}
              >
                <div className="grid gap-1.5">
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="secondary">{t.previewBadge}</Badge> {t.encodedUrl}
                  </p>
                  <code
                    className="block rounded-lg border bg-background/60 px-3 py-2 font-mono text-xs break-all text-muted-foreground"
                    data-testid="preview-url"
                  >
                    {qrUrl}
                  </code>
                </div>
              </QrCodeCard>
            </>
          }
        >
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
                <Field>
                  <FieldLabel htmlFor="qr-campaign">{t.campaign}</FieldLabel>
                  <Controller
                    control={form.control}
                    name="campaignId"
                    render={({ field }) => (
                      <Select
                        value={field.value || NO_CAMPAIGN}
                        onValueChange={(value) => {
                          const id = value === NO_CAMPAIGN ? "" : value;
                          field.onChange(id);
                          // A campaign code carries the campaign's utm_campaign (the server
                          // sets it as well); without a campaign the field is free again.
                          const next = campaigns.find((c) => c.id === id);
                          form.setValue(
                            "utm.utm_campaign",
                            next ? (campaignUtmValue(next.name) ?? "") : "",
                            { shouldDirty: true },
                          );
                        }}
                      >
                        <SelectTrigger
                          id="qr-campaign"
                          className="w-full"
                          aria-describedby="qr-campaign-hint"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NO_CAMPAIGN}>{t.noCampaign}</SelectItem>
                          {campaigns.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FieldDescription id="qr-campaign-hint">{t.campaignHint}</FieldDescription>
                </Field>
                {start.type === "url" && (
                  <DestinationFields qrBaseUrl={qrBaseUrl} campaignLocked={Boolean(campaignId)} />
                )}
                {start.type === "event" && <EventFields />}
                {start.type === "feedback" && <FeedbackFields />}
              </FieldGroup>
            </CardContent>
          </Card>
        </QrEditorLayout>
      </form>
    </FormProvider>
  );
}
