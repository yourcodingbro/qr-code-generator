"use client";

import type QRCodeStyling from "qr-code-styling";
import { useEffect, useRef } from "react";

import { buildQrOptions, type QrStyle } from "@/lib/qr/qr-style";
import { cn } from "@/lib/utils";

/**
 * Live preview rendered with exactly the download options (saved resolution
 * included). It is an SVG with a viewBox, so CSS scales it to the panel: a
 * 2048px setting never makes the preview physically larger, and the library's
 * whole-pixel module rounding is identical to the exported file.
 */
export function QrPreview({
  data,
  style,
  label,
  className,
}: {
  data: string;
  style: QrStyle;
  label: string;
  /** Size overrides, e.g. "max-w-none" to fill a wider column (always square). */
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<QRCodeStyling | null>(null);

  useEffect(() => {
    let cancelled = false;
    // qr-code-styling touches the DOM, so load it only in the browser.
    void import("qr-code-styling").then(({ default: QRCode }) => {
      if (cancelled || !containerRef.current) return;
      const options = buildQrOptions(data, style);
      if (!qrRef.current) {
        qrRef.current = new QRCode(options);
        containerRef.current.replaceChildren();
        qrRef.current.append(containerRef.current);
      } else {
        qrRef.current.update(options);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [data, style]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={label}
      className={cn(
        "mx-auto aspect-square w-full max-w-[280px] overflow-hidden rounded-xl border bg-white [&_svg]:h-auto [&_svg]:w-full",
        className,
      )}
    />
  );
}
