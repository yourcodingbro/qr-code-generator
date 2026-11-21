import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import { QrCodeCreateForm } from "@/features/qr-codes/components/qr-code-create-form";

export const metadata: Metadata = { title: messages.nav.newQrCode };

export default function NewQrCodePage() {
  const qrBaseUrl = getPublicEnv().NEXT_PUBLIC_QR_BASE_URL;
  return (
    <>
      <PageHeader
        title={messages.nav.newQrCode}
        description={`A QR-kód a permanens ${qrBaseUrl.replace(/^https?:\/\//, "")}/r/… címet kapja. A létrehozás után letöltheted PNG vagy SVG formátumban.`}
      />
      <QrCodeCreateForm qrBaseUrl={qrBaseUrl} />
    </>
  );
}
