import { CalendarDays, ChevronRight, Link2, MessageSquareText } from "lucide-react";
import Link from "next/link";

import { messages } from "@/config/messages";
import { QR_TYPES, type QrType } from "@/features/qr-codes/types";

const ICONS: Record<QrType, React.ReactNode> = {
  url: <Link2 className="size-6" aria-hidden />,
  event: <CalendarDays className="size-6" aria-hidden />,
  feedback: <MessageSquareText className="size-6" aria-hidden />,
};

/**
 * First step of the create flow: which kind of code. The type is fixed afterwards; the
 * content behind the printed short link stays editable.
 */
export function QrTypePicker({ hrefFor }: { hrefFor: (type: QrType) => string }) {
  const t = messages.qrTypes;
  return (
    <section aria-labelledby="qr-type-title" className="grid gap-4">
      <div>
        <h2 id="qr-type-title" className="font-medium">
          {t.title}
        </h2>
        <p className="text-sm text-fg-3">{t.description}</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {QR_TYPES.map((type) => (
          <li key={type}>
            <Link
              href={hrefFor(type)}
              className="group grid h-full gap-3 rounded-xl border border-line bg-surface p-5 transition-colors hover:border-brand/50 hover:bg-elevated/60 focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none"
            >
              <span className="grid size-11 place-items-center rounded-xl bg-brand/15 text-highlight">
                {ICONS[type]}
              </span>
              <span className="flex items-center justify-between gap-2 font-medium">
                {t[type].label}
                <ChevronRight
                  className="size-4 text-fg-3 transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </span>
              <span className="text-sm text-fg-3">{t[type].description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
