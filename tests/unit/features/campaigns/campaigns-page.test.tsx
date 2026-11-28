// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { Suspense } from "react";
import { describe, expect, it, vi } from "vitest";

import type { CampaignListItem } from "@/features/campaigns/types";

let campaigns: CampaignListItem[] = [];
vi.mock("@/features/campaigns/queries", () => ({ listCampaigns: async () => campaigns }));

import CampaignsPage from "@/app/(dashboard)/dashboard/campaigns/page";
import { CampaignListSkeleton } from "@/features/campaigns/components/campaign-list";
import { CampaignsSection } from "@/features/campaigns/components/campaigns-section";

describe("/dashboard/campaigns", () => {
  it("keeps the page shell static and reads campaigns only inside <Suspense>", () => {
    const [header, boundary] = CampaignsPage().props.children;
    render(header);
    expect(screen.getByRole("heading", { name: "Kampányok" })).toBeInTheDocument();
    expect(boundary.type).toBe(Suspense);
    expect(boundary.props.fallback.type).toBe(CampaignListSkeleton);
    expect(boundary.props.children.type).toBe(CampaignsSection);
  });

  it("lists the user's campaigns", async () => {
    campaigns = [
      {
        id: "c1",
        name: "Karácsonyi akció",
        createdAt: new Date().toISOString(),
        qrCount: 2,
        scanCount: 9,
      },
    ];
    render(await CampaignsSection());
    expect(screen.getByRole("link", { name: /Karácsonyi akció/ })).toHaveAttribute(
      "href",
      "/dashboard/campaigns/c1",
    );
  });

  it("shows the first-campaign CTA when there are none", async () => {
    campaigns = [];
    render(await CampaignsSection());
    expect(screen.getByRole("link", { name: "Első kampány létrehozása" })).toBeInTheDocument();
  });

  it("has an accessible loading fallback", () => {
    render(<CampaignListSkeleton />);
    expect(screen.getByText("Kampányok betöltése…")).toBeInTheDocument();
  });
});
