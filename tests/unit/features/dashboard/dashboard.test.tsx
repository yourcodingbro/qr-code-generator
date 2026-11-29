// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { Suspense } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DashboardHome, DashboardQrRow } from "@/features/dashboard/overview";
import { summarizeDashboard, summarizeDashboardHome } from "@/features/dashboard/overview";

let overview: DashboardHome;
vi.mock("@/features/dashboard/queries", () => ({ getDashboardOverview: async () => overview }));

import DashboardPage from "@/app/(dashboard)/dashboard/page";
import { DashboardOverviewSection } from "@/features/dashboard/components/dashboard-overview-section";
import { DashboardQrList } from "@/features/dashboard/components/dashboard-qr-list";

const NOW = new Date("2026-11-28T12:00:00Z");
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60_000).toISOString();

// Already ranked, as the database returns them (count desc, newest first on ties).
const rows: DashboardQrRow[] = [
  {
    id: "a",
    name: "Szórólap",
    type: "url" as const,
    destinationUrl: "https://ex.hu/a",
    createdAt: minutesAgo(5),
    isActive: true,
    campaignId: null,
    scanCount: 1200,
  },
  {
    id: "b",
    name: "Bolti tábla",
    type: "url" as const,
    destinationUrl: "https://ex.hu/b",
    createdAt: minutesAgo(90),
    isActive: true,
    campaignId: "k1",
    scanCount: 3,
  },
  {
    id: "c",
    name: "Plakát",
    type: "url" as const,
    destinationUrl: `https://ex.hu/${"nagyon-hosszu-utvonal/".repeat(20)}`,
    createdAt: minutesAgo(3 * 24 * 60),
    isActive: true,
    campaignId: "k1",
    scanCount: 0,
  },
];

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
});

describe("summarizeDashboard", () => {
  it("derives both totals from the listed rows", () => {
    expect(summarizeDashboard(rows)).toMatchObject({ totalQrCodes: 3, totalScans: 1203 });
    expect(summarizeDashboard([])).toEqual({ totalQrCodes: 0, totalScans: 0, qrCodes: [] });
  });
});

describe("DashboardQrList", () => {
  it("keeps the database ranking and shows counts and relative creation times", () => {
    render(<DashboardQrList qrCodes={rows} now={NOW} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((li) => within(li).getAllByRole("link")[0].textContent)).toEqual([
      "Szórólap",
      "Bolti tábla",
      "Plakát",
    ]);
    expect(within(items[0]).getByText("1200")).toBeInTheDocument();
    expect(within(items[0]).getByText("5 perccel ezelőtt")).toBeInTheDocument();
    expect(within(items[1]).getByText("1 órával ezelőtt")).toBeInTheDocument();
    expect(within(items[2]).getByText("3 nappal ezelőtt")).toBeInTheDocument();
  });

  it("truncates long destinations and keeps the full URL as a tooltip", () => {
    render(<DashboardQrList qrCodes={rows} now={NOW} />);
    const url = screen.getByTitle(rows[2].destinationUrl!);
    expect(url).toHaveClass("truncate");
  });

  it("keeps the detail and analytics actions for every row", () => {
    render(<DashboardQrList qrCodes={rows} now={NOW} />);
    expect(screen.getByRole("link", { name: "Statisztikák: Szórólap" })).toHaveAttribute(
      "href",
      "/dashboard/qr-codes/a/analytics",
    );
    expect(screen.getByRole("link", { name: "Részletek: Szórólap" })).toHaveAttribute(
      "href",
      "/dashboard/qr-codes/a",
    );
  });

  it("renders sample rows without links", () => {
    render(<DashboardQrList qrCodes={rows} now={NOW} sample />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});

const inactive = (id: string, scanCount: number, campaignId: string | null): DashboardQrRow => ({
  id,
  name: `Kikapcsolt ${id}`,
  type: "url" as const,
  destinationUrl: "https://ex.hu/off",
  createdAt: minutesAgo(10),
  isActive: false,
  campaignId,
  scanCount,
});

// Ranked mix as the database returns it: inactive codes interleaved, one in a campaign of its own.
const mixed: DashboardQrRow[] = [
  inactive("x", 5000, "k2"),
  rows[0],
  inactive("y", 50, null),
  rows[1],
  rows[2],
];

describe("summarizeDashboardHome", () => {
  it("counts active codes and campaigns, keeps all-time scans and the ranking", () => {
    expect(summarizeDashboardHome(mixed)).toEqual({
      hasAnyQrCodes: true,
      activeQrCodes: 3,
      activeCampaigns: 1, // k1; k2 has only an inactive code
      totalScans: 5000 + 1200 + 50 + 3 + 0,
      qrCodes: [rows[0], rows[1], rows[2]],
      campaigns: [],
    });
  });

  it("keeps active campaigns only, most scans first and newest first on ties", () => {
    const campaign = (id: string, scanCount: number, createdAt: string, qrCount = 2) => ({
      id,
      name: id,
      createdAt,
      qrCount,
      scanCount,
    });
    const k3 = { ...rows[2], id: "d", campaignId: "k3" };
    const k4 = { ...rows[2], id: "e", campaignId: "k4" };
    const home = summarizeDashboardHome(
      [...mixed, k3, k4],
      [
        campaign("k1", 3, minutesAgo(60)),
        campaign("k2", 5000, minutesAgo(5)), // only an inactive code: left out
        campaign("k3", 3, minutesAgo(10)), // tie with k1, newer: first
        campaign("k4", 40, minutesAgo(600)),
      ],
    );
    expect(home.campaigns.map((c) => c.id)).toEqual(["k4", "k3", "k1"]);
    expect(home.activeCampaigns).toBe(3);
  });

  it("separates never-created from all-inactive", () => {
    expect(summarizeDashboardHome([])).toMatchObject({ hasAnyQrCodes: false, qrCodes: [] });
    expect(summarizeDashboardHome([inactive("x", 2, "k2")])).toMatchObject({
      hasAnyQrCodes: true,
      activeQrCodes: 0,
      activeCampaigns: 0,
      totalScans: 2,
      qrCodes: [],
    });
  });
});

const metric = (label: string) => screen.getByText(label).parentElement;

describe("DashboardPage", () => {
  it("renders the header statically and streams the data inside <Suspense>", () => {
    const [header, boundary] = DashboardPage().props.children;
    render(header);
    expect(screen.getByRole("heading", { name: "Irányítópult" })).toBeInTheDocument();
    // The section that reads the session sits below the boundary, not in the page itself.
    expect(boundary.type).toBe(Suspense);
    expect(boundary.props.children.type).toBe(DashboardOverviewSection);
  });
});

describe("DashboardOverviewSection", () => {
  it("shows active metrics and only active codes, ranked", async () => {
    overview = summarizeDashboardHome(mixed);
    render(await DashboardOverviewSection());
    expect(metric("Aktív QR-kódok")).toHaveTextContent("3");
    expect(metric("Aktív kampányok")).toHaveTextContent("1");
    expect(metric("Összes beolvasás")).toHaveTextContent("6253");
    const names = screen
      .getAllByRole("listitem")
      .map((li) => within(li).getAllByRole("link")[0].textContent);
    expect(names).toEqual(["Szórólap", "Bolti tábla", "Plakát"]);
    expect(screen.queryByText(/Kikapcsolt/)).not.toBeInTheDocument();
    expect(screen.queryByText("Első QR-kód létrehozása")).not.toBeInTheDocument();
  });

  it("offers the first-QR CTA only to users who never created a code", async () => {
    overview = summarizeDashboardHome([]);
    render(await DashboardOverviewSection());
    expect(metric("Aktív QR-kódok")).toHaveTextContent("0");
    expect(metric("Aktív kampányok")).toHaveTextContent("0");
    expect(metric("Összes beolvasás")).toHaveTextContent("0");
    expect(screen.getByRole("link", { name: "Első QR-kód létrehozása" })).toHaveAttribute(
      "href",
      "/dashboard/qr-codes/new",
    );
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("lists active campaigns with counts, relative times and detail links", async () => {
    overview = summarizeDashboardHome(mixed, [
      {
        id: "k1",
        name: "Karácsonyi akció 2026",
        createdAt: minutesAgo(5),
        qrCount: 2,
        scanCount: 3,
      },
      { id: "k2", name: "Leállt kampány", createdAt: minutesAgo(5), qrCount: 1, scanCount: 5000 },
    ]);
    render(await DashboardOverviewSection());
    const section = screen.getByRole("region", { name: "Aktív kampányaid beolvasás szerint" });
    const link = within(section).getByRole("link", { name: /Karácsonyi akció 2026/ });
    expect(link).toHaveAttribute("href", "/dashboard/campaigns/k1");
    expect(link).toHaveTextContent("2");
    expect(link).toHaveTextContent("3");
    expect(link).toHaveTextContent("5 perccel ezelőtt");
    expect(within(section).queryByText("Leállt kampány")).not.toBeInTheDocument();
  });

  it("shows a localized empty state without active campaigns", async () => {
    overview = summarizeDashboardHome(mixed, []);
    render(await DashboardOverviewSection());
    const section = screen.getByRole("region", { name: "Aktív kampányaid beolvasás szerint" });
    expect(within(section).getByText("Nincs aktív kampányod")).toBeInTheDocument();
    expect(within(section).getByRole("link", { name: "Kampányok megnyitása" })).toHaveAttribute(
      "href",
      "/dashboard/campaigns",
    );
  });

  it("shows a distinct empty state when every code is inactive", async () => {
    overview = summarizeDashboardHome([inactive("x", 7, "k2")]);
    render(await DashboardOverviewSection());
    expect(screen.getByRole("heading", { name: "Nincs aktív QR-kódod" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "QR-kódok kezelése" })).toHaveAttribute(
      "href",
      "/dashboard/qr-codes",
    );
    expect(screen.queryByText("Első QR-kód létrehozása")).not.toBeInTheDocument();
    expect(metric("Összes beolvasás")).toHaveTextContent("7");
  });
});
