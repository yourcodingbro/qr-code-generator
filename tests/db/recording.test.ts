import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { asRole, botScan, createQr, createTestDb, createUser, hash, humanScan } from "./db-helpers";

let db: PGlite;
let qrA: string;
let qrB: string;

beforeAll(async () => {
  db = await createTestDb();
  const owner = await createUser(db, "owner@example.com");
  qrA = await createQr(db, owner);
  qrB = await createQr(db, owner);
});

afterAll(async () => {
  await db.close();
});

beforeEach(async () => {
  await asRole(db, "service_role");
});

async function visitor(visitorHash: string) {
  const { rows } = await db.query<{
    id: string;
    scan_count: string;
    first_seen_at: string;
    last_seen_at: string;
  }>(
    "select id, scan_count::text, first_seen_at::text, last_seen_at::text from public.qr_visitors where visitor_hash = $1",
    [visitorHash],
  );
  return rows[0];
}

describe("record_human_scan", () => {
  it("creates the visitor with first_seen_at and a human event", async () => {
    const h = hash("human-create");
    const at = "2026-05-01 10:00:00+00";
    const result = await humanScan(db, qrA, h, at);

    const v = await visitor(h);
    expect(v.id).toBe(result.visitor_id);
    expect(v.scan_count).toBe("1");
    expect(v.first_seen_at).toBe("2026-05-01 10:00:00+00");
    expect(v.last_seen_at).toBe("2026-05-01 10:00:00+00");

    const { rows } = await db.query<{ is_bot: boolean; visitor_id: string; country_code: string }>(
      "select is_bot, visitor_id, country_code from public.qr_scan_events where id = $1",
      [result.event_id],
    );
    expect(rows[0]).toEqual({ is_bot: false, visitor_id: result.visitor_id, country_code: "HU" });
  });

  it("increments scan_count by one and updates only last_seen_at on return", async () => {
    const h = hash("human-return");
    await humanScan(db, qrA, h, "2026-05-01 10:00:00+00");
    await humanScan(db, qrA, h, "2026-05-03 12:00:00+00");

    const v = await visitor(h);
    expect(v.scan_count).toBe("2");
    expect(v.first_seen_at).toBe("2026-05-01 10:00:00+00");
    expect(v.last_seen_at).toBe("2026-05-03 12:00:00+00");
  });

  it("counts scan_count globally across QR codes", async () => {
    const h = hash("human-global");
    await humanScan(db, qrA, h);
    await humanScan(db, qrB, h);
    expect((await visitor(h)).scan_count).toBe("2");
  });

  it("never creates duplicate visitors or loses increments under concurrent calls", async () => {
    const h = hash("human-concurrent");
    const n = 25;
    const results = await Promise.all(Array.from({ length: n }, () => humanScan(db, qrA, h)));

    expect(new Set(results.map((r) => r.visitor_id)).size).toBe(1);
    const { rows } = await db.query<{ visitors: string; events: string }>(
      `select (select count(*) from public.qr_visitors where visitor_hash = $1)::text as visitors,
              (select count(*) from public.qr_scan_events where visitor_id = $2)::text as events`,
      [h, results[0].visitor_id],
    );
    expect(rows[0]).toEqual({ visitors: "1", events: String(n) });
    expect((await visitor(h)).scan_count).toBe(String(n));
  });
});

describe("record_bot_scan", () => {
  it("stores a bot event with is_bot = true and visitor_id = null", async () => {
    const eventId = await botScan(db, qrA);
    const { rows } = await db.query<{
      is_bot: boolean;
      visitor_id: string | null;
      browser: string;
    }>("select is_bot, visitor_id, browser from public.qr_scan_events where id = $1", [eventId]);
    expect(rows[0]).toEqual({ is_bot: true, visitor_id: null, browser: "Googlebot" });
  });

  it("does not create or update visitors", async () => {
    const before = await db.query<{ c: string; s: string }>(
      "select count(*)::text as c, coalesce(sum(scan_count), 0)::text as s from public.qr_visitors",
    );
    await botScan(db, qrA);
    await botScan(db, qrB);
    const after = await db.query<{ c: string; s: string }>(
      "select count(*)::text as c, coalesce(sum(scan_count), 0)::text as s from public.qr_visitors",
    );
    expect(after.rows[0]).toEqual(before.rows[0]);
  });
});

describe("constraints", () => {
  beforeEach(async () => {
    await asRole(db, "postgres");
  });

  it("rejects a human event without a visitor", async () => {
    await expect(
      db.query(
        "insert into public.qr_scan_events (qr_code_id, is_bot, visitor_id) values ($1, false, null)",
        [qrA],
      ),
    ).rejects.toThrow(/qr_scan_events_bot_visitor_consistency/);
  });

  it("rejects a bot event with a visitor", async () => {
    const { visitor_id } = await humanScan(db, qrA, hash("constraint-visitor"));
    await expect(
      db.query(
        "insert into public.qr_scan_events (qr_code_id, is_bot, visitor_id) values ($1, true, $2)",
        [qrA, visitor_id],
      ),
    ).rejects.toThrow(/qr_scan_events_bot_visitor_consistency/);
  });

  it("rejects invalid slugs and non-http destinations", async () => {
    const owner = await createUser(db, "c@example.com");
    await expect(
      db.query(
        "insert into public.qr_codes (user_id, name, slug, destination_url) values ($1, 'x', 'short', 'https://a.hu')",
        [owner],
      ),
    ).rejects.toThrow(/qr_codes_slug_format/);
    await expect(
      db.query(
        "insert into public.qr_codes (user_id, name, slug, destination_url) values ($1, 'x', 'AAAAAAAAAA', 'javascript:alert(1)')",
        [owner],
      ),
    ).rejects.toThrow(/qr_codes_destination_protocol/);
  });

  it("enforces unique slugs", async () => {
    const owner = await createUser(db, "u@example.com");
    const insert = () =>
      db.query(
        "insert into public.qr_codes (user_id, name, slug, destination_url) values ($1, 'x', 'DupDupDup1', 'https://a.hu')",
        [owner],
      );
    await insert();
    await expect(insert()).rejects.toThrow(/qr_codes_slug_key/);
  });

  it("keeps the slug immutable", async () => {
    await expect(
      db.query("update public.qr_codes set slug = 'ZZZZZZZZZZ' where id = $1", [qrA]),
    ).rejects.toThrow(/immutable/);
  });

  it("rejects negative scan_count", async () => {
    await expect(
      db.query("insert into public.qr_visitors (visitor_hash, scan_count) values ($1, -1)", [
        hash("neg"),
      ]),
    ).rejects.toThrow(/qr_visitors_scan_count_non_negative/);
  });
});

describe("recording privileges", () => {
  it("anon and authenticated cannot call the recording functions", async () => {
    for (const role of ["anon", "authenticated"] as const) {
      await asRole(db, role);
      await expect(humanScan(db, qrA, hash(`priv-${role}`))).rejects.toThrow(/permission denied/);
      await expect(botScan(db, qrA)).rejects.toThrow(/permission denied/);
    }
  });
});

describe("qr_codes.style", () => {
  it("lets owners store a style object on insert and explicitly update it", async () => {
    const owner = await createUser(db, "style@example.com");
    await asRole(db, "authenticated", owner);
    const style = { dotStyle: "dots", eyeFrameStyle: "dot", eyeInnerStyle: "square" };
    const { rows } = await db.query<{ id: string; style: unknown }>(
      `insert into public.qr_codes (user_id, name, slug, destination_url, style)
       values ($1, 'Styled', 'StyleTest1', 'https://a.hu', $2) returning id, style`,
      [owner, JSON.stringify(style)],
    );
    expect(rows[0].style).toEqual(style);
    const upd = await db.query(
      "update public.qr_codes set style = '{\"margin\": 6}' where id = $1",
      [rows[0].id],
    );
    expect(upd.affectedRows).toBe(1);
    // Another user can neither see nor restyle it.
    const other = await createUser(db, "style-other@example.com");
    await asRole(db, "authenticated", other);
    const foreign = await db.query("update public.qr_codes set style = '{}' where id = $1", [
      rows[0].id,
    ]);
    expect(foreign.affectedRows).toBe(0);
  });

  it("rejects non-object styles and keeps NULL for existing codes", async () => {
    await asRole(db, "postgres");
    const owner = await createUser(db, "style2@example.com");
    await expect(
      db.query(
        `insert into public.qr_codes (user_id, name, slug, destination_url, style)
         values ($1, 'x', 'StyleTest2', 'https://a.hu', '"square"')`,
        [owner],
      ),
    ).rejects.toThrow(/qr_codes_style_object/);
    const { rows } = await db.query<{ style: unknown }>(
      "select style from public.qr_codes where id = $1",
      [qrA],
    );
    expect(rows[0].style).toBeNull();
  });
});
