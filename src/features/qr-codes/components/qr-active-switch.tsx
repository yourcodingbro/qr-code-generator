"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { messages } from "@/config/messages";
import { setQrCodeActive } from "@/features/qr-codes/actions/qr-code-actions";

export function QrActiveSwitch({ qrCodeId, isActive }: { qrCodeId: string; isActive: boolean }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(isActive);

  function onChange(next: boolean) {
    startTransition(async () => {
      setOptimistic(next);
      const result = await setQrCodeActive(qrCodeId, next);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(messages.qr.statusChanged);
      router.refresh();
    });
  }

  return (
    <div className="flex items-center gap-3">
      <Switch
        id={`active-${qrCodeId}`}
        checked={optimistic}
        onCheckedChange={onChange}
        aria-describedby={`active-${qrCodeId}-hint`}
      />
      <label htmlFor={`active-${qrCodeId}`} className="text-sm font-medium">
        {optimistic ? messages.qr.active : messages.qr.inactive}
      </label>
    </div>
  );
}
