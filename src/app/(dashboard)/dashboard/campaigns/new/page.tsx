import { Card, CardContent } from "@yourcodingbro/components";
import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { getPublicEnv } from "@/config/env";
import { messages } from "@/config/messages";
import { CampaignForm } from "@/features/campaigns/components/campaign-form";

export const metadata: Metadata = { title: messages.campaigns.newCampaign };

export default function NewCampaignPage() {
  return (
    <div className="max-w-2xl">
      <PageHeader title={messages.campaigns.newCampaign} />
      <Card>
        <CardContent>
          <CampaignForm mode="create" qrBaseUrl={getPublicEnv().NEXT_PUBLIC_QR_BASE_URL} />
        </CardContent>
      </Card>
    </div>
  );
}
