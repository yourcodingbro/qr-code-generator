// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const toastError = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (m: string) => toastError(m), success: vi.fn() } }));

let user: { id: string } | null;
let report: unknown;
vi.mock("@/features/auth/queries", () => ({ getCurrentUser: async () => user }));
vi.mock("@/features/campaigns/report/report-data", () => ({
  getCampaignReport: async () => report,
}));
vi.mock("@/features/campaigns/report/campaign-report-pdf", () => ({
  renderCampaignReport: async () => Buffer.from("%PDF-1.3 test"),
}));

import { GET } from "@/app/(dashboard)/dashboard/campaigns/[id]/export/route";
import { ExportPdfButton } from "@/features/campaigns/components/export-pdf-button";

const ctx = { params: Promise.resolve({ id: "6f1f2b1e-0c6a-4c8e-9a51-0e0b1c2d3e4f" }) };

beforeEach(() => {
  toastError.mockReset();
  user = { id: "u1" };
  report = {
    campaignName: "Karácsonyi akció",
    generatedAt: new Date(),
    totalQrCodes: 0,
    totalScans: 0,
    rows: [],
  };
});

describe("GET /dashboard/campaigns/[id]/export", () => {
  it("returns the PDF as a named attachment", async () => {
    const res = await GET(new Request("http://x"), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toMatch(
      /^attachment; filename="karacsonyi-akcio-qr-riport-\d{4}-\d{2}-\d{2}\.pdf"/,
    );
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("is a 404 for another account's (or unknown) campaign", async () => {
    report = null;
    expect((await GET(new Request("http://x"), ctx)).status).toBe(404);
  });

  it("is a 401 without a session", async () => {
    user = null;
    expect((await GET(new Request("http://x"), ctx)).status).toBe(401);
  });
});

describe("ExportPdfButton", () => {
  it("shows a loading state and downloads with the server's file name", async () => {
    let resolve!: (r: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((r) => (resolve = r))),
    );
    URL.createObjectURL = vi.fn(() => "blob:report");
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<ExportPdfButton campaignId="c1" />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Exportálás PDF-be" }));
    expect(await screen.findByRole("button", { name: /PDF készül/ })).toBeDisabled();

    resolve(
      new Response("%PDF", {
        headers: {
          "Content-Disposition":
            "attachment; filename=\"karacsonyi-akcio-qr-riport-2026-11-28.pdf\"; filename*=UTF-8''karacsonyi-akcio-qr-riport-2026-11-28.pdf",
        },
      }),
    );
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe(
      "karacsonyi-akcio-qr-riport-2026-11-28.pdf",
    );
    expect(screen.getByRole("button", { name: "Exportálás PDF-be" })).toBeEnabled();
    expect(toastError).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("shows a localized error when generation fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 500 })),
    );
    render(<ExportPdfButton campaignId="c1" />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Exportálás PDF-be" }));
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "A PDF elkészítése nem sikerült. Kérjük, próbáld újra.",
      ),
    );
    vi.unstubAllGlobals();
  });
});
