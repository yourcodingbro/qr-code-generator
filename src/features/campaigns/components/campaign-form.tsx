"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Label } from "@yourcodingbro/components";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { FieldDescription, FieldError } from "@/components/ui/field";
import { messages } from "@/config/messages";
import { createCampaign, updateCampaign } from "@/features/campaigns/actions";
import {
  createCampaignSchema,
  type CampaignFormInput,
  type CampaignFormValues,
} from "@/features/campaigns/schemas";

type Props = { qrBaseUrl: string } & (
  { mode: "create" } | { mode: "edit"; campaignId: string; defaultValues: CampaignFormInput }
);

/** Create or edit a campaign: required name, optional default destination URL. */
export function CampaignForm(props: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const submittingRef = useRef(false);
  const schema = useMemo(() => createCampaignSchema(props.qrBaseUrl), [props.qrBaseUrl]);
  const form = useForm<CampaignFormInput, unknown, CampaignFormValues>({
    resolver: zodResolver(schema),
    defaultValues:
      props.mode === "edit" ? props.defaultValues : { name: "", defaultDestinationUrl: "" },
    mode: "onBlur",
  });
  const { errors, isDirty } = form.formState;
  const t = messages.campaigns;

  function submit(values: CampaignFormValues) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    startTransition(async () => {
      const result =
        props.mode === "create"
          ? await createCampaign(values)
          : await updateCampaign(props.campaignId, values);
      submittingRef.current = false;
      if (!result.ok) {
        for (const [key, message] of Object.entries(result.fieldErrors ?? {})) {
          if (key === "name" || key === "defaultDestinationUrl") form.setError(key, { message });
        }
        if (!result.fieldErrors) toast.error(result.error);
        return;
      }
      if (props.mode === "create" && result.data) {
        toast.success(t.created);
        router.push(`/dashboard/campaigns/${result.data.id}`);
        return;
      }
      toast.success(t.saved);
      form.reset({ name: values.name, defaultDestinationUrl: values.defaultDestinationUrl ?? "" });
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={(event) => void form.handleSubmit(submit)(event)}
      noValidate
      className="grid gap-6"
    >
      <div className="grid gap-1.5">
        <Label htmlFor="campaign-name">{t.name}</Label>
        <Input
          id="campaign-name"
          placeholder={t.namePlaceholder}
          autoComplete="off"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "campaign-name-error" : undefined}
          {...form.register("name")}
        />
        {errors.name && <FieldError id="campaign-name-error">{errors.name.message}</FieldError>}
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="campaign-destination">{t.defaultDestination}</Label>
        <Input
          id="campaign-destination"
          type="url"
          inputMode="url"
          placeholder={messages.qr.destinationPlaceholder}
          autoComplete="off"
          aria-invalid={Boolean(errors.defaultDestinationUrl)}
          aria-describedby={
            errors.defaultDestinationUrl
              ? "campaign-destination-error"
              : "campaign-destination-hint"
          }
          {...form.register("defaultDestinationUrl")}
        />
        {errors.defaultDestinationUrl ? (
          <FieldError id="campaign-destination-error">
            {errors.defaultDestinationUrl.message}
          </FieldError>
        ) : (
          <FieldDescription id="campaign-destination-hint">
            {t.defaultDestinationHint}
          </FieldDescription>
        )}
      </div>
      <div>
        <Button
          type="submit"
          size="lg"
          loading={pending}
          disabled={props.mode === "edit" && !isDirty}
        >
          {props.mode === "create" ? t.create : t.save}
        </Button>
      </div>
    </form>
  );
}
