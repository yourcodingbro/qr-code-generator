"use client";

import { LayoutDashboard, Plus, QrCode, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { messages } from "@/config/messages";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", label: messages.nav.dashboard, icon: LayoutDashboard, exact: true },
  { href: "/dashboard/qr-codes", label: messages.nav.qrCodes, icon: QrCode, exact: false },
  { href: "/dashboard/qr-codes/new", label: messages.nav.newQrCode, icon: Plus, exact: true },
  { href: "/settings", label: messages.nav.settings, icon: Settings, exact: false },
];

function isActive(pathname: string, href: string, exact: boolean) {
  if (exact) return pathname === href;
  if (href === "/dashboard/qr-codes" && pathname === "/dashboard/qr-codes/new") return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

type Orientation = "vertical" | "horizontal";

// The pathname is request data under Cache Components, so it streams in behind
// a boundary; the fallback renders the same links without highlighting.
export function DashboardNav({ orientation }: { orientation: Orientation }) {
  return (
    <Suspense fallback={<NavList orientation={orientation} pathname={null} />}>
      <ActiveNav orientation={orientation} />
    </Suspense>
  );
}

function ActiveNav({ orientation }: { orientation: Orientation }) {
  return <NavList orientation={orientation} pathname={usePathname()} />;
}

function NavList({ orientation, pathname }: { orientation: Orientation; pathname: string | null }) {
  return (
    <nav aria-label="Irányítópult navigáció">
      <ul
        className={cn(
          orientation === "vertical"
            ? "flex flex-col gap-1"
            : "flex [scrollbar-width:none] gap-1 overflow-x-auto",
        )}
      >
        {items.map(({ href, label, icon: Icon, exact }) => {
          const active = pathname !== null && isActive(pathname, href, exact);
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground",
                  active && "bg-primary/15 text-foreground shadow-[inset_2px_0_0_var(--primary)]",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
