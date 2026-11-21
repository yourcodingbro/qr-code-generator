"use client";

import { AlertTriangle, ImagePlus, X } from "lucide-react";
import { useId } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { messages } from "@/config/messages";
import {
  ALLOWED_LOGO_TYPES,
  DEFAULT_QR_STYLE,
  DOT_STYLES,
  EYE_FRAME_STYLES,
  EYE_INNER_STYLES,
  isReadableColorPair,
  LOGO_MAX_DIMENSION,
  MAX_LOGO_BYTES,
  MAX_LOGO_DATA_URL_LENGTH,
  QR_MARGIN_MAX,
  QR_MARGIN_MIN,
  QR_RESOLUTIONS,
  type QrStyle,
} from "@/lib/qr/qr-style";

import { StyleTilePicker } from "./style-tile-picker";

/** Downscales the logo so the saved style stays small; returns null if it is still too big. */
async function logoToDataUrl(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, LOGO_MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const url = canvas.toDataURL("image/png");
  return url.length <= MAX_LOGO_DATA_URL_LENGTH ? url : null;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4">
      <legend className="mb-4 text-sm font-medium">{title}</legend>
      {children}
    </fieldset>
  );
}

export function QrStyleControls({
  value,
  onChange,
}: {
  value: QrStyle;
  onChange: (next: QrStyle) => void;
}) {
  const id = useId();
  const t = messages.qr;
  const readable = isReadableColorPair(value.foreground, value.background);
  const set = <K extends keyof QrStyle>(key: K, v: QrStyle[K]) => onChange({ ...value, [key]: v });

  async function onLogoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!ALLOWED_LOGO_TYPES.includes(file.type) || file.size > MAX_LOGO_BYTES) {
      toast.error(t.logoTooLarge);
      return;
    }
    try {
      const url = await logoToDataUrl(file);
      if (url) set("logoDataUrl", url);
      else toast.error(t.logoTooLarge);
    } catch {
      toast.error(t.logoTooLarge);
    }
  }

  return (
    <div className="grid gap-8 lg:gap-10">
      <Section title="">
        <div className="grid gap-6 sm:grid-cols-2 sm:gap-12">
          <div className="grid gap-3">
            <div className="flex items-center justify-between">
              <Label htmlFor={`${id}-margin`}>{t.margin}</Label>
              <output htmlFor={`${id}-margin`} className="font-mono text-sm tabular-nums">
                {value.margin}%
              </output>
            </div>
            <input
              id={`${id}-margin`}
              type="range"
              min={QR_MARGIN_MIN}
              max={QR_MARGIN_MAX}
              step={1}
              value={value.margin}
              onChange={(e) => set("margin", Number(e.target.value))}
              aria-describedby={`${id}-margin-hint`}
              aria-valuetext={`${value.margin}%`}
              className="h-9 w-full cursor-pointer accent-primary"
            />
            <p id={`${id}-margin-hint`} className="text-xs text-muted-foreground">
              {t.marginHint}
            </p>
          </div>
          <div className="grid content-start gap-3">
            <Label htmlFor={`${id}-size`}>{t.resolution}</Label>
            <Select
              value={String(value.size)}
              onValueChange={(v) => set("size", Number(v) as QrStyle["size"])}
            >
              <SelectTrigger
                id={`${id}-size`}
                className="w-full"
                aria-describedby={`${id}-size-hint`}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {QR_RESOLUTIONS.map((r) => (
                  <SelectItem key={r} value={String(r)}>
                    {t.resolutionOption(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p id={`${id}-size-hint`} className="text-xs text-muted-foreground">
              {t.resolutionHint}
            </p>
          </div>
        </div>
      </Section>
      <Separator />
      <Section title={t.dotStyle}>
        <StyleTilePicker
          kind="dot"
          label={t.dotStyle}
          options={DOT_STYLES}
          value={value.dotStyle}
          onChange={(v) => set("dotStyle", v)}
        />
      </Section>
      <Section title={t.eyeFrameStyle}>
        <StyleTilePicker
          kind="eyeFrame"
          label={t.eyeFrameStyle}
          options={EYE_FRAME_STYLES}
          value={value.eyeFrameStyle}
          onChange={(v) => set("eyeFrameStyle", v)}
        />
      </Section>
      <Section title={t.eyeInnerStyle}>
        <StyleTilePicker
          kind="eyeInner"
          label={t.eyeInnerStyle}
          options={EYE_INNER_STYLES}
          value={value.eyeInnerStyle}
          onChange={(v) => set("eyeInnerStyle", v)}
        />
      </Section>
      <Separator />
      <Section title="">
        <div className="grid items-start gap-6 sm:grid-cols-2 sm:gap-12">
          <div className="grid gap-5 sm:grid-cols-2">
            <ColorInput
              id={`${id}-fg`}
              label={t.foreground}
              value={value.foreground}
              onChange={(v) => set("foreground", v)}
            />
            <ColorInput
              id={`${id}-bg`}
              label={t.background}
              value={value.background}
              onChange={(v) => set("background", v)}
            />
          </div>
          <div className="grid gap-3">
            <Label htmlFor={`${id}-logo`}>{t.logo}</Label>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="outline" size="lg" asChild>
                <label htmlFor={`${id}-logo`} className="cursor-pointer">
                  <ImagePlus aria-hidden /> {t.logo}
                </label>
              </Button>
              <input
                id={`${id}-logo`}
                type="file"
                accept={ALLOWED_LOGO_TYPES.join(",")}
                className="sr-only"
                onChange={onLogoChange}
                aria-describedby={`${id}-logo-hint`}
              />
              {value.logoDataUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  onClick={() => set("logoDataUrl", null)}
                >
                  <X aria-hidden /> {t.removeLogo}
                </Button>
              )}
            </div>
            <p id={`${id}-logo-hint`} className="text-xs text-muted-foreground">
              {t.logoHint}
            </p>
          </div>
        </div>
        {!readable && (
          <Alert variant="destructive" role="alert">
            <AlertTriangle aria-hidden />
            <AlertDescription>{t.lowContrast}</AlertDescription>
          </Alert>
        )}
        <Button
          type="button"
          variant="link"
          className="justify-self-start px-0"
          onClick={() => onChange(DEFAULT_QR_STYLE)}
        >
          Alapértelmezett megjelenés
        </Button>
      </Section>
    </div>
  );
}

function ColorInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-3">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex h-9 items-center gap-2 rounded-lg border bg-input/30 px-2">
        <input
          id={id}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="size-6 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        <span className="font-mono text-xs text-muted-foreground uppercase">{value}</span>
      </div>
    </div>
  );
}
