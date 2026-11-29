"use client";

import { useFormContext } from "react-hook-form";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@yourcodingbro/components";
import { Textarea } from "@/components/ui/textarea";
import { messages } from "@/config/messages";
import type { FeedbackFormInput } from "@/features/qr-codes/feedback/schema";

type FeedbackShape = { feedback: FeedbackFormInput };

/** The owner's settings of a Feedback code's public form. */
export function FeedbackFields() {
  const { register, formState } = useFormContext<FeedbackShape>();
  const errors = formState.errors.feedback;
  const t = messages.feedback;

  const field = (
    key: keyof FeedbackFormInput,
    label: string,
    placeholder: string,
    multiline = false,
  ) => {
    const id = `feedback-${key}`;
    const error = errors?.[key]?.message;
    const props = {
      id,
      placeholder,
      "aria-invalid": Boolean(error),
      "aria-describedby": error ? `${id}-error` : undefined,
      ...register(`feedback.${key}`),
    };
    return (
      <Field data-invalid={Boolean(error)}>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {multiline ? <Textarea rows={2} {...props} /> : <Input autoComplete="off" {...props} />}
        {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
      </Field>
    );
  };

  return (
    <fieldset className="grid gap-6">
      <legend className="mb-1 text-sm font-medium">{t.section}</legend>
      {field("title", t.title, t.titlePlaceholder)}
      {field("prompt", t.prompt, t.promptPlaceholder, true)}
      {field("confirmationMessage", t.confirmation, t.confirmationPlaceholder, true)}
    </fieldset>
  );
}
