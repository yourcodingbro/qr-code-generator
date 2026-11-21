import { Suspense } from "react";

import { Logo } from "@/components/brand/logo";
import { DashboardNav } from "@/components/layout/dashboard-nav";
import { UserMenu } from "@/components/layout/user-menu";
import { Skeleton } from "@/components/ui/skeleton";

// Shared shell for /dashboard/** and /settings. Access is enforced by the proxy
// (optimistic) and by requireUser() in every data access (authoritative).
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r bg-sidebar/70 p-4 backdrop-blur lg:flex">
        <Logo href="/dashboard" className="px-2 py-1" />
        <DashboardNav orientation="vertical" />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Logo href="/dashboard" className="lg:hidden" />
            <div className="hidden lg:block" />
            <Suspense fallback={<Skeleton className="h-9 w-40" />}>
              <UserMenu />
            </Suspense>
          </div>
          <div className="px-2 pb-2 lg:hidden">
            <DashboardNav orientation="horizontal" />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
