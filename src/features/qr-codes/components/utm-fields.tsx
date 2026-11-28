"use client";

import { Input, Label } from "@yourcodingbro/components";
import { useFormContext, useWatch } from "react-hook-form";

import { FieldError } from "@/components/ui/field";
import { messages } from "@/config/messages";
import { validateDestinationUrl } from "@/lib/qr/destination-url";
import { buildDestinationUrl, UTM_KEYS, type UtmKey } from "@/lib/qr/utm";

type UtmFormShape = {
  destinationUrl: string;
  utm?: Partial<Record<UtmKey, string>>;
};

/**
 * UTM inputs plus the resulting destination, computed with the same
 * buildDestinationUrl() the /r/[slug] redirect uses.
 */
export function UtmFields({
  qrBaseUrl,
  campaignLocked = false,
}: {
  qrBaseUrl: string;
  /** The code is (or will be) in a campaign: utm_campaign comes from the campaign name. */
  campaignLocked?: boolean;
}) {
  const { register, control, formState } = useFormContext<UtmFormShape>();
  const destination = useWatch({ control, name: "destinationUrl" }) ?? "";
  const utm = useWatch({ control, name: "utm" });
  const base = validateDestinationUrl(destination, qrBaseUrl);
  const finalUrl = base.ok ? buildDestinationUrl(base.url, utm) : null;
  const t = messages.utm;
  const errors = formState.errors.utm;

  return (
    <fieldset className="grid gap-5">
      <legend className="mb-1 text-sm font-medium">{t.title}</legend>
      <p className="text-sm text-fg-3">{t.description}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {UTM_KEYS.map((key) => {
          const error = errors?.[key]?.message;
          const locked = campaignLocked && key === "utm_campaign";
          return (
            <div key={key} className="grid gap-1.5">
              <Label htmlFor={`utm-${key}`}>{t.fields[key].label}</Label>
              <Input
                id={`utm-${key}`}
                placeholder={t.fields[key].placeholder}
                autoComplete="off"
                readOnly={locked}
                className={locked ? "text-fg-3" : undefined}
                aria-invalid={Boolean(error)}
                aria-describedby={
                  error ? `utm-${key}-error` : locked ? `utm-${key}-hint` : undefined
                }
                {...register(`utm.${key}`)}
              />
              {error && <FieldError id={`utm-${key}-error`}>{error}</FieldError>}
              {!error && locked && (
                <p id={`utm-${key}-hint`} className="text-xs text-fg-3">
                  {t.campaignLockedHint}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {finalUrl && (
        <div className="grid gap-1.5" aria-live="polite">
          <p className="text-sm font-medium">{t.resultLabel}</p>
          <code
            className="block rounded-lg border border-line bg-background/60 px-3 py-2 font-mono text-xs break-all"
            data-testid="final-destination"
          >
            {finalUrl}
          </code>
          <p className="text-xs text-fg-3">{t.resultHint}</p>
        </div>
      )}
    </fieldset>
  );
}
