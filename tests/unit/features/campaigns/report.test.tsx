import { describe, expect, it } from "vitest";

import { renderCampaignReport } from "@/features/campaigns/report/campaign-report-pdf";
import {
  buildReportRows,
  reportFileName,
  type CampaignReport,
} from "@/features/campaigns/report/report-model";

const NOW = new Date("2026-11-28T10:00:00Z");

function pageCount(pdf: Buffer): number {
  return (pdf.toString("latin1").match(/\/Type\s*\/Page(?!s)/g) ?? []).length;
}

describe("reportFileName", () => {
  it("builds an accent-free, dated file name in the app time zone", () => {
    expect(reportFileName("Karácsonyi akció", NOW)).toBe(
      "karacsonyi-akcio-qr-riport-2026-11-28.pdf",
    );
    expect(reportFileName("Őszi / Űrlap #1", new Date("2026-11-28T23:30:00Z"))).toBe(
      "oszi-urlap-1-qr-riport-2026-11-29.pdf",
    );
    expect(reportFileName("!!!", NOW)).toBe("kampany-qr-riport-2026-11-28.pdf");
  });
});

describe("buildReportRows", () => {
  it("keeps the campaign page order, includes zero-scan codes and applies UTM", () => {
    const rows = buildReportRows(
      [
        {
          id: "a",
          name: "Szórólap",
          type: "url" as const,
          destinationUrl: "https://pelda.hu/?x=1#top",
          createdAt: "2026-11-01T10:00:00Z",
          scanCount: 9,
          isActive: true,
          campaignId: "c",
        },
        {
          id: "b",
          name: "Kirakat",
          type: "url" as const,
          destinationUrl: "https://pelda.hu/",
          createdAt: "2026-11-02T10:00:00Z",
          scanCount: 0,
          isActive: false,
          campaignId: "c",
        },
      ],
      new Map([["a", { utm_content: "flyer" }]]),
    );
    expect(rows).toEqual([
      {
        name: "Szórólap",
        destinationUrl: "https://pelda.hu/?x=1&utm_content=flyer#top",
        scanCount: 9,
        createdAt: "2026-11-01T10:00:00Z",
      },
      {
        name: "Kirakat",
        destinationUrl: "https://pelda.hu/",
        scanCount: 0,
        createdAt: "2026-11-02T10:00:00Z",
      },
    ]);
  });
});

describe("buildReportRows for Event and Feedback codes", () => {
  it("names the page they open instead of a URL", () => {
    const [event, feedback] = buildReportRows(
      [
        {
          id: "e",
          name: "Vásár",
          type: "event",
          destinationUrl: null,
          createdAt: "2026-11-01T10:00:00Z",
          scanCount: 3,
          isActive: true,
          campaignId: "c",
        },
        {
          id: "f",
          name: "Pult",
          type: "feedback",
          destinationUrl: null,
          createdAt: "2026-11-01T10:00:00Z",
          scanCount: 1,
          isActive: true,
          campaignId: "c",
        },
      ],
      new Map(),
    );
    expect(event.destinationUrl).toBe("Eseményoldal");
    expect(feedback.destinationUrl).toBe("Visszajelzési űrlap");
  });
});

describe("renderCampaignReport", () => {
  const base: CampaignReport = {
    campaignName: "Karácsonyi akció – őszi űrlap",
    generatedAt: NOW,
    totalQrCodes: 2,
    totalScans: 12,
    rows: [
      {
        name: "Szórólap – Győr",
        destinationUrl: "https://pelda.hu/akcio?utm_content=flyer",
        scanCount: 12,
        createdAt: "2026-11-01T10:00:00Z",
      },
      {
        name: "Kirakat – Pécs",
        destinationUrl: "https://pelda.hu/akcio",
        scanCount: 0,
        createdAt: "2026-11-02T10:00:00Z",
      },
    ],
  };

  it("renders a one-page A4 PDF with the Geist font embedded", async () => {
    const pdf = await renderCampaignReport(base);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pageCount(pdf)).toBe(1);
    expect(pdf.toString("latin1")).toMatch(/Geist/);
    expect(pdf.toString("latin1")).toMatch(/MediaBox \[0 0 595\.2\d* 841\.8\d*\]/); // A4
  });

  it("renders an empty campaign", async () => {
    const pdf = await renderCampaignReport({ ...base, totalQrCodes: 0, totalScans: 0, rows: [] });
    expect(pageCount(pdf)).toBe(1);
  });

  it("paginates long reports with long URLs", async () => {
    const rows = Array.from({ length: 80 }, (_, i) => ({
      name: `Kihelyezés ${i + 1} – Hősök tere, Kőszeg, Szűcs utca`,
      type: "url" as const,
      destinationUrl: `https://pelda.hu/nagyon-hosszu-kampany-utvonal-${"x".repeat(80)}?ref=print&utm_source=qr&utm_medium=print&utm_campaign=karacsonyi-akcio&utm_content=placement-${i + 1}`,
      scanCount: 1000 - i,
      createdAt: "2026-11-01T10:00:00Z",
    }));
    const pdf = await renderCampaignReport({ ...base, totalQrCodes: 80, totalScans: 76840, rows });
    expect(pageCount(pdf)).toBeGreaterThan(2);
  });
});
