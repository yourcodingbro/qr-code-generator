import { Input, Label } from "@yourcodingbro/components";
import { CircleCheck } from "lucide-react";

import { ProductFrame } from "@/components/product-frame";
import { messages } from "@/config/messages";

/** A crop of the QR editor's destination field after the campaign changed. */
export function DestinationEditorCrop({ className }: { className?: string }) {
  const t = messages.landing;
  return (
    <ProductFrame label={t.editorLabel} note={t.sampleData} className={className}>
      <div className="grid gap-2">
        <Label htmlFor="landing-destination">{messages.qr.destinationUrl}</Label>
        <p className="truncate text-sm text-fg-3 line-through">{t.sampleDestination}</p>
        <Input id="landing-destination" readOnly value={t.sampleNewDestination} />
        <p className="mt-1 flex items-center gap-2 text-sm text-success">
          <CircleCheck className="size-4 shrink-0" aria-hidden />
          {t.editorSaved}
        </p>
      </div>
    </ProductFrame>
  );
}
