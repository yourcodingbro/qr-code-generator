import { beforeEach, describe, expect, it, vi } from "vitest";

type Call = { table: string; op: string; values?: unknown; filters: string[] };
const calls: Call[] = [];
let results: { data: unknown; error: { code: string } | null }[] = [];
const USER = "11111111-1111-4111-8111-111111111111";

function builder(table: string) {
  const call: Call = { table, op: "select", filters: [] };
  calls.push(call);
  const q = {
    select: () => q,
    insert: (values: unknown) => Object.assign(call, { op: "insert", values }) && q,
    update: (values: unknown) => Object.assign(call, { op: "update", values }) && q,
    eq: (c: string, v: unknown) => (call.filters.push(`${c}=${v}`), q),
    is: (c: string, v: unknown) => (call.filters.push(`${c} is ${v}`), q),
    single: () => q,
    maybeSingle: () => q,
    then: (resolve: (r: unknown) => void) => resolve(results.shift()),
  };
  return q;
}

vi.mock("@/features/auth/queries", () => ({ requireUser: async () => ({ id: USER }) }));
vi.mock("@/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ from: (t: string) => builder(t) }),
}));
vi.mock("@/config/env", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_QR_BASE_URL: "https://qr.example.com" }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { createQrCode, updateQrCode } from "@/features/qr-codes/actions/qr-code-actions";
import { DEFAULT_QR_STYLE } from "@/lib/qr/qr-style";

const QID = "6f1f2b1e-0c6a-4c8e-9a51-0e0b1c2d3e4f";
const COVER = `${USER}/22222222-2222-4222-8222-222222222222.webp`;
const EVENT_FORM = {
  title: "Karácsonyi vásár",
  description: "Forralt bor",
  start: "2026-12-24T18:00",
  end: "2026-12-24T20:00",
  timeZone: "Europe/Budapest",
  venue: "Vörösmarty tér",
  onlineUrl: "",
  coverImagePath: COVER,
};
const base = { name: "Vásár", slug: "AbCdEfGh12", style: DEFAULT_QR_STYLE, campaignId: "" };

beforeEach(() => {
  calls.length = 0;
  results = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("createQrCode for Event and Feedback codes", () => {
  it("stores the event as content (UTC instants), without a destination", async () => {
    results = [{ data: { id: QID }, error: null }];
    expect(await createQrCode({ ...base, type: "event", event: EVENT_FORM })).toEqual({
      ok: true,
      data: { id: QID },
    });
    expect(calls[0].values).toMatchObject({
      type: "event",
      destination_url: null,
      content: {
        title: "Karácsonyi vásár",
        startsAt: "2026-12-24T17:00:00.000Z",
        endsAt: "2026-12-24T19:00:00.000Z",
        timeZone: "Europe/Budapest",
        onlineUrl: null,
        coverImagePath: COVER,
      },
    });
  });

  it("stores the feedback form settings", async () => {
    results = [{ data: { id: QID }, error: null }];
    const feedback = { title: "Milyen volt?", prompt: "", confirmationMessage: "Köszönjük!" };
    await createQrCode({ ...base, type: "feedback", feedback });
    expect(calls[0].values).toMatchObject({
      type: "feedback",
      destination_url: null,
      content: feedback,
    });
  });

  it("keeps creating URL codes as before (no type means Dynamic URL)", async () => {
    results = [{ data: { id: QID }, error: null }];
    await createQrCode({ ...base, destinationUrl: "https://pelda.hu/akcio" });
    expect(calls[0].values).toMatchObject({
      type: "url",
      destination_url: "https://pelda.hu/akcio",
      content: null,
    });
  });

  it("rejects a cover image from another user's folder", async () => {
    const foreign =
      "33333333-3333-4333-8333-333333333333/22222222-2222-4222-8222-222222222222.webp";
    const result = await createQrCode({
      ...base,
      type: "event",
      event: { ...EVENT_FORM, coverImagePath: foreign },
    });
    expect(result.ok).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("validates the event times", async () => {
    const result = await createQrCode({
      ...base,
      type: "event",
      event: { ...EVENT_FORM, end: "2026-12-24T17:00" },
    });
    expect(result).toMatchObject({ ok: false, fieldErrors: { event: expect.any(String) } });
    expect(calls).toHaveLength(0);
  });
});

describe("updateQrCode for Event and Feedback codes", () => {
  it("replaces the event content, only on an Event code", async () => {
    results = [{ data: [{ id: QID }], error: null }];
    await updateQrCode(QID, { event: { ...EVENT_FORM, title: "Áthelyezve" } });
    expect(calls[0]).toMatchObject({
      op: "update",
      values: { content: expect.objectContaining({ title: "Áthelyezve" }) },
      filters: [`id=${QID}`, "type=event"],
    });
  });

  it("replaces the feedback settings, only on a Feedback code", async () => {
    results = [{ data: [{ id: QID }], error: null }];
    const feedback = { title: "Új cím", prompt: "Kérdés", confirmationMessage: "Kösz!" };
    await updateQrCode(QID, { feedback, name: "Pult" });
    expect(calls[0]).toMatchObject({
      values: { name: "Pult", content: feedback },
      filters: [`id=${QID}`, "type=feedback"],
    });
  });

  it("refuses settings of two types at once and invalid feedback settings", async () => {
    expect(
      (
        await updateQrCode(QID, {
          destinationUrl: "https://pelda.hu",
          feedback: { title: "x", prompt: "", confirmationMessage: "y" },
        })
      ).ok,
    ).toBe(false);
    expect(
      (await updateQrCode(QID, { feedback: { title: "", prompt: "", confirmationMessage: "" } }))
        .ok,
    ).toBe(false);
    expect(calls).toHaveLength(0);
  });
});
