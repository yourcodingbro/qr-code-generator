import { Button } from "@yourcodingbro/components";
import { Megaphone, Plus } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { messages } from "@/config/messages";
import { listCampaigns } from "@/features/campaigns/queries";

import { CampaignList } from "./campaign-list";

/**
 * Request-time: listCampaigns() -> requireUser() -> connection() + session cookies, then the
 * RLS-scoped get_campaigns_overview RPC. Render inside <Suspense> so the page shell stays
 * static and nothing user-specific is cached.
 */
export async function CampaignsSection() {
  const campaigns = await listCampaigns();
  const t = messages.campaigns;
  if (campaigns.length === 0) {
    return (
      <EmptyState
        title={t.emptyTitle}
        description={t.emptyDescription}
        icon={<Megaphone className="size-6" aria-hidden />}
        action={
          <Button asChild size="lg">
            <Link href="/dashboard/campaigns/new">
              <Plus aria-hidden /> {t.firstCampaign}
            </Link>
          </Button>
        }
      />
    );
  }
  return <CampaignList campaigns={campaigns} now={new Date()} />;
}
