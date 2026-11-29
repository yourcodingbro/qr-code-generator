"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useTransition } from "react";
import { FormProvider, useForm, useWatch, type Resolver } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@yourcodingbro/components";
import { messages } from "@/config/messages";
import { updateQrCode } from "@/features/qr-codes/actions/qr-code-actions";
import {
  createQrCodeFormSchema,
  type QrCodeUpdateInput,
} from "@/features/qr-codes/schemas/qr-code-schema";
import { DestinationFields } from "@/features/qr-codes/dynamic-url/components/destination-fields";
import { UTM_KEYS } from "@/features/qr-codes/dynamic-url/lib/utm";
import { EMPTY_UTM, type UtmFormValues } from "@/features/qr-codes/dynamic-url/prefill";
import { EventFields } from "@/features/qr-codes/events/components/event-fields";
import { defaultEventForm, type EventFormInput } from "@/features/qr-codes/events/schema";
import { FeedbackFields } from "@/features/qr-codes/feedback/components/feedback-fields";
import { defaultFeedbackForm, type FeedbackFormInput } from "@/features/qr-codes/feedback/schema";
import type { QrType } from "@/features/qr-codes/types";
import type { QrStyle } from "@/lib/qr/qr-style";

import { QrCodeCard } from "./qr-code-card";
import { QrEditorLayout } from "./qr-editor-layout";
import { qrEditorCardClass } from "./qr-editor-spacing";
import { QrPagePreview } from "./qr-page-preview";

/** Every type's fields; the schema of the code's type validates only its own part. */
type EditFormValues = {
  name: string;
  style: QrStyle;
  destinationUrl: string;
  utm: UtmFormValues;
  event: EventFormInput;
  feedback: FeedbackFormInput;
};

/** The saved values: name, appearance and the code type's settings. */
export type QrEditDefaults = Pick<EditFormValues, "name" | "style"> &
  Partial<Omit<EditFormValues, "name" | "style">>;

type Props = {
  qrBaseUrl: string;
  qrCodeId: string;
  /** Dynamic URL (default), Event page or Feedback form; fixed at creation. */
  type?: QrType;
  /** Saved name, the type's settings and appearance. */
  defaultValues: QrEditDefaults;
  /** The code's permanent slug (the public page path of Event / Feedback codes). */
  slug: string;
  /** What the QR code encodes: the /r/ link of a URL code, the public page of others. */
  qrUrl: string;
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
 * Edits an existing QR code in the shared editor layout (same as creation): left the name
 * and the type's settings; right (sticky on desktop) the public page preview of Event and
 * Feedback codes, the QR image with the design drawer's Edit button, then status and dates.
 * One form, saved by the Save button at the top or the bottom: both submit the same form,
 * share validation and the pending state, and send every changed field (details and
 * design) in one update.
 */
export function QrCodeForm(props: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Blocks a second submit (e.g. a quick click on the other Save button) before React
  // re-renders both buttons disabled.
  const submittingRef = useRef(false);
  const type = props.type ?? "url";
  const schema = useMemo(
    () => createQrCodeFormSchema(props.qrBaseUrl, type),
    [props.qrBaseUrl, type],
  );
  const form = useForm<EditFormValues>({
    // The type's schema validates its own part and ignores the other types' fields.
    resolver: zodResolver(schema) as unknown as Resolver<EditFormValues>,
    defaultValues: {
      destinationUrl: "",
      utm: EMPTY_UTM,
      event: defaultEventForm(),
      feedback: defaultFeedbackForm(),
      ...props.defaultValues,
    },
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
  const t = messages.qr;

  // Validates the whole form, then sends only the edited fields (raw input; the server re-validates).
  function save() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    const input = form.getValues();
    const dirty = form.formState.dirtyFields;
    const dirtyUtm = type === "url" ? UTM_KEYS.filter((k) => dirty.utm?.[k]) : [];
    const sectionDirty = (section: object | undefined) =>
      Object.values(section ?? {}).some(Boolean);
    const patch: QrCodeUpdateInput = {
      ...(dirty.name && { name: input.name }),
      ...(type === "url" && dirty.destinationUrl && { destinationUrl: input.destinationUrl }),
      ...(dirtyUtm.length > 0 && {
        utm: Object.fromEntries(dirtyUtm.map((k) => [k, input.utm?.[k] ?? ""])),
      }),
      // An Event or Feedback page is saved as a whole when any of its fields changed.
      ...(type === "event" && sectionDirty(dirty.event) && { event: input.event }),
      ...(type === "feedback" && sectionDirty(dirty.feedback) && { feedback: input.feedback }),
      ...(form.getFieldState("style").isDirty && { style: input.style }),
    };

    startTransition(async () => {
      const result = await updateQrCode(props.qrCodeId, patch);
      submittingRef.current = false;

      if (!result.ok) {
        for (const [key, message] of Object.entries(result.fieldErrors ?? {})) {
          if (key === "name" || key === "destinationUrl") form.setError(key, { message });
          if (key === "event") form.setError("event.title", { message });
          if (key === "feedback") form.setError("feedback.title", { message });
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

  const styleError = errors.style
    ? errors.style.foreground?.message === "low_contrast"
      ? t.lowContrast
      : t.styleInvalid
    : null;

  /** Top and bottom Save: same form, same validation, same pending state. */
  const saveActions = (position: "top" | "bottom") => (
    <>
      {isDirty && position === "top" && (
        <p role="status" className="mr-auto text-sm text-muted-foreground">
          {t.unsavedChanges}
        </p>
      )}
      <Button type="submit" size="lg" className="h-10 px-4" disabled={pending || !isDirty}>
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {pending ? t.saving : t.save}
      </Button>
    </>
  );

  return (
    <FormProvider {...form}>
      <form
        onSubmit={(event) => void form.handleSubmit(save)(event)}
        noValidate
        aria-busy={pending}
      >
        <QrEditorLayout
          actions={saveActions}
          preview={
            <>
              {type !== "url" && (
                <QrPagePreview
                  type={type}
                  slug={props.slug}
                  pageUrl={props.qrUrl}
                  qrBaseUrl={props.qrBaseUrl}
                />
              )}
              <QrCodeCard
                data={props.qrUrl}
                style={style}
                onApplyStyle={(next) =>
                  form.setValue("style", next, { shouldDirty: true, shouldValidate: true })
                }
                styleDirty={styleDirty}
                styleError={styleError}
                download={{ fileName: props.fileName }}
              />
              {props.previewExtras}
            </>
          }
        >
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
                  {errors.name && <FieldError id="qr-name-error">{errors.name.message}</FieldError>}
                </Field>
                {type === "url" && (
                  <DestinationFields
                    qrBaseUrl={props.qrBaseUrl}
                    campaignLocked={props.inCampaign}
                  />
                )}
                {type === "event" && <EventFields />}
                {type === "feedback" && <FeedbackFields />}
              </FieldGroup>
            </CardContent>
          </Card>
          {props.dataExtras}
        </QrEditorLayout>
      </form>
    </FormProvider>
  );
}
