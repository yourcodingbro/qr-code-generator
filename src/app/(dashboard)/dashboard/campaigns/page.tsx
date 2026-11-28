import { Button } from "@yourcodingbro/components";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { messages } from "@/config/messages";
import { CampaignListSkeleton } from "@/features/campaigns/components/campaign-list";
import { CampaignsSection } from "@/features/campaigns/components/campaigns-section";

export const metadata: Metadata = { title: messages.campaigns.title };

/** Static shell; CampaignsSection reads the session and the user's campaigns. */
export default function CampaignsPage() {
  const t = messages.campaigns;
  return (
    <>
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          <Button asChild size="lg">
            <Link href="/dashboard/campaigns/new">
              <Plus aria-hidden /> {t.newCampaign}
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<CampaignListSkeleton />}>
        <CampaignsSection />
      </Suspense>
    </>
  );
}
