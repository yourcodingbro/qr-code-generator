import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  asRole,
  botScan,
  budapestDayStart,
  createQr,
  createTestDb,
  createUser,
  hash,
  humanScan,
  ts,
} from "./db-helpers";

let db: PGlite;
let owner: string;
let stranger: string;

beforeAll(async () => {
  db = await createTestDb();
  owner = await createUser(db, "owner@example.com");
  stranger = await createUser(db, "stranger@example.com");
});

afterAll(async () => {
  await db.close();
});

/** Timestamp `hours` after the start of the Budapest day `offset` days from today. */
async function at(offset: number, hours = 12): Promise<string> {
  return ts(db, `${budapestDayStart(offset)} + interval '${hours} hours'`);
}

async function series(qrId: string, days: number, metric: string) {
  await asRole(db, "authenticated", owner);
  const { rows } = await db.query<{ day: string; value: string }>(
    "select day::text, value::text from public.get_qr_daily_series($1, $2, $3)",
    [qrId, days, metric],
  );
  return rows.map((r) => ({ day: r.day, value: Number(r.value) }));
}

async function summary(qrId: string) {
  await asRole(db, "authenticated", owner);
  const { rows } = await db.query<Record<string, string>>(
    `select total_openings::text, unique_visitors::text, today_unique_visitors::text,
            returning_visitors::text from public.get_qr_summary($1)`,
    [qrId],
  );
  return Object.fromEntries(Object.entries(rows[0]).map(([k, v]) => [k, Number(v)]));
}

async function seed(fn: () => Promise<void>) {
  await asRole(db, "postgres");
  await fn();
}

describe("daily unique visitors", () => {
  it("counts each visitor once per Budapest day and fills gaps with zero", async () => {
    const qr = await createQr(db, owner);
    const [A, B, C] = [hash("du-A"), hash("du-B"), hash("du-C")];
    await seed(async () => {
      // "Monday" = 2 days ago: A x4, B x1 -> 2
      for (let i = 0; i < 4; i++) await humanScan(db, qr, A, await at(-2, 8 + i));
      await humanScan(db, qr, B, await at(-2, 15));
      // "Tuesday" = yesterday: A x3, C x1 -> 2
      for (let i = 0; i < 3; i++) await humanScan(db, qr, A, await at(-1, 9 + i));
      await humanScan(db, qr, C, await at(-1, 20));
      // Bots never count.
      await botScan(db, qr, await at(-1, 10));
      await botScan(db, qr, await at(0, 1));
    });

    const s = await series(qr, 7, "daily_unique");
    expect(s).toHaveLength(7);
    expect(s.map((p) => p.value)).toEqual([0, 0, 0, 0, 2, 2, 0]);
  });

  it("buckets by Europe/Budapest calendar date, not UTC", async () => {
    const qr = await createQr(db, owner);
    await seed(async () => {
      // One second before Budapest midnight -> yesterday; at midnight -> today.
      await humanScan(
        db,
        qr,
        hash("tz-A"),
        await ts(db, `${budapestDayStart(0)} - interval '1 second'`),
      );
      await humanScan(db, qr, hash("tz-B"), await ts(db, budapestDayStart(0)));
    });
    const s = await series(qr, 7, "daily_unique");
    expect(s.slice(-2).map((p) => p.value)).toEqual([1, 1]);

    const { rows } = await db.query<{ today: string }>(
      "select ((now() at time zone 'Europe/Budapest')::date)::text as today",
    );
    expect(s[s.length - 1].day).toBe(rows[0].today);
  });

  it("supports 7 and 30 day ranges and rejects others", async () => {
    const qr = await createQr(db, owner);
    await seed(async () => {
      await humanScan(db, qr, hash("range-A"), await at(-20));
      await humanScan(db, qr, hash("range-B"), await at(-40));
    });
    const s7 = await series(qr, 7, "daily_unique");
    const s30 = await series(qr, 30, "daily_unique");
    expect(s7).toHaveLength(7);
    expect(s30).toHaveLength(30);
    expect(s7.reduce((a, p) => a + p.value, 0)).toBe(0);
    expect(s30.reduce((a, p) => a + p.value, 0)).toBe(1);
    await expect(series(qr, 14, "daily_unique")).rejects.toThrow(/invalid range/);
    await expect(series(qr, 7, "bogus")).rejects.toThrow(/invalid metric/);
  });
});

describe("new visitors", () => {
  it("counts each visitor once on the date of their first opening of this QR code", async () => {
    const qr = await createQr(db, owner);
    const other = await createQr(db, owner);
    const [A, B, C, D] = ["nv-A", "nv-B", "nv-C", "nv-D"].map(hash);
    await seed(async () => {
      // D was seen on another QR code long before; still new for this one.
      await humanScan(db, other, D, await at(-10));
      // Monday (-3): A, B first time -> 2
      await humanScan(db, qr, A, await at(-3, 9));
      await humanScan(db, qr, B, await at(-3, 10));
      // Tuesday (-2): A returns, C first -> 1
      await humanScan(db, qr, A, await at(-2, 9));
      await humanScan(db, qr, C, await at(-2, 11));
      // Wednesday (-1): A, B return, D first -> 1
      await humanScan(db, qr, A, await at(-1, 9));
      await humanScan(db, qr, B, await at(-1, 10));
      await humanScan(db, qr, D, await at(-1, 11));
      await botScan(db, qr, await at(-1, 12));
    });

    const s = await series(qr, 7, "new");
    expect(s.map((p) => p.value)).toEqual([0, 0, 0, 2, 1, 1, 0]);
  });

  it("does not count a visitor first seen before the range as new inside it", async () => {
    const qr = await createQr(db, owner);
    await seed(async () => {
      await humanScan(db, qr, hash("old-A"), await at(-12));
      await humanScan(db, qr, hash("old-A"), await at(-1));
    });
    const s = await series(qr, 7, "new");
    expect(s.reduce((a, p) => a + p.value, 0)).toBe(0);
    const daily = await series(qr, 7, "daily_unique");
    expect(daily.reduce((a, p) => a + p.value, 0)).toBe(1);
  });
});

describe("summary, visitor list and history", () => {
  it("excludes bots from every human metric", async () => {
    const qr = await createQr(db, owner);
    await seed(async () => {
      await humanScan(db, qr, hash("sum-A"), await at(-2));
      await humanScan(db, qr, hash("sum-A"), await at(0, 0.5));
      await humanScan(db, qr, hash("sum-B"), await at(0, 1));
      for (let i = 0; i < 5; i++) await botScan(db, qr, await at(0, 2));
    });

    expect(await summary(qr)).toEqual({
      total_openings: 3,
      unique_visitors: 2,
      today_unique_visitors: 2,
      returning_visitors: 1,
    });

    // Bot events are still preserved.
    await asRole(db, "postgres");
    const { rows } = await db.query<{ c: string }>(
      "select count(*)::text as c from public.qr_scan_events where qr_code_id = $1 and is_bot",
      [qr],
    );
    expect(rows[0].c).toBe("5");
  });

  it("returns zeros for a QR code without events", async () => {
    const qr = await createQr(db, owner);
    expect(await summary(qr)).toEqual({
      total_openings: 0,
      unique_visitors: 0,
      today_unique_visitors: 0,
      returning_visitors: 0,
    });
  });

  it("lists visitors with QR-specific counts, latest metadata and pagination", async () => {
    const qr = await createQr(db, owner);
    const other = await createQr(db, owner);
    await seed(async () => {
      await humanScan(db, other, hash("list-A")); // global scan_count only
      await humanScan(db, qr, hash("list-A"), await at(-3));
      await humanScan(db, qr, hash("list-A"), await at(-1));
      await humanScan(db, qr, hash("list-B"), await at(-2));
      await db.query(
        `select public.record_human_scan(p_qr_code_id => $1, p_visitor_hash => $2,
           p_scanned_at => $3::timestamptz, p_country_code => 'AT', p_device_type => 'desktop',
           p_operating_system => 'Windows')`,
        [qr, hash("list-A"), await at(0, 1)],
      );
      await botScan(db, qr);
    });

    await asRole(db, "authenticated", owner);
    const { rows } = await db.query<{
      visitor_key: string;
      opening_count: string;
      country_code: string;
      device_type: string;
      operating_system: string;
      total_count: string;
    }>("select *, opening_count::text, total_count::text from public.get_qr_visitors($1, 1, 0)", [
      qr,
    ]);

    expect(rows).toHaveLength(1);
    expect(rows[0].visitor_key).toMatch(/^[a-f0-9]{32}$/);
    expect(rows[0]).toMatchObject({
      opening_count: "3", // not the global scan_count (4)
      country_code: "AT",
      device_type: "desktop",
      operating_system: "Windows",
      total_count: "2",
    });

    const page2 = await db.query<{ opening_count: string }>(
      "select opening_count::text from public.get_qr_visitors($1, 1, 1)",
      [qr],
    );
    expect(page2.rows).toEqual([{ opening_count: "1" }]);

    const history = await db.query<{ scanned_at: string; country_code: string }>(
      "select scanned_at::text, country_code from public.get_qr_visitor_history($1, $2)",
      [qr, rows[0].visitor_key],
    );
    expect(history.rows).toHaveLength(3);
    expect(history.rows[0].country_code).toBe("AT"); // newest first
    expect(history.rows[0].scanned_at > history.rows[1].scanned_at).toBe(true);
  });
});

describe("ownership and RLS", () => {
  it("hides other users' QR codes and events", async () => {
    const qr = await createQr(db, owner);
    await seed(async () => {
      await humanScan(db, qr, hash("rls-A"));
    });

    await asRole(db, "authenticated", stranger);
    expect((await db.query("select * from public.qr_codes where id = $1", [qr])).rows).toHaveLength(
      0,
    );
    expect(
      (await db.query("select * from public.qr_scan_events where qr_code_id = $1", [qr])).rows,
    ).toHaveLength(0);
    await expect(db.query("select * from public.qr_visitors")).rejects.toThrow(/permission denied/);

    const upd = await db.query(
      "update public.qr_codes set destination_url = 'https://evil.example' where id = $1",
      [qr],
    );
    expect(upd.affectedRows).toBe(0);

    for (const sql of [
      "select * from public.get_qr_summary($1)",
      "select * from public.get_qr_daily_series($1, 7, 'daily_unique')",
      "select * from public.get_qr_visitors($1)",
      "select * from public.get_qr_visitor_history($1, repeat('a', 32))",
    ]) {
      await expect(db.query(sql, [qr])).rejects.toThrow(/qr code not found/);
    }
  });

  it("lets owners read and update their own QR codes but not the slug or owner", async () => {
    const qr = await createQr(db, owner);
    await asRole(db, "authenticated", owner);
    expect(
      (await db.query("select id from public.qr_codes where id = $1", [qr])).rows,
    ).toHaveLength(1);
    const upd = await db.query(
      "update public.qr_codes set destination_url = 'https://yourcodingbro.com/offer', is_active = false where id = $1",
      [qr],
    );
    expect(upd.affectedRows).toBe(1);
    await expect(
      db.query("update public.qr_codes set slug = 'AAAAAAAAAA' where id = $1", [qr]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.query("update public.qr_codes set user_id = $2 where id = $1", [qr, stranger]),
    ).rejects.toThrow(/permission denied/);
  });

  it("prevents creating QR codes for another user", async () => {
    await asRole(db, "authenticated", owner);
    await expect(
      db.query(
        "insert into public.qr_codes (user_id, name, slug, destination_url) values ($1, 'x', 'Abcdefghij', 'https://a.hu')",
        [stranger],
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("gives anon no access to any table", async () => {
    await asRole(db, "anon");
    for (const table of ["qr_codes", "qr_visitors", "qr_scan_events"]) {
      await expect(db.query(`select * from public.${table}`)).rejects.toThrow(/permission denied/);
    }
    await expect(
      db.query("select * from public.get_qr_summary(gen_random_uuid())"),
    ).rejects.toThrow(/permission denied/);
  });
});
