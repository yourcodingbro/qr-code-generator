import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { asRole, botScan, createQr, createTestDb, createUser, hash, humanScan } from "./db-helpers";

let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
});

afterAll(async () => {
  await db.close();
});

async function setCreatedAt(id: string, iso: string) {
  await asRole(db, "postgres");
  await db.query("update public.qr_codes set created_at = $2 where id = $1", [id, iso]);
}

async function dashboardAs(userId: string) {
  await asRole(db, "authenticated", userId);
  const { rows } = await db.query<{ id: string; scan_count: string }>(
    "select id, scan_count::text from public.get_dashboard_qr_codes()",
  );
  return rows.map((r) => ({ id: r.id, scans: Number(r.scan_count) }));
}

describe("get_dashboard_qr_codes", () => {
  it("ranks by all-time human scans, newest first on ties, excluding bots", async () => {
    const owner = await createUser(db, "dash-owner@example.com");
    const flyer = await createQr(db, owner); // 3 human + 5 bot scans
    const poster = await createQr(db, owner); // 1 human scan
    const sign = await createQr(db, owner); // 1 human scan, newer than poster
    const unused = await createQr(db, owner); // 0 scans
    await setCreatedAt(flyer, "2026-01-01T10:00:00Z");
    await setCreatedAt(poster, "2026-02-01T10:00:00Z");
    await setCreatedAt(sign, "2026-03-01T10:00:00Z");
    await setCreatedAt(unused, "2026-04-01T10:00:00Z");

    await asRole(db, "postgres");
    for (const v of ["a", "b", "a"]) await humanScan(db, flyer, hash(`flyer-${v}`));
    for (let i = 0; i < 5; i++) await botScan(db, flyer);
    await humanScan(db, poster, hash("poster"));
    await humanScan(db, sign, hash("sign"));

    expect(await dashboardAs(owner)).toEqual([
      { id: flyer, scans: 3 },
      { id: sign, scans: 1 },
      { id: poster, scans: 1 },
      { id: unused, scans: 0 },
    ]);
  });

  it("matches the analytics summary's total openings for each code", async () => {
    const owner = await createUser(db, "dash-consistency@example.com");
    const qr = await createQr(db, owner);
    await asRole(db, "postgres");
    await humanScan(db, qr, hash("c-1"));
    await humanScan(db, qr, hash("c-1"));
    await botScan(db, qr);

    const [row] = await dashboardAs(owner);
    const { rows } = await db.query<{ total: string }>(
      "select total_openings::text as total from public.get_qr_summary($1)",
      [qr],
    );
    expect(row.scans).toBe(Number(rows[0].total));
    expect(row.scans).toBe(2);
  });

  it("returns only the signed-in user's codes; empty for a user without codes", async () => {
    const owner = await createUser(db, "dash-a@example.com");
    const other = await createUser(db, "dash-b@example.com");
    const mine = await createQr(db, owner);
    await createQr(db, other);

    expect((await dashboardAs(owner)).map((r) => r.id)).toEqual([mine]);
    const empty = await createUser(db, "dash-empty@example.com");
    expect(await dashboardAs(empty)).toEqual([]);
  });

  it("returns each code's status and campaign so the dashboard can count active ones", async () => {
    const owner = await createUser(db, "dash-status@example.com");
    const other = await createUser(db, "dash-status-other@example.com");
    await asRole(db, "postgres");
    const { rows: camps } = await db.query<{ id: string }>(
      "insert into public.campaigns (user_id, name) values ($1, 'Aktív'), ($1, 'Leállt'), ($2, 'Másé') returning id",
      [owner, other],
    );
    const [live, paused, foreign] = camps.map((c) => c.id);
    const standalone = await createQr(db, owner);
    const inLive = await createQr(db, owner);
    const offInLive = await createQr(db, owner, false);
    const offInPaused = await createQr(db, owner, false);
    const offStandalone = await createQr(db, owner, false);
    const othersActive = await createQr(db, other);
    await asRole(db, "postgres");
    for (const [qr, camp] of [
      [inLive, live],
      [offInLive, live],
      [offInPaused, paused],
      [othersActive, foreign],
    ])
      await db.query("update public.qr_codes set campaign_id = $2 where id = $1", [qr, camp]);

    await asRole(db, "authenticated", owner);
    const { rows } = await db.query<{ id: string; is_active: boolean; campaign_id: string | null }>(
      "select id, is_active, campaign_id from public.get_dashboard_qr_codes()",
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    expect(byId.size).toBe(5); // the other user's code is not visible
    expect(byId.get(standalone)).toMatchObject({ is_active: true, campaign_id: null });
    expect(byId.get(inLive)).toMatchObject({ is_active: true, campaign_id: live });
    expect(byId.get(offInLive)).toMatchObject({ is_active: false, campaign_id: live });
    expect(byId.get(offInPaused)).toMatchObject({ is_active: false, campaign_id: paused });
    expect(byId.get(offStandalone)).toMatchObject({ is_active: false, campaign_id: null });
  });

  it("is not callable by anonymous visitors", async () => {
    await asRole(db, "anon");
    await expect(db.query("select * from public.get_dashboard_qr_codes()")).rejects.toThrow(
      /permission denied/,
    );
  });
});
