"use client";

import { Unlink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import { messages } from "@/config/messages";
import { removeQrFromCampaign } from "@/features/campaigns/actions";

/** Detaches a code from the campaign; the code, its short URL and its scans remain. */
export function RemoveFromCampaignButton({
  campaignId,
  qrCodeId,
  qrName,
}: {
  campaignId: string;
  qrCodeId: string;
  qrName: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const t = messages.campaigns;

  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`${t.remove}: ${qrName}`}
      title={t.remove}
      onClick={() =>
        startTransition(async () => {
          const result = await removeQrFromCampaign(campaignId, qrCodeId);
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          toast.success(t.removed);
          router.refresh();
        })
      }
      className="grid size-8 place-items-center rounded-md text-fg-3 hover:bg-elevated hover:text-foreground disabled:opacity-50"
    >
      <Unlink className="size-4" aria-hidden />
    </button>
  );
}
