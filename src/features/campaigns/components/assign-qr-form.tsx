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
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { messages } from "@/config/messages";
import { assignQrToCampaign } from "@/features/campaigns/actions";
import type { AssignableQrCode } from "@/features/campaigns/types";

/** Adds one of the user's standalone codes to the campaign. */
export function AssignQrForm({
  campaignId,
  qrCodes,
}: {
  campaignId: string;
  qrCodes: AssignableQrCode[];
}) {
  const router = useRouter();
  const [selected, setSelected] = useState("");
  const [pending, startTransition] = useTransition();
  const t = messages.campaigns;

  if (qrCodes.length === 0) return <p className="text-sm text-fg-3">{t.noAssignable}</p>;

  function assign() {
    if (!selected || pending) return;
    startTransition(async () => {
      const result = await assignQrToCampaign(campaignId, selected);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(t.assigned);
      setSelected("");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="grid min-w-0 flex-1 gap-1.5">
        <Label htmlFor="assign-qr">{t.assignLabel}</Label>
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger id="assign-qr" className="w-full">
            <SelectValue placeholder={t.assignPlaceholder} />
          </SelectTrigger>
          <SelectContent>
            {qrCodes.map((qr) => (
              <SelectItem key={qr.id} value={qr.id}>
                {qr.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button
        type="button"
        size="lg"
        variant="outline"
        onClick={assign}
        disabled={!selected}
        loading={pending}
      >
        <Plus aria-hidden /> {t.assignAction}
      </Button>
    </div>
  );
}
