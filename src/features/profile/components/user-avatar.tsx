"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { ResolvedAvatar } from "@/lib/profile/resolve-profile";
import { cn } from "@/lib/utils";

/** Shared round, square-cropped avatar with an initials fallback. */
export function UserAvatar({
  avatar,
  className,
  label,
}: {
  avatar: Pick<ResolvedAvatar, "src" | "initials">;
  className?: string;
  /** Accessible name; omit when a visible name sits next to the avatar. */
  label?: string;
}) {
  return (
    <Avatar
      className={cn("bg-muted", className)}
      aria-label={label}
      role={label ? "img" : undefined}
    >
      {avatar.src && (
        <AvatarImage
          src={avatar.src}
          alt=""
          // Google avatar URLs can reject requests that carry a referrer.
          referrerPolicy="no-referrer"
          className="object-cover"
        />
      )}
      <AvatarFallback
        aria-hidden
        className="bg-primary/20 text-[0.8em] font-semibold text-[oklch(0.85_0.09_255)]"
      >
        {avatar.initials}
      </AvatarFallback>
    </Avatar>
  );
}
