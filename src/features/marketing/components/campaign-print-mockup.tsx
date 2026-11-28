import { QrPreview } from "@/features/qr-codes/components/qr-preview";
import { DEFAULT_QR_STYLE } from "@/lib/qr/qr-style";
import { cn } from "@/lib/utils";

export type CampaignPrintMockupProps = {
  variant: "flyer" | "sign";
  kicker: string;
  title: string;
  cta: string;
  /** The /r/ link the printed QR code encodes (rendered with the real QR renderer). */
  qrData: string;
  className?: string;
};

/**
 * An original mockup of a printed campaign asset carrying a real, scannable QR
 * code. Decorative: callers describe it with role="img" + aria-label.
 */
export function CampaignPrintMockup({
  variant,
  kicker,
  title,
  cta,
  qrData,
  className,
}: CampaignPrintMockupProps) {
  const flyer = variant === "flyer";
  return (
    <div
      className={cn(
        "flex flex-col justify-between overflow-hidden shadow-[0_30px_60px_-20px_rgb(0_0_0/0.6)]",
        flyer
          ? "aspect-[3/4] rounded-md bg-gradient-to-br from-amber-200 via-orange-400 to-rose-500 p-[8%] text-slate-950"
          : "aspect-[4/5] rounded-xl border-[10px] border-amber-900 bg-gradient-to-b from-emerald-900 to-emerald-950 p-[9%] text-amber-50",
        className,
      )}
    >
      <div>
        <p
          className={cn(
            "text-[0.7em] font-semibold tracking-[0.2em] uppercase",
            flyer ? "text-slate-900/70" : "text-amber-200/80",
          )}
        >
          {kicker}
        </p>
        <p
          className={cn(
            "mt-[0.3em] leading-[1.05] font-bold text-balance",
            flyer ? "text-[1.9em]" : "font-serif text-[1.6em] italic",
          )}
        >
          {title}
        </p>
      </div>
      <div className="flex items-end gap-[6%]">
        <div className="w-[44%] rounded-md bg-white p-[3%]">
          <QrPreview data={qrData} style={DEFAULT_QR_STYLE} label="" />
        </div>
        <p className="pb-[2%] text-[0.75em] leading-snug font-medium">{cta}</p>
      </div>
    </div>
  );
}
