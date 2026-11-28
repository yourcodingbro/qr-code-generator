import { beforeEach, describe, expect, it, vi } from "vitest";

const update = vi.fn();
let result: { data: { id: string }[] | null; error: { code: string } | null };
const query = {
  update: (patch: unknown) => {
    update(patch);
    return query;
  },
  eq: () => query,
  select: async () => result,
};
vi.mock("@/features/auth/queries", () => ({ requireUser: async () => ({ id: "u1" }) }));
vi.mock("@/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ from: () => query }),
}));
vi.mock("@/config/env", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_QR_BASE_URL: "https://qr.example.com" }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { updateQrCode } from "@/features/qr-codes/actions/qr-code-actions";
import { DEFAULT_QR_STYLE } from "@/lib/qr/qr-style";

const ID = "6f1f2b1e-0c6a-4c8e-9a51-0e0b1c2d3e4f";

beforeEach(() => {
  update.mockReset();
  result = { data: [{ id: ID }], error: null };
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("updateQrCode", () => {
  it("writes only the name for a name-only edit", async () => {
    expect(await updateQrCode(ID, { name: "  Új név  " })).toEqual({ ok: true, data: undefined });
    expect(update).toHaveBeenCalledWith({ name: "Új név" });
  });

  it("writes the destination and only the submitted UTM keys (blank clears)", async () => {
    await updateQrCode(ID, {
      destinationUrl: "https://pelda.hu/nyar",
      utm: { utm_medium: "print", utm_source: "" },
    });
    expect(update).toHaveBeenCalledWith({
      destination_url: "https://pelda.hu/nyar",
      utm_medium: "print",
      utm_source: null,
    });
  });

  it("saves a changed appearance together with the name in one update", async () => {
    await updateQrCode(ID, { name: "Új", style: { ...DEFAULT_QR_STYLE, margin: 8 } });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith({ name: "Új", style: { ...DEFAULT_QR_STYLE, margin: 8 } });
  });

  it("rejects fields outside the edit form and invalid styles", async () => {
    for (const extra of [{ slug: "AAAAAAAAAA" }, { style: {} }, { campaignId: null }]) {
      expect((await updateQrCode(ID, { name: "X", ...extra })).ok).toBe(false);
    }
    expect(update).not.toHaveBeenCalled();
  });

  it("validates the name", async () => {
    const res = await updateQrCode(ID, { name: "   " });
    expect(res).toMatchObject({ ok: false, fieldErrors: { name: expect.any(String) } });
    expect(update).not.toHaveBeenCalled();
  });

  it("is a no-op when nothing changed", async () => {
    expect((await updateQrCode(ID, {})).ok).toBe(true);
    expect(update).not.toHaveBeenCalled();
  });

  it("reports another account's (or unknown) code as not found", async () => {
    result = { data: [], error: null }; // RLS: zero rows updated
    expect(await updateQrCode(ID, { name: "X" })).toEqual({
      ok: false,
      error: "A QR-kód nem található.",
    });
  });

  it("returns a localized error when the database rejects the update", async () => {
    result = { data: null, error: { code: "PGRST204" } };
    expect(await updateQrCode(ID, { name: "X" })).toEqual({
      ok: false,
      error: "A módosítások mentése nem sikerült. Kérjük, próbáld újra.",
    });
  });
});
