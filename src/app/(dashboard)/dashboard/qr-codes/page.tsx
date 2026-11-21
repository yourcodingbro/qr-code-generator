import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import { QrCodeList } from "@/features/qr-codes/components/qr-code-list";
import { listQrCodes } from "@/features/qr-codes/queries/qr-code-queries";

export const metadata: Metadata = { title: messages.qr.listTitle };

export default async function QrCodesPage() {
  const qrCodes = await listQrCodes();
  return (
    <>
      <PageHeader
        title={messages.qr.listTitle}
        description={messages.qr.listDescription}
        actions={
          <Button asChild size="lg">
            <Link href="/dashboard/qr-codes/new">
              <Plus aria-hidden /> {messages.nav.newQrCode}
            </Link>
          </Button>
        }
      />
      <QrCodeList qrCodes={qrCodes} qrBaseUrl={getPublicEnv().NEXT_PUBLIC_QR_BASE_URL} />
    </>
  );
}
