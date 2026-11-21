"use client";

import { useEffect, useState } from "react";

import { VisualOptionGroup } from "@/components/visual-option-group";
import { messages } from "@/config/messages";
import {
  buildQrOptions,
  DEFAULT_QR_STYLE,
  type DotStyle,
  type EyeFrameStyle,
  type EyeInnerStyle,
  type QrStyle,
} from "@/lib/qr/qr-style";

/** Which part of the QR code a picker configures. */
export type QrStyleKind = "dot" | "eyeFrame" | "eyeInner";
type StyleName = keyof typeof messages.styleNames;

// A version-1 code (21 modules) at 420px with no margin gives whole-pixel 20px
// modules, so the raster has no anti-aliasing seams and crops land on module edges.
const SWATCH_SIZE = 420;
const CROP: Record<QrStyleKind, [number, number, number, number]> = {
  dot: [160, 160, 160, 160], // data modules only
  eyeFrame: [-6, -6, 152, 152], // top-left finder pattern (7x7 modules)
  eyeInner: [-6, -6, 152, 152],
};
const swatchCache = new Map<string, Promise<string | null>>();

function swatchStyle(kind: QrStyleKind, type: string): QrStyle {
  return {
    ...DEFAULT_QR_STYLE,
    dotStyle: kind === "dot" ? (type as QrStyle["dotStyle"]) : "square",
    eyeFrameStyle: kind === "eyeFrame" ? (type as QrStyle["eyeFrameStyle"]) : "square",
    eyeInnerStyle: kind === "eyeInner" ? (type as QrStyle["eyeInnerStyle"]) : "square",
  };
}

/** Renders the option with qr-code-styling itself, so tiles match the real output. */
function renderSwatch(kind: QrStyleKind, type: string): Promise<string | null> {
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

function Swatch({ kind, type }: { kind: QrStyleKind; type: string }) {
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

/** A supported qr-code-styling value for dots, eye frames or eye centres. */
type QrStyleValue = DotStyle | EyeFrameStyle | EyeInnerStyle;

export type QrStylePickerProps<T extends QrStyleValue> = {
  kind: QrStyleKind;
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
};

/** QR style selector: real library-rendered swatches in a visual option group. */
export function QrStylePicker<T extends QrStyleValue>({
  kind,
  label,
  options,
  value,
  onChange,
}: QrStylePickerProps<T>) {
  return (
    <VisualOptionGroup
      label={label}
      value={value}
      onChange={onChange}
      options={options.map((option) => {
        const name = messages.styleNames[option as StyleName] ?? option;
        return {
          value: option,
          name,
          label: messages.qr.styleOption(label, name),
          visual: <Swatch kind={kind} type={option} />,
        };
      })}
    />
  );
}
