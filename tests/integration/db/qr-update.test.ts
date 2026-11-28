import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { asRole, createQr, createTestDb, createUser, hash, humanScan } from "./db-helpers";

let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
});

afterAll(async () => {
  await db.close();
});

const snapshot = async (id: string) => {
  await asRole(db, "postgres");
  const { rows } = await db.query<Record<string, unknown>>(
    `select q.name, q.slug, q.destination_url, q.style, q.is_active, q.campaign_id,
       q.utm_source, q.utm_medium, q.utm_campaign, q.utm_content, q.utm_term,
       (select count(*)::int from public.qr_scan_events e where e.qr_code_id = q.id) as scans
     from public.qr_codes q where q.id = $1`,
    [id],
  );
  return rows[0];
};

describe("renaming a QR code", () => {
  it("persists a name-only update (the action's patch) and leaves everything else intact", async () => {
    const owner = await createUser(db, "rename-owner@example.com");
    const qr = await createQr(db, owner);
    await asRole(db, "postgres");
    const { rows } = await db.query<{ id: string }>(
      "insert into public.campaigns (user_id, name) values ($1, 'Tavasz') returning id",
      [owner],
    );
    await db.query(
      `update public.qr_codes set campaign_id = $2, style = '{"dots":"rounded"}',
         utm_source = 'qr', utm_campaign = 'tavasz' where id = $1`,
      [qr, rows[0].id],
    );
    await humanScan(db, qr, hash("rename-1"));
    const before = await snapshot(qr);

    await asRole(db, "authenticated", owner);
    const res = await db.query("update public.qr_codes set name = $2 where id = $1 returning id", [
      qr,
      "Szórólap – Győr",
    ]);
    expect(res.rows).toHaveLength(1);

    expect(await snapshot(qr)).toEqual({ ...before, name: "Szórólap – Győr" });
  });

  it("does not let another account rename the code", async () => {
    const owner = await createUser(db, "rename-a@example.com");
    const other = await createUser(db, "rename-b@example.com");
    const qr = await createQr(db, owner);

    await asRole(db, "authenticated", other);
    const res = await db.query(
      "update public.qr_codes set name = 'Átvett' where id = $1 returning id",
      [qr],
    );
    expect(res.rows).toHaveLength(0);
    expect((await snapshot(qr)).name).toBe("Test");
  });
});
