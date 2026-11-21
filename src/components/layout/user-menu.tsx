import { LogOut, Settings } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { messages } from "@/config/messages";
import { signOut } from "@/features/auth/actions/auth-actions";
import { UserAvatar } from "@/features/profile/components/user-avatar";
import { getCurrentProfile } from "@/features/profile/queries";
import { FALLBACK_DISPLAY_NAME } from "@/lib/profile/resolve-profile";
import { initialsOf } from "@/lib/string";

export async function UserMenu() {
  // Request-time (connection() inside getCurrentUser); re-read after profile changes.
  const profile = await getCurrentProfile();
  const name = profile?.displayName ?? FALLBACK_DISPLAY_NAME;
  const avatar = profile?.avatar ?? { src: null, initials: initialsOf(name) };
  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="lg"
          className="h-10 max-w-56 gap-2 pl-1.5"
          aria-label={`${messages.nav.account}: ${name}`}
        >
          <UserAvatar avatar={avatar} className="size-7" />
          <span className="truncate" data-testid="user-menu-name">
            {name}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="grid gap-0.5 font-normal">
          <span className="truncate font-medium text-foreground">{fullName || name}</span>
          {profile?.email && (
            <span className="truncate text-xs text-muted-foreground">{profile.email}</span>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings aria-hidden /> {messages.nav.settings}
          </Link>
        </DropdownMenuItem>
        <form action={signOut}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full">
              <LogOut aria-hidden /> {messages.nav.logout}
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
