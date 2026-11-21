"use client";

import { Check } from "lucide-react";
import { RadioGroup } from "radix-ui";
import { useEffect, useState } from "react";

import { messages } from "@/config/messages";
import { buildQrOptions, DEFAULT_QR_STYLE, type QrStyle } from "@/lib/qr/qr-style";
import { cn } from "@/lib/utils";

export type StyleKind = "dot" | "eyeFrame" | "eyeInner";
type StyleName = keyof typeof messages.styleNames;

// A version-1 code (21 modules) at 420px with no margin gives whole-pixel 20px
// modules, so the raster has no anti-aliasing seams and crops land on module edges.
const SWATCH_SIZE = 420;
const CROP: Record<StyleKind, [number, number, number, number]> = {
  dot: [160, 160, 160, 160], // data modules only
  eyeFrame: [-6, -6, 152, 152], // top-left finder pattern (7x7 modules)
  eyeInner: [-6, -6, 152, 152],
};
const swatchCache = new Map<string, Promise<string | null>>();

function swatchStyle(kind: StyleKind, type: string): QrStyle {
  return {
    ...DEFAULT_QR_STYLE,
    dotStyle: kind === "dot" ? (type as QrStyle["dotStyle"]) : "square",
    eyeFrameStyle: kind === "eyeFrame" ? (type as QrStyle["eyeFrameStyle"]) : "square",
    eyeInnerStyle: kind === "eyeInner" ? (type as QrStyle["eyeInnerStyle"]) : "square",
  };
}

/** Renders the option with qr-code-styling itself, so tiles match the real output. */
function renderSwatch(kind: StyleKind, type: string): Promise<string | null> {
  const key = `${kind}:${type}`;
  let cached = swatchCache.get(key);
  if (!cached) {
    cached = (async () => {
      try {
        const { default: QRCode } = await import("qr-code-styling");
        const qr = new QRCode({
          ...buildQrOptions("YCB", swatchStyle(kind, type), SWATCH_SIZE),
          type: "canvas",
          margin: 0,
          qrOptions: { typeNumber: 1, errorCorrectionLevel: "L" },
        });
        const blob = await qr.getRawData("png");
        if (!(blob instanceof Blob)) return null;
        const [x, y, w, h] = CROP[kind];
        const bitmap = await createImageBitmap(blob, x, y, w, h);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;
        ctx.fillStyle = DEFAULT_QR_STYLE.background;
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
        return canvas.toDataURL("image/png");
      } catch {
        return null;
      }
    })();
    swatchCache.set(key, cached);
  }
  return cached;
}

function Swatch({ kind, type }: { kind: StyleKind; type: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void renderSwatch(kind, type).then((value) => {
      if (active) setSrc(value);
    });
    return () => {
      active = false;
    };
  }, [kind, type]);

  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- local SVG data URL, nothing to optimize
    <img src={src} alt="" className="size-full rounded-md bg-white" draggable={false} />
  ) : (
    <span className="block size-full animate-pulse rounded-md bg-white/80" />
  );
}

/** Visual, keyboard-accessible radio group (arrow keys move, Space selects). */
export function StyleTilePicker<T extends string>({
  kind,
  label,
  options,
  value,
  onChange,
}: {
  kind: StyleKind;
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={(v) => onChange(v as T)}
      // Never more than four per row; two on very narrow phones so tiles stay tappable.
      className="grid grid-cols-2 gap-2.5 min-[380px]:grid-cols-3 sm:grid-cols-4"
    >
      {options.map((option) => {
        const name = messages.styleNames[option as StyleName] ?? option;
        return (
          <RadioGroup.Item
            key={option}
            value={option}
            aria-label={messages.qr.styleOption(label, name)}
            title={name}
            className={cn(
              "group relative flex min-h-24 flex-col items-center justify-center gap-2 rounded-lg border bg-background/40 px-3 py-4 text-muted-foreground transition-colors outline-none",
              "hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/60",
              "data-[state=checked]:border-primary data-[state=checked]:bg-primary/15 data-[state=checked]:text-foreground",
            )}
          >
            <span className="size-10 shrink-0">
              <Swatch kind={kind} type={option} />
            </span>
            <span className="line-clamp-2 text-center text-[0.7rem] leading-tight">{name}</span>
            <RadioGroup.Indicator className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground shadow">
              <Check className="size-3.5" aria-hidden />
            </RadioGroup.Indicator>
          </RadioGroup.Item>
        );
      })}
    </RadioGroup.Root>
  );
}
