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
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { messages } from "@/config/messages";
import { createQrCode } from "@/features/qr-codes/actions/qr-code-actions";
import {
  createQrCodeCreateSchema,
  type QrCodeCreateInput,
  type QrCodeCreateValues,
} from "@/features/qr-codes/schemas/qr-code-schema";
import { NEW_QR_UTM, type QrCreatePrefill } from "@/features/qr-codes/prefill";
import { campaignUtmValue } from "@/lib/qr/utm";
import { buildRedirectUrl, createQrSlug } from "@/lib/qr/create-slug";
import { DEFAULT_QR_STYLE } from "@/lib/qr/qr-style";

import { QR_STYLE_ID, QrEditorTabs, revealInvalidField, type QrEditorTab } from "./qr-editor-tabs";
import { qrEditorCardClass } from "./qr-editor-spacing";
import { QrPreview } from "./qr-preview";
import { QrStyleControls } from "./qr-style-controls";
import { UtmFields } from "./utm-fields";

const NO_CAMPAIGN = "none";

export type QrCodeCreateFormProps = {
  qrBaseUrl: string;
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
  const form = useForm<QrCodeCreateInput, unknown, QrCodeCreateValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: prefill?.name ?? "",
      destinationUrl: prefill?.destinationUrl ?? "",
      slug: "",
      style: prefill?.style ?? DEFAULT_QR_STYLE,
      campaignId: prefill?.campaignId ?? "",
      utm: prefill?.utm ?? NEW_QR_UTM,
    },
    mode: "onBlur",
    // Focus is handled by revealInvalidField(), which first opens the field's tab.
    shouldFocusError: false,
  });
  const [tab, setTab] = useState<QrEditorTab>("data");
  const { errors } = form.formState;
  const style = useWatch({ control: form.control, name: "style" });
  const slug = useWatch({ control: form.control, name: "slug" });
  const campaignId = useWatch({ control: form.control, name: "campaignId" });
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
        revealInvalidField(form.formState.errors, setTab);
        if (fieldErrors.style || fieldErrors.slug) {
          setTab("preview");
          toast.error(t.styleInvalid);
        } else if (fieldErrors.utm) toast.error(messages.utm.invalid);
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
      <form
        onSubmit={(event) =>
          void form.handleSubmit(submit, (invalid) => revealInvalidField(invalid, setTab))(event)
        }
        noValidate
      >
        <QrEditorTabs
          tab={tab}
          onTabChange={setTab}
          data={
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
                    {errors.name && (
                      <FieldError id="qr-name-error">{errors.name.message}</FieldError>
                    )}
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
                      <FieldError id="qr-destination-error">
                        {errors.destinationUrl.message}
                      </FieldError>
                    ) : (
                      <FieldDescription id="qr-destination-hint">
                        {t.destinationHint}
                      </FieldDescription>
                    )}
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
                  <UtmFields qrBaseUrl={qrBaseUrl} campaignLocked={Boolean(campaignId)} />
                </FieldGroup>
              </CardContent>
            </Card>
          }
          preview={
            <Card className={qrEditorCardClass}>
              <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-10">
                <div className="mx-auto grid w-full max-w-72 content-start gap-4 lg:sticky lg:top-24 lg:max-w-none">
                  <QrPreview
                    data={previewUrl}
                    style={style}
                    label={`${t.preview}: ${previewUrl}`}
                  />
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Badge variant="secondary">{t.previewBadge}</Badge> {t.previewPendingUrl}
                  </p>
                  <code
                    className="block rounded-lg border bg-background/60 px-3 py-2 font-mono text-xs break-all text-muted-foreground"
                    data-testid="preview-url"
                  >
                    {previewUrl}
                  </code>
                  {styleError && <FieldError>{styleError}</FieldError>}
                </div>
                <div className="grid content-start gap-2">
                  <h2 className="font-medium">{t.style}</h2>
                  <p className="text-sm text-muted-foreground">{t.saveStyleHint}</p>
                  <QrStyleControls
                    idPrefix={QR_STYLE_ID}
                    value={style}
                    onChange={(next) =>
                      form.setValue("style", next, { shouldDirty: true, shouldValidate: true })
                    }
                  />
                </div>
              </CardContent>
            </Card>
          }
          actions={
            <div className="sticky bottom-0 z-10 -mx-4 flex justify-end gap-3 border-t bg-background/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
              <Button asChild variant="ghost" size="lg" className="h-10">
                <Link href={cancelHref}>{t.cancel}</Link>
              </Button>
              <Button type="submit" size="lg" className="h-10" disabled={busy || !slug}>
                {busy && <Loader2 className="animate-spin" aria-hidden />}
                {busy ? t.creating : t.create}
              </Button>
            </div>
          }
        />
      </form>
    </FormProvider>
  );
}
