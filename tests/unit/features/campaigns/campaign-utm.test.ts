import { beforeEach, describe, expect, it, vi } from "vitest";

type Call = { table: string; op: string; values?: unknown; filters: string[] };
const calls: Call[] = [];
// Results handed out in order, one per awaited query.
let results: { data: unknown; error: { code: string } | null }[] = [];

function builder(table: string) {
  const call: Call = { table, op: "select", filters: [] };
  calls.push(call);
  const q = {
    select: () => q,
    update: (values: unknown) => Object.assign(call, { op: "update", values }) && q,
    insert: (values: unknown) => Object.assign(call, { op: "insert", values }) && q,
    single: () => q,
    eq: (c: string, v: unknown) => (call.filters.push(`${c}=${v}`), q),
    is: (c: string, v: unknown) => (call.filters.push(`${c} is ${v}`), q),
    or: (f: string) => (call.filters.push(`or(${f})`), q),
    maybeSingle: () => q,
    then: (resolve: (r: unknown) => void) => resolve(results.shift()),
  };
  return q;
}

vi.mock("@/features/auth/queries", () => ({ requireUser: async () => ({ id: "u1" }) }));
vi.mock("@/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ from: (t: string) => builder(t) }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/config/env", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_QR_BASE_URL: "https://qr.example.com" }),
}));

import { assignQrToCampaign, removeQrFromCampaign } from "@/features/campaigns/actions";
import { createQrCode, updateQrCode } from "@/features/qr-codes/actions/qr-code-actions";
import { NEW_QR_UTM } from "@/features/qr-codes/dynamic-url/prefill";
import { campaignPrefill, duplicatePrefill } from "@/features/qr-codes/prefill";
import { DEFAULT_QR_STYLE } from "@/lib/qr/qr-style";
import { campaignUtmValue } from "@/features/qr-codes/dynamic-url/lib/utm";

const CID = "6f1f2b1e-0c6a-4c8e-9a51-0e0b1c2d3e4f";
const QID = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  calls.length = 0;
  results = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("UTM defaults", () => {
  it("kebab-cases campaign names", () => {
    expect(campaignUtmValue("Karácsonyi akció 2026")).toBe("karacsonyi-akcio-2026");
    expect(campaignUtmValue("  Őszi / Űrlap – #1 ")).toBe("oszi-urlap-1");
    expect(campaignUtmValue("!!!")).toBeNull();
  });

  it("starts new codes with utm_medium=qr and campaign codes with the kebab name", () => {
    expect(NEW_QR_UTM).toMatchObject({ utm_medium: "qr", utm_campaign: "" });
    expect(
      campaignPrefill({ id: CID, name: "Karácsonyi akció 2026", default_destination_url: null })
        .utm,
    ).toMatchObject({ utm_medium: "qr", utm_campaign: "karacsonyi-akcio-2026" });
  });

  it("keeps a duplicated code's configured (or cleared) utm_medium", () => {
    const base = {
      id: QID,
      user_id: "u",
      name: "A",
      slug: "AbCdEfGh12",
      type: "url",
      content: null,
      destination_url: "https://pelda.hu/",
      is_active: true,
      style: null,
      created_at: "",
      updated_at: "",
      campaign_id: null,
      utm_source: null,
      utm_campaign: null,
      utm_content: null,
      utm_term: null,
    };
    expect(duplicatePrefill({ ...base, utm_medium: "print" }).utm.utm_medium).toBe("print");
    expect(duplicatePrefill({ ...base, utm_medium: null }).utm.utm_medium).toBe("");
  });
});

describe("assignQrToCampaign", () => {
  it("assigns only an unassigned code, setting utm_campaign in the same atomic update", async () => {
    results = [
      { data: { name: "Karácsonyi akció 2026" }, error: null },
      { data: [{ id: QID }], error: null },
    ];
    expect(await assignQrToCampaign(CID, QID)).toEqual({ ok: true, data: undefined });
    expect(calls.filter((c) => c.op === "update")).toHaveLength(1);
    expect(calls[1]).toEqual({
      table: "qr_codes",
      op: "update",
      values: { campaign_id: CID, utm_campaign: "karacsonyi-akcio-2026" },
      filters: [`id=${QID}`, "campaign_id is null"],
    });
  });

  it("rejects a code that is already in a campaign, without changing it", async () => {
    results = [
      { data: { name: "Tavasz" }, error: null },
      { data: [], error: null }, // "campaign_id is null" did not match
      { data: { id: QID }, error: null }, // the code exists (and is the user's)
    ];
    expect(await assignQrToCampaign(CID, QID)).toEqual({
      ok: false,
      error:
        "Ez a QR-kód már egy kampányhoz tartozik. Áthelyezéshez előbb vedd ki a jelenlegi kampányából.",
    });
    expect(calls.filter((c) => c.op === "update")).toHaveLength(1);
  });

  it("reports another account's (or unknown) code as not found", async () => {
    results = [
      { data: { name: "Tavasz" }, error: null },
      { data: [], error: null },
      { data: null, error: null },
    ];
    expect(await assignQrToCampaign(CID, QID)).toEqual({
      ok: false,
      error: "A QR-kód nem található.",
    });
  });

  it("refuses a campaign the user cannot see", async () => {
    results = [{ data: null, error: null }];
    expect(await assignQrToCampaign(CID, QID)).toEqual({
      ok: false,
      error: "A kampány nem található.",
    });
    expect(calls.filter((c) => c.op === "update")).toHaveLength(0);
  });
});

describe("removeQrFromCampaign (regression: utm_campaign must be cleared)", () => {
  it("clears campaign_id and utm_campaign in one update, scoped to that campaign", async () => {
    results = [{ data: [{ id: QID }], error: null }];
    expect(await removeQrFromCampaign(CID, QID)).toEqual({ ok: true, data: undefined });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual({
      table: "qr_codes",
      op: "update",
      values: { campaign_id: null, utm_campaign: null },
      filters: [`id=${QID}`, `campaign_id=${CID}`],
    });
  });
});

describe("createQrCode in a campaign", () => {
  const input = {
    name: "Szórólap",
    destinationUrl: "https://pelda.hu/akcio",
    slug: "AbCdEfGh12",
    style: DEFAULT_QR_STYLE,
    campaignId: CID,
    utm: { utm_source: "qr", utm_medium: "qr", utm_campaign: "kezzel-irt" },
  };

  it("stores the campaign's kebab-case utm_campaign, whatever the form sent", async () => {
    results = [
      { data: { name: "Karácsonyi akció 2026" }, error: null },
      { data: { id: QID }, error: null },
    ];
    expect(await createQrCode(input)).toEqual({ ok: true, data: { id: QID } });
    expect(calls[1]).toMatchObject({
      table: "qr_codes",
      op: "insert",
      values: {
        campaign_id: CID,
        utm_source: "qr",
        utm_medium: "qr",
        utm_campaign: "karacsonyi-akcio-2026",
      },
    });
  });

  it("refuses a campaign the user cannot see", async () => {
    results = [{ data: null, error: null }];
    expect((await createQrCode(input)).ok).toBe(false);
    expect(calls.filter((c) => c.op === "insert")).toHaveLength(0);
  });
});

describe("updateQrCode and campaign codes", () => {
  it("only lets a standalone code change utm_campaign", async () => {
    results = [{ data: [{ id: QID }], error: null }];
    await updateQrCode(QID, { utm: { utm_campaign: "uj" } });
    expect(calls[0].filters).toEqual([`id=${QID}`, "campaign_id is null", "type=url"]);
  });

  it("explains the lock when the code is in a campaign", async () => {
    results = [
      { data: [], error: null },
      { data: { id: QID }, error: null },
    ];
    expect(await updateQrCode(QID, { utm: { utm_campaign: "uj" } })).toEqual({
      ok: false,
      error:
        "A kampányban lévő QR-kód utm_campaign értéke a kampány nevéből jön, és nem írható át.",
    });
  });

  it("does not restrict other edits of a campaign code", async () => {
    results = [{ data: [{ id: QID }], error: null }];
    await updateQrCode(QID, { name: "Új", utm: { utm_content: "flyer" } });
    // UTM settings belong to Dynamic URL codes only.
    expect(calls[0].filters).toEqual([`id=${QID}`, "type=url"]);
  });
});
