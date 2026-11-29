"use client";

import { ImagePlus, Loader2, X } from "lucide-react";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { FilePickerButton } from "@/components/file-picker-button";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@yourcodingbro/components";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { messages } from "@/config/messages";
import { EVENT_COVER_INPUT_TYPES, eventCoverUrl } from "@/features/qr-codes/events/cover";
import type { EventFormInput } from "@/features/qr-codes/events/schema";
import { supportedTimeZones } from "@/features/qr-codes/events/time-zone";
import { uploadEventCover } from "@/features/qr-codes/events/upload-cover";

type EventShape = { event: EventFormInput };

const NO_ZONES: string[] = [];
let clientZones: string[] | undefined;
const getClientZones = () => (clientZones ??= supportedTimeZones());
const getServerZones = () => NO_ZONES;
const subscribeNever = () => () => {};
type TextKey = "title" | "description" | "start" | "end" | "venue" | "onlineUrl";

/** The event page's content: what, when (in which time zone), where, and a cover image. */
export function EventFields() {
  const { register, formState, control, setValue } = useFormContext<EventShape>();
  const errors = formState.errors.event;
  const cover = useWatch({ control, name: "event.coverImagePath" });
  // The runtime's zone list differs between Node and browsers: the server (and hydration)
  // renders only the selected zone, the client then the full list. The selected zone
  // always has its option, so the select can show it from the first render.
  const allZones = useSyncExternalStore(subscribeNever, getClientZones, getServerZones);
  const selectedZone = useWatch({ control, name: "event.timeZone" });
  const timeZones = allZones.includes(selectedZone) ? allZones : [selectedZone, ...allZones];
  const t = messages.event;

  const describe = (key: TextKey | "timeZone", hint?: string) => {
    const error = errors?.[key]?.message;
    return {
      error,
      props: {
        id: `event-${key}`,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? `event-${key}-error` : hint ? `event-${key}-hint` : undefined,
      },
    };
  };

  const text = (key: TextKey, label: string, options: React.ComponentProps<"input"> = {}) => {
    const { error, props } = describe(key);
    return (
      <Field data-invalid={Boolean(error)}>
        <FieldLabel htmlFor={props.id}>{label}</FieldLabel>
        <Input autoComplete="off" {...options} {...props} {...register(`event.${key}`)} />
        {error && <FieldError id={`${props.id}-error`}>{error}</FieldError>}
      </Field>
    );
  };

  const description = describe("description");
  const timeZone = describe("timeZone", "hint");

  return (
    <fieldset className="grid gap-6">
      <legend className="mb-1 text-sm font-medium">{t.section}</legend>
      {text("title", t.title, { placeholder: t.titlePlaceholder })}
      <Field data-invalid={Boolean(description.error)}>
        <FieldLabel htmlFor={description.props.id}>{t.description}</FieldLabel>
        <Textarea
          rows={4}
          placeholder={t.descriptionPlaceholder}
          {...description.props}
          {...register("event.description")}
        />
        {description.error && (
          <FieldError id={`${description.props.id}-error`}>{description.error}</FieldError>
        )}
      </Field>
      <div className="grid gap-6 sm:grid-cols-2">
        {text("start", t.start, { type: "datetime-local" })}
        {text("end", t.end, { type: "datetime-local" })}
      </div>
      <Field data-invalid={Boolean(timeZone.error)}>
        <FieldLabel htmlFor={timeZone.props.id}>{t.timeZone}</FieldLabel>
        <NativeSelect {...timeZone.props} {...register("event.timeZone")}>
          {timeZones.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replace(/_/g, " ")}
            </option>
          ))}
        </NativeSelect>
        {timeZone.error ? (
          <FieldError id={`${timeZone.props.id}-error`}>{timeZone.error}</FieldError>
        ) : (
          <FieldDescription id={`${timeZone.props.id}-hint`}>{t.timeZoneHint}</FieldDescription>
        )}
      </Field>
      {text("venue", t.venue, { placeholder: t.venuePlaceholder })}
      {text("onlineUrl", t.onlineUrl, {
        type: "url",
        inputMode: "url",
        placeholder: t.onlineUrlPlaceholder,
      })}
      <CoverImageField
        value={cover ?? null}
        onChange={(path) =>
          setValue("event.coverImagePath", path, { shouldDirty: true, shouldValidate: true })
        }
        error={errors?.coverImagePath?.message}
      />
    </fieldset>
  );
}

function CoverImageField({
  value,
  onChange,
  error,
}: {
  value: string | null;
  onChange: (path: string | null) => void;
  error?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const t = messages.event;

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      onChange(await uploadEventCover(file));
    } catch {
      toast.error(t.coverFailed);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="grid gap-3">
      <p className="text-sm font-medium" id="event-cover-label">
        {t.cover}
      </p>
      {value && (
        <div className="relative aspect-[16/7] overflow-hidden rounded-lg border bg-muted">
          <Image src={eventCoverUrl(value)} alt="" fill unoptimized className="object-cover" />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <FilePickerButton
          id="event-coverImagePath"
          accept={EVENT_COVER_INPUT_TYPES.join(",")}
          onChange={upload}
          describedBy="event-cover-hint"
          disabled={uploading}
        >
          {uploading ? <Loader2 className="animate-spin" aria-hidden /> : <ImagePlus aria-hidden />}
          {uploading ? t.coverUploading : value ? t.coverReplace : t.coverUpload}
        </FilePickerButton>
        {value && !uploading && (
          <Button type="button" variant="ghost" size="lg" onClick={() => onChange(null)}>
            <X aria-hidden /> {t.coverRemove}
          </Button>
        )}
      </div>
      {error ? (
        <FieldError>{error}</FieldError>
      ) : (
        <p id="event-cover-hint" className="text-xs text-muted-foreground">
          {t.coverHint}
        </p>
      )}
    </div>
  );
}
