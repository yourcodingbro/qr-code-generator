"use client";

import { useWatch } from "react-hook-form";

import { messages } from "@/config/messages";
import type { FeedbackFormInput } from "@/features/qr-codes/feedback/schema";

import { FeedbackPage } from "./feedback-page";

/** The public feedback page in preview mode, from the editor's current (unsaved) values. */
export function FeedbackPagePreview({ slug }: { slug: string }) {
  const values = useWatch<{ feedback: FeedbackFormInput }, "feedback">({ name: "feedback" });
  const d = messages.feedback.defaults;
  return (
    <FeedbackPage
      slug={slug}
      preview
      content={{
        title: values?.title?.trim() || d.title,
        prompt: values?.prompt?.trim() ?? "",
        confirmationMessage: values?.confirmationMessage?.trim() || d.confirmation,
      }}
    />
  );
}
