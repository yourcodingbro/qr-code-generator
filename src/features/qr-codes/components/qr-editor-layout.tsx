import { messages } from "@/config/messages";
import { cn } from "@/lib/utils";

/**
 * Shared layout of the QR create and detail pages (inside their one <form>): the action
 * bar at the top and the bottom, the details on the left and the preview column on the
 * right. The preview column is sticky below the dashboard header on desktop (scrolling on
 * its own when taller than the screen) and stays in the normal flow on mobile.
 */
export function QrEditorLayout({
  actions,
  preview,
  children,
}: {
  /** The same submit controls, rendered at the top and the bottom. */
  actions: (position: "top" | "bottom") => React.ReactNode;
  preview: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-3">{actions("top")}</div>
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8">
        <aside
          aria-label={messages.qr.preview}
          className={cn(
            "grid content-start gap-4 lg:order-2",
            "lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:overscroll-contain",
          )}
        >
          {preview}
        </aside>
        <div className="grid min-w-0 content-start gap-6 lg:gap-8">{children}</div>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t pt-4 lg:mt-8">
        {actions("bottom")}
      </div>
    </>
  );
}
