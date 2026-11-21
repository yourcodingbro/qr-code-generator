"use client";

import { Check, ImagePlus, Loader2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { RadioGroup } from "radix-ui";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { messages } from "@/config/messages";
import {
  finalizeAvatarUpload,
  setPresetAvatar,
  setProviderAvatar,
} from "@/features/profile/actions";
import type { ProfileView } from "@/features/profile/types";
import { prepareAvatarImage, uploadAvatar } from "@/features/profile/upload-avatar";
import { PRESET_AVATARS } from "@/lib/profile/avatar-presets";
import { buildAvatarPath, validateAvatarFile } from "@/lib/profile/avatar-upload";
import { cn } from "@/lib/utils";

import { UserAvatar } from "./user-avatar";

type Tab = "preset" | "upload" | "provider";
type ActionResult = { ok: true } | { ok: false; error: string };

function providerName(provider: string) {
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

export function AvatarPicker({ profile }: { profile: ProfileView }) {
  const router = useRouter();
  const id = useId();
  const t = messages.profile;
  const [pending, startTransition] = useTransition();
  const busyRef = useRef(false);
  const [preset, setPreset] = useState<number>(profile.presetAvatarId ?? 1);
  const [upload, setUpload] = useState<{
    blob: Blob;
    ext: "jpg" | "png" | "webp";
    url: string;
  } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const hasProvider = Boolean(profile.provider && profile.providerAvatarUrl);
  const initialTab: Tab =
    profile.avatar.kind === "upload"
      ? "upload"
      : profile.avatar.kind === "provider" && hasProvider
        ? "provider"
        : "preset";

  // Free the preview object URL when it is replaced or the picker unmounts.
  useEffect(() => () => (upload ? URL.revokeObjectURL(upload.url) : undefined), [upload]);

  function run(task: () => Promise<ActionResult>, onDone?: () => void) {
    if (busyRef.current) return;
    busyRef.current = true;
    startTransition(async () => {
      try {
        const result = await task();
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        toast.success(t.avatarSaved);
        onDone?.();
        router.refresh(); // header + this page re-read the profile from the database
      } catch {
        toast.error(t.uploadFailed);
      } finally {
        busyRef.current = false;
        setProgress(null);
      }
    });
  }

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const error = validateAvatarFile(file);
    if (error) {
      toast.error(t.fileErrors[error]);
      return;
    }
    try {
      const prepared = await prepareAvatarImage(file);
      setUpload({ ...prepared, url: URL.createObjectURL(prepared.blob) });
    } catch {
      toast.error(t.fileErrors.unreadable);
    }
  }

  function saveUpload() {
    if (!upload) return;
    const path = buildAvatarPath(profile.id, upload.ext, Date.now());
    run(
      async () => {
        setProgress(0);
        await uploadAvatar(path, upload.blob, setProgress);
        return finalizeAvatarUpload(path);
      },
      () => setUpload(null),
    );
  }

  return (
    <div className="grid gap-6">
      <div className="flex items-center gap-4">
        <UserAvatar avatar={profile.avatar} label={t.currentAvatar} className="size-16 text-xl" />
        <p className="text-sm text-muted-foreground">{t.avatarHint}</p>
      </div>

      <Tabs defaultValue={initialTab}>
        <TabsList>
          <TabsTrigger value="preset">{t.presetTab}</TabsTrigger>
          <TabsTrigger value="upload">{t.uploadTab}</TabsTrigger>
          {hasProvider && (
            <TabsTrigger value="provider">
              {t.providerTab(providerName(profile.provider!))}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="preset" className="grid gap-5 pt-4">
          <RadioGroup.Root
            aria-label={t.presetGroup}
            value={String(preset)}
            onValueChange={(v) => setPreset(Number(v))}
            className="grid grid-cols-4 gap-3 sm:grid-cols-8"
          >
            {PRESET_AVATARS.map((p) => (
              <RadioGroup.Item
                key={p.id}
                value={String(p.id)}
                aria-label={t.presetLabel(p.id)}
                title={t.presetLabel(p.id)}
                className={cn(
                  "relative aspect-square rounded-full border-2 border-transparent p-0.5 transition-colors outline-none",
                  "hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/60",
                  "data-[state=checked]:border-primary",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- static local SVG */}
                <img src={p.src} alt="" className="size-full rounded-full object-cover" />
                <RadioGroup.Indicator className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground shadow">
                  <Check className="size-3.5" aria-hidden />
                </RadioGroup.Indicator>
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>
          <div>
            <Button
              type="button"
              size="lg"
              disabled={
                pending || (profile.avatar.kind === "preset" && profile.presetAvatarId === preset)
              }
              onClick={() => run(() => setPresetAvatar(preset))}
            >
              {pending && <Loader2 className="animate-spin" aria-hidden />}
              {t.savePreset}
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="upload" className="grid gap-5 pt-4">
          <div className="flex flex-wrap items-center gap-4">
            {upload && (
              // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
              <img
                src={upload.url}
                alt={t.uploadPreview}
                className="size-20 rounded-full border object-cover"
              />
            )}
            <Button type="button" variant="outline" size="lg" asChild>
              <label htmlFor={`${id}-file`} className="cursor-pointer">
                <ImagePlus aria-hidden /> {t.chooseFile}
              </label>
            </Button>
            <input
              id={`${id}-file`}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={onFile}
              disabled={pending}
              aria-describedby={`${id}-file-hint`}
            />
          </div>
          <p id={`${id}-file-hint`} className="text-xs text-muted-foreground">
            {t.uploadHint}
          </p>
          {progress !== null && (
            <div
              role="progressbar"
              aria-label={t.uploading(progress)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="h-2 overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full bg-primary transition-[width]"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
          <div>
            <Button type="button" size="lg" disabled={!upload || pending} onClick={saveUpload}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
              {progress !== null ? t.uploading(progress) : t.uploadAndSave}
            </Button>
          </div>
        </TabsContent>

        {hasProvider && (
          <TabsContent value="provider" className="grid gap-5 pt-4">
            <div className="flex items-center gap-4">
              <UserAvatar
                avatar={{ src: profile.providerAvatarUrl, initials: profile.avatar.initials }}
                className="size-16"
              />
              <p className="text-sm text-muted-foreground">
                {t.providerHint(providerName(profile.provider!))}
              </p>
            </div>
            <div>
              <Button
                type="button"
                size="lg"
                disabled={pending || profile.avatar.kind === "provider"}
                onClick={() => run(() => setProviderAvatar())}
              >
                {pending && <Loader2 className="animate-spin" aria-hidden />}
                {t.useProvider(providerName(profile.provider!))}
              </Button>
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
