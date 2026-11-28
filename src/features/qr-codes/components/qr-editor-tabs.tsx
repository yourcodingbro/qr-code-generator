"use client";

import { flushSync } from "react-dom";
import type { FieldErrors } from "react-hook-form";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { messages } from "@/config/messages";
import { UTM_KEYS } from "@/lib/qr/utm";

export type QrEditorTab = "data" | "preview";

/** id prefix of the style controls in the Preview tab (QrStyleControls idPrefix). */
export const QR_STYLE_ID = "qr-style";

/**
 * Data / Preview tabs of the QR editor (create, duplicate and edit). Both panels stay
 * mounted, only hidden, so they share one form and switching never loses edits. The
 * actions (save) sit outside the tabs and are reachable from either one. Radix Tabs:
 * arrow keys move between tabs, Tab moves into the panel.
 */
export function QrEditorTabs({
  tab,
  onTabChange,
  data,
  preview,
  actions,
}: {
  tab: QrEditorTab;
  onTabChange: (tab: QrEditorTab) => void;
  data: React.ReactNode;
  preview: React.ReactNode;
  actions: React.ReactNode;
}) {
  const t = messages.qr;
  return (
    <div className="grid gap-6">
      <Tabs value={tab} onValueChange={(v) => onTabChange(v as QrEditorTab)} className="gap-6">
        <TabsList aria-label={t.editorTabs} className="h-10! w-full sm:w-80">
          <TabsTrigger value="data">{t.tabData}</TabsTrigger>
          <TabsTrigger value="preview">{t.tabPreview}</TabsTrigger>
        </TabsList>
        <TabsContent value="data" forceMount className="data-[state=inactive]:hidden">
          {data}
        </TabsContent>
        <TabsContent value="preview" forceMount className="data-[state=inactive]:hidden">
          {preview}
        </TabsContent>
      </Tabs>
      {actions}
    </div>
  );
}

type EditorFields = "name" | "destinationUrl" | "campaignId" | "utm" | "style";

/** The input to focus for an invalid field, in the order the fields appear. */
function invalidTarget(errors: FieldErrors): { tab: QrEditorTab; id: string } | null {
  const order: EditorFields[] = ["name", "destinationUrl", "campaignId", "utm", "style"];
  const key = order.find((k) => errors[k]);
  if (!key) return null;
  if (key === "style") return { tab: "preview", id: `${QR_STYLE_ID}-fg` };
  if (key === "utm") {
    const utmErrors = errors.utm as Record<string, unknown> | undefined;
    const field = UTM_KEYS.find((k) => utmErrors?.[k]) ?? UTM_KEYS[0];
    return { tab: "data", id: `utm-${field}` };
  }
  const ids = { name: "qr-name", destinationUrl: "qr-destination", campaignId: "qr-campaign" };
  return { tab: "data", id: ids[key] };
}

/** Opens the tab holding the first invalid field and focuses that field. */
export function revealInvalidField(errors: FieldErrors, setTab: (tab: QrEditorTab) => void) {
  const target = invalidTarget(errors);
  if (!target) return;
  // Show the panel synchronously, so the (previously hidden) field can take focus.
  flushSync(() => setTab(target.tab));
  document.getElementById(target.id)?.focus();
}
