"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Download, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { messages } from "@/config/messages";
import { updateQrCode } from "@/features/qr-codes/actions/qr-code-actions";
import {
  createQrCodeFormSchema,
  type QrCodeUpdateInput,
} from "@/features/qr-codes/schemas/qr-code-schema";
import { buildQrOptions, isReadableColorPair, qrStyleSchema } from "@/lib/qr/qr-style";
import { UTM_KEYS } from "@/lib/qr/utm";

import { QR_STYLE_ID, QrEditorTabs, revealInvalidField, type QrEditorTab } from "./qr-editor-tabs";
import { qrEditorCardClass } from "./qr-editor-spacing";
import { QrPreview } from "./qr-preview";
import { QrStyleControls } from "./qr-style-controls";
import { UtmFields } from "./utm-fields";

function createEditSchema(qrBaseUrl: string) {
  return createQrCodeFormSchema(qrBaseUrl).extend({ style: qrStyleSchema });
}
type EditInput = z.input<ReturnType<typeof createEditSchema>>;
type EditValues = z.output<ReturnType<typeof createEditSchema>>;

type Props = {
  qrBaseUrl: string;
  qrCodeId: string;
  /** Saved name, destination, UTM values and appearance. */
  defaultValues: EditInput;
  /** The permanent /r/ URL the QR code encodes (never the destination). */
  redirectUrl: string;
  /** Download file name without extension. */
  fileName: string;
  /** Further non-visual cards for the Data tab (short link, status, campaign, dates). */
  dataAside?: React.ReactNode;
  /** In a campaign: utm_campaign comes from the campaign name and is read-only. */
  inCampaign?: boolean;
};

/**
 * Edits an existing QR code in two tabs sharing one form: Data (name, destination,
 * UTM) and Preview (live preview, appearance, downloads). One save sends every
 * changed field, details and appearance together. Creation: QrCodeCreateForm.
 */
export function QrCodeForm(props: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<QrEditorTab>("data");
  const [downloading, setDownloading] = useState(false);
  const schema = useMemo(() => createEditSchema(props.qrBaseUrl), [props.qrBaseUrl]);
  const form = useForm<EditInput, unknown, EditValues>({
    resolver: zodResolver(schema),
    defaultValues: props.defaultValues,
    mode: "onBlur",
    // Focus is handled by revealInvalidField(), which first opens the field's tab.
    shouldFocusError: false,
  });
  const { errors, isDirty } = form.formState;

  // useForm reads defaultValues only on mount. Assigning or removing a campaign changes
  // utm_campaign on the server; after router.refresh() take the saved value into the field
  // (and so into the destination preview) without touching other unsaved edits.
  const savedUtmCampaign = props.defaultValues.utm?.utm_campaign ?? "";
  useEffect(() => {
    if (form.formState.defaultValues?.utm?.utm_campaign === savedUtmCampaign) return;
    form.resetField("utm.utm_campaign", { defaultValue: savedUtmCampaign });
  }, [form, savedUtmCampaign]);
  const style = useWatch({ control: form.control, name: "style" });
  const readable = isReadableColorPair(style.foreground, style.background);
  const t = messages.qr;

  // Validates the whole form, then sends only the edited fields (raw input; the server re-validates).
  const onSubmit = form.handleSubmit(
    () => {
      const input = form.getValues();
      const dirty = form.formState.dirtyFields;
      const dirtyUtm = UTM_KEYS.filter((k) => dirty.utm?.[k]);
      const patch: QrCodeUpdateInput = {
        ...(dirty.name && { name: input.name }),
        ...(dirty.destinationUrl && { destinationUrl: input.destinationUrl }),
        ...(dirtyUtm.length > 0 && {
          utm: Object.fromEntries(dirtyUtm.map((k) => [k, input.utm?.[k] ?? ""])),
        }),
        ...(form.getFieldState("style").isDirty && { style: input.style }),
      };

      startTransition(async () => {
        const result = await updateQrCode(props.qrCodeId, patch);

        if (!result.ok) {
          for (const [key, message] of Object.entries(result.fieldErrors ?? {})) {
            if (key === "name" || key === "destinationUrl") form.setError(key, { message });
          }
          if (result.fieldErrors?.style) {
            form.setError("style", { message: t.styleInvalid });
          }
          revealInvalidField(form.formState.errors, setTab);
          if (!result.fieldErrors?.name && !result.fieldErrors?.destinationUrl) {
            toast.error(result.fieldErrors?.style ? t.styleInvalid : result.error);
          }
          return;
        }

        toast.success(t.saved);
        // The saved input becomes the new baseline, so the new values stay in the fields.
        form.reset(input);
        router.refresh();
      });
    },
    (invalid) => revealInvalidField(invalid, setTab),
  );

  async function download(extension: "png" | "svg") {
    if (!readable) return;
    setDownloading(true);
    try {
      const { default: QRCode } = await import("qr-code-styling");
      // Same options as the preview at the chosen resolution (PNG pixels / SVG size).
      const options = buildQrOptions(props.redirectUrl, style);
      const qr = new QRCode({ ...options, type: extension === "png" ? "canvas" : "svg" });
      await qr.download({ name: props.fileName, extension });
    } catch {
      toast.error(messages.auth.genericError);
    } finally {
      setDownloading(false);
    }
  }

  const styleError = errors.style
    ? errors.style.foreground?.message === "low_contrast"
      ? t.lowContrast
      : t.styleInvalid
    : null;

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate>
        <QrEditorTabs
          tab={tab}
          onTabChange={setTab}
          data={
            <div className="grid gap-6 lg:grid-cols-5 lg:gap-8">
              <Card className={`${qrEditorCardClass} lg:col-span-3`}>
                <CardHeader>
                  <CardTitle>{t.edit}</CardTitle>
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
                    <UtmFields qrBaseUrl={props.qrBaseUrl} campaignLocked={props.inCampaign} />
                  </FieldGroup>
                </CardContent>
              </Card>
              <div className="grid content-start gap-6 lg:col-span-2 lg:gap-8">
                {props.dataAside}
              </div>
            </div>
          }
          preview={
            <Card className={qrEditorCardClass}>
              <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-10">
                <div className="mx-auto grid w-full max-w-72 content-start gap-4 lg:sticky lg:top-24 lg:max-w-none">
                  <QrPreview
                    data={props.redirectUrl}
                    style={style}
                    label={`${t.preview}: ${props.redirectUrl}`}
                  />
                  {styleError && <FieldError>{styleError}</FieldError>}
                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      type="button"
                      size="lg"
                      variant="outline"
                      onClick={() => download("png")}
                      disabled={!readable || downloading}
                    >
                      <Download aria-hidden /> {t.downloadPng}
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      variant="outline"
                      onClick={() => download("svg")}
                      disabled={!readable || downloading}
                    >
                      <Download aria-hidden /> {t.downloadSvg}
                    </Button>
                  </div>
                  {form.getFieldState("style").isDirty && (
                    <p role="status" className="text-xs text-muted-foreground">
                      {t.unsavedStyle}
                    </p>
                  )}
                </div>
                <div className="grid content-start gap-2">
                  <h2 className="font-medium">{t.style}</h2>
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
            <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-3 border-t bg-background/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
              {isDirty && (
                <p role="status" className="mr-auto text-sm text-muted-foreground">
                  {t.unsavedChanges}
                </p>
              )}
              <Button type="submit" size="lg" className="h-10 px-4" disabled={pending || !isDirty}>
                {pending && <Loader2 className="animate-spin" aria-hidden />}
                {pending ? t.saving : t.save}
              </Button>
            </div>
          }
        />
      </form>
    </FormProvider>
  );
}
