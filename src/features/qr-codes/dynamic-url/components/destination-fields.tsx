"use client";

import { Input } from "@yourcodingbro/components";
import { useFormContext } from "react-hook-form";

import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";
import { messages } from "@/config/messages";

import { UtmFields } from "./utm-fields";

type DestinationShape = { destinationUrl: string };

/** Dynamic URL settings: the external destination and its UTM parameters. */
export function DestinationFields({
  qrBaseUrl,
  campaignLocked,
}: {
  qrBaseUrl: string;
  /** In a campaign: utm_campaign comes from the campaign name and is read-only. */
  campaignLocked?: boolean;
}) {
  const { register, formState } = useFormContext<DestinationShape>();
  const error = formState.errors.destinationUrl?.message;
  const t = messages.qr;

  return (
    <>
      <Field data-invalid={Boolean(error)}>
        <FieldLabel htmlFor="qr-destination">{t.destinationUrl}</FieldLabel>
        <Input
          id="qr-destination"
          type="url"
          inputMode="url"
          placeholder={t.destinationPlaceholder}
          autoComplete="off"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "qr-destination-error" : "qr-destination-hint"}
          {...register("destinationUrl")}
        />
        {error ? (
          <FieldError id="qr-destination-error">{error}</FieldError>
        ) : (
          <FieldDescription id="qr-destination-hint">{t.destinationHint}</FieldDescription>
        )}
      </Field>
      <Separator />
      <UtmFields qrBaseUrl={qrBaseUrl} campaignLocked={campaignLocked} />
    </>
  );
}
