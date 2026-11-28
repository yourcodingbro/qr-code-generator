import { Button } from "@yourcodingbro/components";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { messages } from "@/config/messages";
import { DashboardOverviewSkeleton } from "@/features/dashboard/components/dashboard-overview";
import { DashboardOverviewSection } from "@/features/dashboard/components/dashboard-overview-section";

export const metadata: Metadata = { title: messages.dashboard.title };

/** Static shell (header) renders instantly; the user's data streams in below. */
export default function DashboardPage() {
  const t = messages.dashboard;
  return (
    <>
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          <Button asChild size="lg">
            <Link href="/dashboard/qr-codes/new">
              <Plus aria-hidden /> {messages.nav.newQrCode}
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<DashboardOverviewSkeleton />}>
        <DashboardOverviewSection />
      </Suspense>
    </>
  );
}
