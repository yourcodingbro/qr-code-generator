"use client";

import { Button } from "@yourcodingbro/components";
import { CheckCircle2 } from "lucide-react";
import { useRef, useState, useTransition } from "react";

import { StarRating } from "@/components/star-rating";
import { FieldError } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { messages } from "@/config/messages";
import { submitFeedback } from "@/features/qr-codes/feedback/actions";
import { FEEDBACK_COMMENT_MAX_LENGTH } from "@/features/qr-codes/feedback/schema";

/**
 * The public feedback form (no sign-in): a required 1–5 rating and an optional comment.
 * One submission key per form view makes repeated submits (double click, retry after a
 * slow network) count once; after success the form is replaced by the confirmation.
 */
export function FeedbackForm({
  slug,
  confirmationMessage,
  preview = false,
}: {
  slug: string;
  confirmationMessage: string;
  /** In the editor: validates and shows the confirmation, but never submits. */
  preview?: boolean;
}) {
  const t = messages.feedback;
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();
  const submissionKey = useRef<string | null>(null);
  const submitting = useRef(false);

  if (done) {
    return (
      <div role="status" className="grid justify-items-center gap-3 py-6 text-center">
        <CheckCircle2 className="size-10 text-success" aria-hidden />
        <p className="text-lg font-medium text-balance">{confirmationMessage}</p>
        {preview && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setDone(false);
              setRating(0);
              setComment("");
            }}
          >
            {messages.qr.previewRestart}
          </Button>
        )}
      </div>
    );
  }

  function submit(event?: React.FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (submitting.current) return;
    if (rating < 1) {
      setRatingError(t.ratingRequired);
      document.querySelector<HTMLInputElement>('input[name="feedback-rating"]')?.focus();
      return;
    }
    if (preview) {
      // The editor's preview shows the confirmation without sending anything.
      setDone(true);
      return;
    }
    submitting.current = true;
    submissionKey.current ??= crypto.randomUUID();
    setFormError(null);
    startTransition(async () => {
      const result = await submitFeedback({
        slug,
        rating,
        comment,
        submissionKey: submissionKey.current,
      });
      submitting.current = false;
      if (!result.ok) {
        setFormError(result.fieldErrors?.comment ?? result.error);
        return;
      }
      setDone(true);
    });
  }

  const tooLong = comment.trim().length > FEEDBACK_COMMENT_MAX_LENGTH;
  const fields = (
    <>
      <div className="grid gap-1">
        <StarRating
          name="feedback-rating"
          legend={t.rating}
          value={rating}
          onChange={(value) => {
            setRating(value);
            setRatingError(null);
          }}
          optionLabel={t.star}
          required
          disabled={pending}
          invalid={Boolean(ratingError)}
          describedBy={ratingError ? "feedback-rating-error" : undefined}
        />
        {ratingError && <FieldError id="feedback-rating-error">{ratingError}</FieldError>}
      </div>
      <div className="grid gap-2">
        <label htmlFor="feedback-comment" className="text-sm font-medium">
          {t.comment}
        </label>
        <Textarea
          id="feedback-comment"
          rows={4}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={t.commentPlaceholder}
          maxLength={FEEDBACK_COMMENT_MAX_LENGTH}
          disabled={pending}
          aria-invalid={tooLong}
          aria-describedby="feedback-comment-count"
        />
        <p id="feedback-comment-count" className="text-right text-xs text-fg-3">
          {t.commentCount(comment.length)}
        </p>
      </div>
      {formError && <FieldError role="alert">{formError}</FieldError>}
      <Button
        type={preview ? "button" : "submit"}
        onClick={preview ? () => submit() : undefined}
        size="lg"
        loading={pending}
        disabled={pending || tooLong}
      >
        {pending ? t.submitting : t.submit}
      </Button>
    </>
  );

  // In the editor the preview sits inside the editor's own <form>: forms cannot nest, so
  // the preview is a plain group and its button only runs the local validation.
  return preview ? (
    <div role="group" aria-label={messages.qr.pagePreview} className="grid gap-6">
      {fields}
    </div>
  ) : (
    <form onSubmit={submit} noValidate className="grid gap-6" aria-busy={pending}>
      {fields}
    </form>
  );
}
