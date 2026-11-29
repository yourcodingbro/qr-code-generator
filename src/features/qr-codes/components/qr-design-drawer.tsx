"use client";

import { Paintbrush } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { messages } from "@/config/messages";
import { isReadableColorPair, type QrStyle } from "@/lib/qr/qr-style";

import { QrPreview } from "./qr-preview";
import { QrStyleControls } from "./qr-style-controls";

/** id prefix of the drawer's style controls (e.g. "qr-style-fg" for the foreground colour). */
export const QR_STYLE_ID = "qr-style";

/**
 * "Edit" button + drawer for the QR design. Each opening starts a draft from the current
 * design; the drawer's live preview follows the draft. "Apply" hands the draft to the
 * page (form state + page preview); Cancel / Esc / close discard only this session.
 */
export function QrDesignDrawer({
  value,
  previewData,
  onApply,
}: {
  /** The design currently in the form (saved or applied earlier, not yet saved). */
  value: QrStyle;
  /** What the QR encodes (the permanent /r/ URL). */
  previewData: string;
  onApply: (style: QrStyle) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const readable = isReadableColorPair(draft.foreground, draft.background);
  const t = messages.qr;

  function changeOpen(next: boolean) {
    if (next) setDraft(value); // a fresh session from the current design
    setOpen(next);
  }

  return (
    <Drawer open={open} onOpenChange={changeOpen}>
      <Button
        type="button"
        size="lg"
        variant="outline"
        className="h-10 w-full"
        onClick={() => changeOpen(true)}
      >
        <Paintbrush aria-hidden /> {t.editDesign}
      </Button>
      <DrawerContent closeLabel={t.closeDrawer}>
        <DrawerHeader>
          <DrawerTitle>{t.style}</DrawerTitle>
          <DrawerDescription>{t.designDrawerHint}</DrawerDescription>
        </DrawerHeader>
        <DrawerBody>
          <QrStyleControls
            idPrefix={QR_STYLE_ID}
            value={draft}
            onChange={setDraft}
            preview={
              <QrPreview
                data={previewData}
                style={draft}
                label={`${t.preview}: ${previewData}`}
                className="max-w-none"
              />
            }
          />
        </DrawerBody>
        <DrawerFooter>
          <DrawerClose asChild>
            <Button type="button" variant="ghost" size="lg" className="h-10">
              {t.cancel}
            </Button>
          </DrawerClose>
          <Button
            type="button"
            size="lg"
            className="h-10"
            disabled={!readable}
            onClick={() => {
              onApply(draft);
              setOpen(false);
            }}
          >
            {t.applyDesign}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
