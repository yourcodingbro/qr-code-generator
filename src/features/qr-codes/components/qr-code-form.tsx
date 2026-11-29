"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Download, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@yourcodingbro/components";
import { messages } from "@/config/messages";
import { updateQrCode } from "@/features/qr-codes/actions/qr-code-actions";
import {
  createQrCodeFormSchema,
  type QrCodeUpdateInput,
} from "@/features/qr-codes/schemas/qr-code-schema";
import { buildQrOptions, isReadableColorPair, qrStyleSchema } from "@/lib/qr/qr-style";
import { UTM_KEYS } from "@/lib/qr/utm";
import { cn } from "@/lib/utils";

import { QrDesignDrawer } from "./qr-design-drawer";
import { qrEditorCardClass } from "./qr-editor-spacing";
import { QrPreview } from "./qr-preview";
import { UtmFields } from "./utm-fields";
import { Separator } from "@/components/ui/separator";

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
  /** Non-visual cards below the data form (campaign membership). */
  dataExtras?: React.ReactNode;
  /** Shown under the preview card in the preview column (status, dates). */
  previewExtras?: React.ReactNode;
  /** In a campaign: utm_campaign comes from the campaign name and is read-only. */
  inCampaign?: boolean;
};

/**
 * Edits an existing QR code. Left: name, destination and UTM settings. Right (sticky on
 * desktop): the preview with an Edit button that opens the design drawer, then status and
 * dates. One form, saved by the Save button at the top or the bottom: both submit the same
 * form, share validation and the pending state, and send every changed field (details and
 * design) in one update. Creation: QrCodeCreateForm.
 */
export function QrCodeForm(props: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Blocks a second submit (e.g. a quick click on the other Save button) before React
  // re-renders both buttons disabled.
  const submittingRef = useRef(false);
  const [downloading, setDownloading] = useState(false);
  const schema = useMemo(() => createEditSchema(props.qrBaseUrl), [props.qrBaseUrl]);
  const form = useForm<EditInput, unknown, EditValues>({
    resolver: zodResolver(schema),
    defaultValues: props.defaultValues,
    mode: "onBlur",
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
  const styleDirty = form.getFieldState("style", form.formState).isDirty;
  const readable = isReadableColorPair(style.foreground, style.background);
  const t = messages.qr;

  // Validates the whole form, then sends only the edited fields (raw input; the server re-validates).
  function save() {
    if (submittingRef.current) return;
    submittingRef.current = true;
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
      submittingRef.current = false;

      if (!result.ok) {
        for (const [key, message] of Object.entries(result.fieldErrors ?? {})) {
          if (key === "name" || key === "destinationUrl") form.setError(key, { message });
        }
        if (result.fieldErrors?.style) form.setError("style", { message: t.styleInvalid });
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
  }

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

  /** Top and bottom Save: same form, same validation, same pending state. */
  const saveBar = (position: "top" | "bottom") => (
    <div
      className={cn(
        "flex items-center justify-end gap-3",
        position === "bottom" && "mt-6 border-t pt-4 lg:mt-8",
      )}
    >
      {isDirty && position === "top" && (
        <p role="status" className="mr-auto text-sm text-muted-foreground">
          {t.unsavedChanges}
        </p>
      )}
      <Button type="submit" size="lg" className="h-10 px-4" disabled={pending || !isDirty}>
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {pending ? t.saving : t.save}
      </Button>
    </div>
  );

  return (
    <FormProvider {...form}>
      <form
        onSubmit={(event) => void form.handleSubmit(save)(event)}
        noValidate
        aria-busy={pending}
      >
        {saveBar("top")}
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-8">
          {/* Sticky below the dashboard header on desktop; normal flow on mobile. */}
          <aside
            aria-label={t.preview}
            className="grid content-start gap-4 lg:sticky lg:top-24 lg:order-2"
          >
            <Card className={qrEditorCardClass}>
              <CardContent className="grid gap-4">
                <div className="mx-auto w-full max-w-64">
                  <QrPreview
                    data={props.redirectUrl}
                    style={style}
                    label={`${t.preview}: ${props.redirectUrl}`}
                  />
                </div>
                <QrDesignDrawer
                  value={style}
                  previewData={props.redirectUrl}
                  onApply={(next) =>
                    form.setValue("style", next, { shouldDirty: true, shouldValidate: true })
                  }
                />
                {styleDirty && (
                  <p role="status" className="text-xs text-muted-foreground">
                    {t.unsavedStyle}
                  </p>
                )}
                {styleError && <FieldError>{styleError}</FieldError>}
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => download("png")}
                    disabled={!readable || downloading}
                  >
                    <Download aria-hidden /> {t.downloadPng}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => download("svg")}
                    disabled={!readable || downloading}
                  >
                    <Download aria-hidden /> {t.downloadSvg}
                  </Button>
                </div>
              </CardContent>
            </Card>
            {props.previewExtras}
          </aside>

          <div className="grid min-w-0 content-start gap-6 lg:gap-8">
            <Card className={qrEditorCardClass}>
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
                  <Separator />
                  <UtmFields qrBaseUrl={props.qrBaseUrl} campaignLocked={props.inCampaign} />
                </FieldGroup>
              </CardContent>
            </Card>
            {props.dataExtras}
          </div>
        </div>
        {saveBar("bottom")}
      </form>
    </FormProvider>
  );
}
