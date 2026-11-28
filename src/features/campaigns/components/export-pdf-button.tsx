"use client";

import { Button } from "@yourcodingbro/components";
import { FileDown } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { messages } from "@/config/messages";

/** File name from Content-Disposition (RFC 5987 form first). */
function fileNameFrom(header: string | null): string | null {
  const encoded = header?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (encoded) return decodeURIComponent(encoded);
  return header?.match(/filename="([^"]+)"/i)?.[1] ?? null;
}

/** Downloads the campaign report PDF; the server checks ownership. */
export function ExportPdfButton({ campaignId }: { campaignId: string }) {
  const [pending, setPending] = useState(false);
  const t = messages.campaigns.report;

  async function exportPdf() {
    if (pending) return;
    setPending(true);
    try {
      const response = await fetch(`/dashboard/campaigns/${campaignId}/export`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileNameFrom(response.headers.get("Content-Disposition")) ?? "riport.pdf";
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(t.exportFailed);
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      size="lg"
      variant="outline"
      onClick={exportPdf}
      loading={pending}
      disabled={pending}
    >
      {!pending && <FileDown aria-hidden />}
      {pending ? t.exporting : t.exportPdf}
    </Button>
  );
}
