import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { asRole, botScan, createTestDb, createUser, hash, humanScan } from "./db-helpers";

let db: PGlite;
let owner: string;
let stranger: string;

beforeAll(async () => {
  db = await createTestDb();
  owner = await createUser(db, "campaign-owner@example.com");
  stranger = await createUser(db, "campaign-stranger@example.com");
});

afterAll(async () => {
  await db.close();
});

async function as<T>(userId: string, sql: string, params: unknown[] = []) {
  await asRole(db, "authenticated", userId);
  return (await db.query<T>(sql, params)).rows;
}

async function createCampaign(userId: string, name: string) {
  const [row] = await as<{ id: string }>(
    userId,
    "insert into public.campaigns (user_id, name, default_destination_url) values ($1, $2, 'https://pelda.hu/tavasz') returning id",
    [userId, name],
  );
  return row.id;
}

async function createCode(
  userId: string,
  slug: string,
  campaignId: string | null,
  utmContent: string | null,
) {
  const [row] = await as<{ id: string }>(
    userId,
    `insert into public.qr_codes (user_id, name, slug, destination_url, campaign_id, utm_campaign, utm_content)
     values ($1, $2, $2, 'https://pelda.hu/tavasz?ref=print#ajanlat', $3, 'tavaszi-akcio', $4) returning id`,
    [userId, slug, campaignId, utmContent],
  );
  return row.id;
}

async function campaignCodes(userId: string, campaignId: string) {
  return (
    await as<{ id: string; scan_count: string }>(
      userId,
      "select id, scan_count::text from public.get_dashboard_qr_codes($1)",
      [campaignId],
    )
  ).map((r) => ({ id: r.id, scans: Number(r.scan_count) }));
}

describe("campaign workflow", () => {
  it("keeps scans per placement separate and ranks the campaign's codes", async () => {
    const campaign = await createCampaign(owner, "Tavaszi akció");
    const flyer = await createCode(owner, "FlyerCode1", campaign, "flyer");
    const storefront = await createCode(owner, "StoreFrnt1", campaign, "storefront-budapest");
    const standalone = await createCode(owner, "Standalone", null, null);

    await asRole(db, "postgres");
    for (const v of ["a", "b"]) await humanScan(db, flyer, hash(`flyer-${v}`));
    for (const v of ["a", "b", "c", "a"]) await humanScan(db, storefront, hash(`store-${v}`));
    await botScan(db, storefront);
    await humanScan(db, standalone, hash("solo"));

    expect(await campaignCodes(owner, campaign)).toEqual([
      { id: storefront, scans: 4 },
      { id: flyer, scans: 2 },
    ]);
    const [overview] = await as<{ qr_count: string; scan_count: string }>(
      owner,
      "select qr_count::text, scan_count::text from public.get_campaigns_overview() where id = $1",
      [campaign],
    );
    expect(overview).toEqual({ qr_count: "2", scan_count: "6" });

    // The main dashboard still lists campaign codes alongside standalone ones.
    const all = await as<{ id: string }>(owner, "select id from public.get_dashboard_qr_codes()");
    expect(all.map((r) => r.id)).toEqual(expect.arrayContaining([flyer, storefront, standalone]));

    // Removing a code keeps its slug, destination and scan history.
    const removed = await as(
      owner,
      "update public.qr_codes set campaign_id = null where id = $1 and campaign_id = $2",
      [flyer, campaign],
    );
    expect(removed).toEqual([]);
    expect(await campaignCodes(owner, campaign)).toEqual([{ id: storefront, scans: 4 }]);
    await asRole(db, "postgres");
    const { rows } = await db.query<{ slug: string; scans: string }>(
      `select q.slug, (select count(*) from public.qr_scan_events e where e.qr_code_id = q.id)::text as scans
       from public.qr_codes q where q.id = $1`,
      [flyer],
    );
    expect(rows[0]).toEqual({ slug: "FlyerCode1", scans: "2" });
  });

  it("starts an empty campaign at zero", async () => {
    const campaign = await createCampaign(owner, "Üres kampány");
    expect(await campaignCodes(owner, campaign)).toEqual([]);
    const [overview] = await as<{ qr_count: string; scan_count: string }>(
      owner,
      "select qr_count::text, scan_count::text from public.get_campaigns_overview() where id = $1",
      [campaign],
    );
    expect(overview).toEqual({ qr_count: "0", scan_count: "0" });
  });

  it("detaches codes (keeping them) when a campaign is deleted", async () => {
    const campaign = await createCampaign(owner, "Törölt kampány");
    const qr = await createCode(owner, "Detached01", campaign, null);
    await asRole(db, "postgres");
    await db.query("delete from public.campaigns where id = $1", [campaign]);
    const { rows } = await db.query<{ campaign_id: string | null; slug: string }>(
      "select campaign_id, slug from public.qr_codes where id = $1",
      [qr],
    );
    expect(rows[0]).toEqual({ campaign_id: null, slug: "Detached01" });
  });
});

describe("campaign ownership", () => {
  it("hides other users' campaigns and their codes", async () => {
    const campaign = await createCampaign(owner, "Titkos kampány");
    await createCode(owner, "SecretCod1", campaign, null);
    expect(await as(stranger, "select * from public.campaigns where id = $1", [campaign])).toEqual(
      [],
    );
    expect(await campaignCodes(stranger, campaign)).toEqual([]);
    expect(
      await as(stranger, "select * from public.get_campaigns_overview() where id = $1", [campaign]),
    ).toEqual([]);
  });

  it("rejects attaching your own code to someone else's campaign", async () => {
    const foreign = await createCampaign(owner, "Idegen kampány");
    const mine = await createCode(stranger, "MineCode01", null, null);
    await asRole(db, "authenticated", stranger);
    await expect(
      db.query("update public.qr_codes set campaign_id = $1 where id = $2", [foreign, mine]),
    ).rejects.toThrow(/qr_codes_campaign_owner_fkey/);
    await expect(
      db.query(
        "insert into public.qr_codes (user_id, name, slug, destination_url, campaign_id) values ($1, 'x', 'Sneaky0001', 'https://a.hu', $2)",
        [stranger, foreign],
      ),
    ).rejects.toThrow(/qr_codes_campaign_owner_fkey/);
  });

  it("cannot attach, edit or detach another user's code or campaign", async () => {
    const campaign = await createCampaign(owner, "Védett kampány");
    const ownersCode = await createCode(owner, "OwnersCod1", campaign, null);
    const strangersCampaign = await createCampaign(stranger, "Saját");
    await asRole(db, "authenticated", stranger);
    const attach = await db.query("update public.qr_codes set campaign_id = $1 where id = $2", [
      strangersCampaign,
      ownersCode,
    ]);
    expect(attach.affectedRows).toBe(0);
    const rename = await db.query("update public.campaigns set name = 'Feltörve' where id = $1", [
      campaign,
    ]);
    expect(rename.affectedRows).toBe(0);
    await expect(
      db.query("insert into public.campaigns (user_id, name) values ($1, 'Hamis')", [owner]),
    ).rejects.toThrow(/row-level security/);
  });

  it("gives anonymous visitors no access", async () => {
    await asRole(db, "anon");
    await expect(db.query("select * from public.campaigns")).rejects.toThrow(/permission denied/);
    await expect(db.query("select * from public.get_campaigns_overview()")).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe("dashboard campaign totals", () => {
  it("match the campaign page (all codes incl. inactive, human scans only)", async () => {
    const campaign = await createCampaign(owner, "Összevetés");
    const on = await createCode(owner, "CmpTotal01", campaign, null);
    const off = await createCode(owner, "CmpTotal02", campaign, null);
    await as(owner, "update public.qr_codes set is_active = false where id = $1", [off]);
    await asRole(db, "postgres");
    await humanScan(db, on, hash("tot-1"));
    await humanScan(db, off, hash("tot-2"));
    await botScan(db, on);

    const [overview] = await as<{ qr_count: string; scan_count: string }>(
      owner,
      "select qr_count::text, scan_count::text from public.get_campaigns_overview() where id = $1",
      [campaign],
    );
    const page = await campaignCodes(owner, campaign);
    expect(Number(overview.qr_count)).toBe(page.length);
    expect(Number(overview.scan_count)).toBe(page.reduce((n, r) => n + r.scans, 0));
    expect(Number(overview.scan_count)).toBe(2);
  });
});
