"use client";

import { Download, Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { messages } from "@/config/messages";
import { updateQrCodeStyle } from "@/features/qr-codes/actions/qr-code-actions";
import { buildQrOptions, isReadableColorPair, type QrStyle } from "@/lib/qr/qr-style";

import { QrPreview } from "./style/qr-preview";
import { QrStyleControls } from "./style/qr-style-controls";

type Props = {
  qrCodeId: string;
  /** The permanent redirect URL. Never the destination URL. */
  data: string;
  fileName: string;
  /** The style saved with the QR code (or the default for older codes). */
  initialStyle: QrStyle;
};

export function QrDesigner({ qrCodeId, data, fileName, initialStyle }: Props) {
  const router = useRouter();
  const [style, setStyle] = useState<QrStyle>(initialStyle);
  const [saved, setSaved] = useState<QrStyle>(initialStyle);
  const [downloading, setDownloading] = useState(false);
  const [saving, startSaving] = useTransition();
  const readable = isReadableColorPair(style.foreground, style.background);
  const dirty = JSON.stringify(style) !== JSON.stringify(saved);
  const t = messages.qr;

  async function download(extension: "png" | "svg") {
    if (!readable) return;
    setDownloading(true);
    try {
      const { default: QRCode } = await import("qr-code-styling");
      // Same options as the preview at the saved resolution (PNG pixels / SVG size).
      const options = buildQrOptions(data, style);
      const qr = new QRCode({ ...options, type: extension === "png" ? "canvas" : "svg" });
      await qr.download({ name: fileName, extension });
    } catch {
      toast.error(messages.auth.genericError);
    } finally {
      setDownloading(false);
    }
  }

  function save() {
    startSaving(async () => {
      const result = await updateQrCodeStyle(qrCodeId, style);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setSaved(style);
      toast.success(t.styleSaved);
      router.refresh();
    });
  }

  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,280px)_1fr] lg:gap-10">
      <div className="flex flex-col gap-4 md:sticky md:top-24 md:self-start">
        <QrPreview data={data} style={style} label={`${t.preview}: ${data}`} />
        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            size="lg"
            onClick={() => download("png")}
            disabled={!readable || downloading}
          >
            <Download aria-hidden /> {t.downloadPng}
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={() => download("svg")}
            disabled={!readable || downloading}
          >
            <Download aria-hidden /> {t.downloadSvg}
          </Button>
        </div>
        <Button
          type="button"
          size="lg"
          variant="secondary"
          onClick={save}
          disabled={!dirty || !readable || saving}
        >
          {saving ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {t.saveStyle}
        </Button>
        {dirty && (
          <p role="status" className="text-xs text-muted-foreground">
            {t.unsavedStyle}
          </p>
        )}
      </div>
      <QrStyleControls value={style} onChange={setStyle} />
    </div>
  );
}
