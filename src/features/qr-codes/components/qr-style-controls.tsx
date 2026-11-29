"use client";

import { AlertTriangle, ImagePlus, X } from "lucide-react";
import { useId } from "react";
import { toast } from "sonner";

import { ColorInput } from "@/components/color-input";
import { FilePickerButton } from "@/components/file-picker-button";
import { FormSection } from "@/components/form-section";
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

import { QrStylePicker } from "./qr-style-picker";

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

export function QrStyleControls({
  value,
  onChange,
  idPrefix,
  preview,
}: {
  value: QrStyle;
  onChange: (next: QrStyle) => void;
  /** Stable id prefix (e.g. to focus `${idPrefix}-fg` on a contrast error); default: useId(). */
  idPrefix?: string;
  /**
   * A live preview to lay out with the controls (design drawer): two columns from `lg`,
   * preview + size controls (1/3) and colours + style pickers (2/3). Without it the
   * controls are stacked for a column of their own (create form).
   */
  preview?: React.ReactNode;
}) {
  const generatedId = useId();
  const id = idPrefix ?? generatedId;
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

  // Pieces shared by both arrangements.
  const marginControl = (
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
  );
  const sizeControl = (
    <div className="grid content-start gap-3">
      <Label htmlFor={`${id}-size`}>{t.resolution}</Label>
      <Select
        value={String(value.size)}
        onValueChange={(v) => set("size", Number(v) as QrStyle["size"])}
      >
        <SelectTrigger id={`${id}-size`} className="w-full" aria-describedby={`${id}-size-hint`}>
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
  );
  const shapeControls = (
    <>
      <FormSection title={t.dotStyle}>
        <QrStylePicker
          kind="dot"
          label={t.dotStyle}
          options={DOT_STYLES}
          value={value.dotStyle}
          onChange={(v) => set("dotStyle", v)}
        />
      </FormSection>
      <FormSection title={t.eyeFrameStyle}>
        <QrStylePicker
          kind="eyeFrame"
          label={t.eyeFrameStyle}
          options={EYE_FRAME_STYLES}
          value={value.eyeFrameStyle}
          onChange={(v) => set("eyeFrameStyle", v)}
        />
      </FormSection>
      <FormSection title={t.eyeInnerStyle}>
        <QrStylePicker
          kind="eyeInner"
          label={t.eyeInnerStyle}
          options={EYE_INNER_STYLES}
          value={value.eyeInnerStyle}
          onChange={(v) => set("eyeInnerStyle", v)}
        />
      </FormSection>
    </>
  );
  const colorControls = (
    <div className="flex flex-col gap-4">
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
  );
  const logoControl = (
    <div className="grid gap-3">
      <Label htmlFor={`${id}-logo`}>{t.logo}</Label>
      <div className="flex flex-wrap items-center gap-3">
        <FilePickerButton
          id={`${id}-logo`}
          accept={ALLOWED_LOGO_TYPES.join(",")}
          onChange={onLogoChange}
          describedBy={`${id}-logo-hint`}
        >
          <ImagePlus aria-hidden /> {t.logo}
        </FilePickerButton>
        {value.logoDataUrl && (
          <Button type="button" variant="ghost" size="lg" onClick={() => set("logoDataUrl", null)}>
            <X aria-hidden /> {t.removeLogo}
          </Button>
        )}
      </div>
      <p id={`${id}-logo-hint`} className="text-xs text-muted-foreground">
        {t.logoHint}
      </p>
    </div>
  );
  const contrastAlert = (
    <>
      {!readable && (
        <Alert variant="destructive" role="alert">
          <AlertTriangle aria-hidden />
          <AlertDescription>{t.lowContrast}</AlertDescription>
        </Alert>
      )}
    </>
  );
  const resetButton = (
    <Button
      type="button"
      variant="link"
      className="justify-self-center"
      onClick={() => onChange(DEFAULT_QR_STYLE)}
    >
      {t.resetStyle}
    </Button>
  );

  if (preview) {
    // Drawer: preview column (1/3) with the reset link above the preview and the size
    // controls below it; settings column (2/3): colours and logo first, then the style pickers.
    // Stacked on narrow screens.
    return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-10">
        <div className="grid content-start gap-6 lg:sticky lg:top-0">
          <div className="grid gap-2">
            {resetButton}
            {preview}
          </div>
          {marginControl}
          {sizeControl}
        </div>
        <div className="grid min-w-0 content-start gap-8">
          <FormSection title="">
            {/* First row: colours and logo; wraps on narrow widths. */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] items-start gap-x-8 gap-y-5">
              {colorControls}
              {logoControl}
            </div>
            {contrastAlert}
          </FormSection>
          <Separator />
          {shapeControls}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:gap-10">
      <FormSection title="">
        <div className="grid gap-6 sm:grid-cols-2 sm:gap-12">
          {marginControl}
          {sizeControl}
        </div>
      </FormSection>
      <Separator />
      {shapeControls}
      <Separator />
      <FormSection title="">
        <div className="grid items-start gap-6 sm:grid-cols-2 sm:gap-12">
          <div className="grid gap-5 sm:grid-cols-2">{colorControls}</div>
          {logoControl}
        </div>
        {contrastAlert}
        {resetButton}
      </FormSection>
    </div>
  );
}
