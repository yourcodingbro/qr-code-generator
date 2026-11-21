import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import { QrCodeList } from "@/features/qr-codes/components/qr-code-list";
import { listQrCodes } from "@/features/qr-codes/queries/qr-code-queries";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = { title: messages.dashboard.title };

export default async function DashboardPage() {
  const qrCodes = await listQrCodes();
  const active = qrCodes.filter((q) => q.is_active).length;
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
      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardDescription>{t.totalCodes}</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{formatNumber(qrCodes.length)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>{t.activeCodes}</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{formatNumber(active)}</CardTitle>
          </CardHeader>
        </Card>
      </div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-medium">{t.recentCodes}</h2>
        {qrCodes.length > 5 && (
          <Button asChild variant="link" className="px-0">
            <Link href="/dashboard/qr-codes">{t.viewAll}</Link>
          </Button>
        )}
      </div>
      <QrCodeList
        qrCodes={qrCodes.slice(0, 5)}
        qrBaseUrl={getPublicEnv().NEXT_PUBLIC_QR_BASE_URL}
      />
    </>
  );
}
