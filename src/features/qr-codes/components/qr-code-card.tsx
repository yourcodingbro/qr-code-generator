"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldError } from "@/components/ui/field";
import { messages } from "@/config/messages";
import { buildQrOptions, isReadableColorPair, type QrStyle } from "@/lib/qr/qr-style";

import { QrDesignDrawer } from "./qr-design-drawer";
import { qrEditorCardClass } from "./qr-editor-spacing";
import { QrPreview } from "./qr-preview";

/**
 * The QR image of the editor's preview column, with the Edit button of the design drawer
 * (applying the drawer updates the form state and this image), notes and downloads.
 */
export function QrCodeCard({
  data,
  style,
  onApplyStyle,
  styleDirty,
  styleError,
  download,
  children,
}: {
  /** The absolute URL the code encodes. */
  data: string;
  style: QrStyle;
  onApplyStyle: (style: QrStyle) => void;
  /** Applied but not saved yet. */
  styleDirty: boolean;
  styleError: string | null;
  /** PNG/SVG downloads (saved codes); omitted while creating. */
  download?: { fileName: string };
  /** Extra lines under the image (e.g. the encoded URL while creating). */
  children?: React.ReactNode;
}) {
  const [downloading, setDownloading] = useState(false);
  const readable = isReadableColorPair(style.foreground, style.background);
  const t = messages.qr;

  async function save(extension: "png" | "svg") {
    if (!readable || !download) return;
    setDownloading(true);
    try {
      const { default: QRCode } = await import("qr-code-styling");
      // Same options as the preview at the chosen resolution (PNG pixels / SVG size).
      const qr = new QRCode({
        ...buildQrOptions(data, style),
        type: extension === "png" ? "canvas" : "svg",
      });
      await qr.download({ name: download.fileName, extension });
    } catch {
      toast.error(messages.auth.genericError);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <Card className={qrEditorCardClass}>
      <CardContent className="grid gap-4">
        <div className="mx-auto w-full max-w-64">
          <QrPreview data={data} style={style} label={`${t.preview}: ${data}`} />
        </div>
        <QrDesignDrawer value={style} previewData={data} onApply={onApplyStyle} />
        {children}
        {styleDirty && (
          <p role="status" className="text-xs text-muted-foreground">
            {t.unsavedStyle}
          </p>
        )}
        {styleError && <FieldError>{styleError}</FieldError>}
        {download && (
          <div className="grid grid-cols-2 gap-2">
            {(["png", "svg"] as const).map((extension) => (
              <Button
                key={extension}
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => save(extension)}
                disabled={!readable || downloading}
              >
                <Download aria-hidden /> {extension === "png" ? t.downloadPng : t.downloadSvg}
              </Button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
