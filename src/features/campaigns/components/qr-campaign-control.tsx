"use client";

import {
  Button,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@yourcodingbro/components";
import { Link2, Unlink } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { messages } from "@/config/messages";
import { assignQrToCampaign, removeQrFromCampaign } from "@/features/campaigns/actions";
import { campaignUtmValue } from "@/features/qr-codes/dynamic-url/lib/utm";

type CampaignOption = { id: string; name: string };

/**
 * Campaign membership on the QR detail page. A standalone code can be assigned to one of
 * the user's campaigns; an assigned code shows its campaign and can be removed from it
 * (it has to be removed before it can join another one). Uses the same server actions as
 * the campaign page; after a save, router.refresh() brings the saved values (campaign and
 * utm_campaign) into the page and the edit form. On failure nothing changes on screen.
 */
export function QrCampaignControl({
  qrCodeId,
  campaign,
  campaigns,
}: {
  qrCodeId: string;
  /** The saved campaign, or null for a standalone code. */
  campaign: CampaignOption | null;
  /** The user's campaigns to choose from. */
  campaigns: CampaignOption[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState("");
  const [pending, startTransition] = useTransition();
  const t = messages.campaigns;

  function run(action: () => ReturnType<typeof assignQrToCampaign>, success: string) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(success);
      setSelected("");
      router.refresh();
    });
  }

  if (campaign) {
    return (
      <div className="grid gap-4">
        <Link
          href={`/dashboard/campaigns/${campaign.id}`}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {campaign.name}
        </Link>
        <p className="text-sm text-muted-foreground">{t.removeFirstHint}</p>
        <Button
          type="button"
          size="lg"
          variant="outline"
          loading={pending}
          disabled={pending}
          onClick={() => run(() => removeQrFromCampaign(campaign.id, qrCodeId), t.removed)}
        >
          {!pending && <Unlink aria-hidden />}
          {pending ? t.removing : t.remove}
        </Button>
      </div>
    );
  }

  if (campaigns.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t.noCampaignsYet}{" "}
        <Link
          href="/dashboard/campaigns/new"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {t.newCampaign}
        </Link>
      </p>
    );
  }

  const chosen = campaigns.find((c) => c.id === selected);
  const utmCampaign = chosen ? campaignUtmValue(chosen.name) : null;

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">{messages.qr.noCampaign}</p>
      <div className="grid gap-1.5">
        <Label htmlFor="qr-assign-campaign">{t.assignToCampaign}</Label>
        <Select value={selected} onValueChange={setSelected} disabled={pending}>
          <SelectTrigger id="qr-assign-campaign" className="w-full">
            <SelectValue placeholder={t.chooseCampaign} />
          </SelectTrigger>
          <SelectContent>
            {campaigns.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {utmCampaign && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {t.assignUtmPreview(utmCampaign)}
        </p>
      )}
      <Button
        type="button"
        size="lg"
        loading={pending}
        disabled={!chosen || pending}
        onClick={() => chosen && run(() => assignQrToCampaign(chosen.id, qrCodeId), t.assigned)}
      >
        {!pending && <Link2 aria-hidden />}
        {pending ? t.assigning : t.assignConfirm}
      </Button>
    </div>
  );
}
