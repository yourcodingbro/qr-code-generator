import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
vi.mock("@/supabase/server", () => ({ createSupabaseServerClient: async () => ({ rpc }) }));
let page: unknown;
vi.mock("@/features/qr-codes/queries/public-page", () => ({ getPublicQrPage: async () => page }));
vi.mock("@/config/env", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_QR_BASE_URL: "https://qr.yourcodingbro.com" }),
}));

import { GET } from "@/app/events/[slug]/calendar.ics/route";
import { submitFeedback } from "@/features/qr-codes/feedback/actions";

const KEY = "0b7f2d5e-3c1a-4e8b-9f6d-2a4c6e8f0a1b";

beforeEach(() => {
  rpc.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("submitFeedback", () => {
  it("sends a valid rating with a trimmed (or no) comment", async () => {
    rpc.mockResolvedValue({ data: "ok", error: null });
    expect(
      await submitFeedback({
        slug: "AbCdEfGh12",
        rating: 4,
        comment: "  Jó volt  ",
        submissionKey: KEY,
      }),
    ).toEqual({ ok: true, data: undefined });
    expect(rpc).toHaveBeenCalledWith("submit_feedback", {
      p_slug: "AbCdEfGh12",
      p_rating: 4,
      p_comment: "Jó volt",
      p_submission_key: KEY,
    });
    await submitFeedback({ slug: "AbCdEfGh12", rating: 5, comment: "", submissionKey: KEY });
    expect(rpc.mock.calls[1][1].p_comment).toBeNull();
  });

  it("rejects invalid input before reaching the database", async () => {
    for (const input of [
      { slug: "AbCdEfGh12", rating: 0, submissionKey: KEY },
      { slug: "AbCdEfGh12", rating: 6, submissionKey: KEY },
      { slug: "AbCdEfGh12", rating: 3.5, submissionKey: KEY },
      { slug: "AbCdEfGh12", rating: 3, comment: "x".repeat(1001), submissionKey: KEY },
      { slug: "nope", rating: 3, submissionKey: KEY },
      { slug: "AbCdEfGh12", rating: 3, submissionKey: "not-a-uuid" },
    ]) {
      expect((await submitFeedback(input)).ok).toBe(false);
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("explains a switched-off form and hides database errors", async () => {
    rpc.mockResolvedValueOnce({ data: "not_found", error: null });
    expect(await submitFeedback({ slug: "AbCdEfGh12", rating: 3, submissionKey: KEY })).toEqual({
      ok: false,
      error: "Ez az űrlap jelenleg nem fogad visszajelzést.",
    });
    rpc.mockResolvedValueOnce({ data: null, error: { code: "XX000" } });
    expect(await submitFeedback({ slug: "AbCdEfGh12", rating: 3, submissionKey: KEY })).toEqual({
      ok: false,
      error: "A beküldés nem sikerült. Kérjük, próbáld újra.",
    });
  });
});

describe("GET /e/[slug]/calendar.ics", () => {
  const ctx = { params: Promise.resolve({ slug: "AbCdEfGh12" }) };

  it("downloads the saved event as an .ics attachment", async () => {
    page = {
      status: "ok",
      type: "event",
      id: "6f1f2b1e-0c6a-4c8e-9a51-0e0b1c2d3e4f",
      updatedAt: "2026-11-29T10:00:00Z",
      content: {
        title: "Karácsonyi vásár",
        description: null,
        startsAt: "2026-07-01T16:00:00.000Z",
        endsAt: "2026-07-01T18:00:00.000Z",
        timeZone: "Europe/Budapest",
        venue: "Győr",
        onlineUrl: null,
        coverImagePath: null,
      },
    };
    const res = await GET(new Request("http://x"), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
    expect(res.headers.get("content-disposition")).toMatch(
      /^attachment; filename="karacsonyi-vasar\.ics"/,
    );
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.text();
    expect(body).toContain("DTSTART:20260701T160000Z");
    expect(body).toContain("SUMMARY:Karácsonyi vásár");
    expect(body).toContain("URL:https://qr.yourcodingbro.com/events/AbCdEfGh12");
  });

  it("is 410 for a switched-off code and 404 otherwise", async () => {
    page = { status: "inactive" };
    expect((await GET(new Request("http://x"), ctx)).status).toBe(410);
    page = { status: "unavailable" };
    expect((await GET(new Request("http://x"), ctx)).status).toBe(404);
  });
});
