import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildDestinationUrl, campaignUtmValue } from "@/features/qr-codes/dynamic-url/lib/utm";

import { asRole, createTestDb, createUser, hash, humanScan } from "./db-helpers";

let db: PGlite;
let owner: string;

beforeAll(async () => {
  db = await createTestDb();
  owner = await createUser(db, "utm-owner@example.com");
});

afterAll(async () => {
  await db.close();
});

async function as<T>(sql: string, params: unknown[] = []) {
  await asRole(db, "authenticated", owner);
  return (await db.query<T>(sql, params)).rows;
}

type Row = {
  slug: string;
  destination_url: string;
  campaign_id: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  scans: number;
};
const read = async (id: string) =>
  (
    await as<Row>(
      `select slug, destination_url, campaign_id, utm_source, utm_medium, utm_campaign,
         (select count(*)::int from public.qr_scan_events e where e.qr_code_id = q.id) as scans
       from public.qr_codes q where id = $1`,
      [id],
    )
  )[0];

// The same statements the server actions send through PostgREST.
const remove = (qr: string, campaign: string) =>
  as(
    "update public.qr_codes set campaign_id = null, utm_campaign = null where id = $1 and campaign_id = $2 returning id",
    [qr, campaign],
  );
// assignQrToCampaign: one atomic UPDATE that only matches an unassigned code.
const assign = (qr: string, campaign: string, name: string) =>
  as(
    `update public.qr_codes set campaign_id = $2, utm_campaign = $3
     where id = $1 and campaign_id is null returning id`,
    [qr, campaign, campaignUtmValue(name)],
  );

async function campaign(name: string) {
  const [row] = await as<{ id: string }>(
    "insert into public.campaigns (user_id, name) values ($1, $2) returning id",
    [owner, name],
  );
  return row.id;
}

describe("utm_campaign and campaign membership", () => {
  it("removal clears even a manually entered utm_campaign and keeps everything else", async () => {
    const christmas = await campaign("Karácsonyi akció 2026");
    const base = "https://pelda.hu/akcio?utm_campaign=alap&ref=print#ajanlat";
    const [{ id: qr }] = await as<{ id: string }>(
      `insert into public.qr_codes (user_id, name, slug, destination_url, campaign_id,
         utm_source, utm_medium, utm_campaign)
       values ($1, 'Szórólap', 'UtmRemove1', $2, $3, 'qr', 'print', 'kezzel-irt') returning id`,
      [owner, base, christmas],
    );
    await asRole(db, "postgres");
    await humanScan(db, qr, hash("utm-remove"));

    expect(await remove(qr, christmas)).toHaveLength(1);
    const after = await read(qr);
    expect(after).toEqual({
      slug: "UtmRemove1",
      destination_url: base,
      campaign_id: null,
      utm_source: "qr",
      utm_medium: "print",
      utm_campaign: null,
      scans: 1,
    });
    // Redirect: the base URL's own utm_campaign stays, as the URL rules say.
    expect(buildDestinationUrl(after.destination_url, after)).toBe(
      "https://pelda.hu/akcio?utm_campaign=alap&ref=print&utm_source=qr&utm_medium=print#ajanlat",
    );
  });

  it("assignment replaces utm_campaign and keeps the other UTM fields", async () => {
    const christmas = await campaign("Karácsonyi akció 2026");
    const [{ id: qr }] = await as<{ id: string }>(
      `insert into public.qr_codes (user_id, name, slug, destination_url, utm_source, utm_medium, utm_campaign)
       values ($1, 'Plakát', 'UtmAssign1', 'https://pelda.hu/', 'qr', 'print', 'regi') returning id`,
      [owner],
    );
    expect(await assign(qr, christmas, "Karácsonyi akció 2026")).toHaveLength(1);
    expect(await read(qr)).toMatchObject({
      campaign_id: christmas,
      utm_source: "qr",
      utm_medium: "print",
      utm_campaign: "karacsonyi-akcio-2026",
    });
  });

  it("rejects a second assignment; after removal the code can join another campaign", async () => {
    const spring = await campaign("Tavaszi akció");
    const summer = await campaign("Nyári Őrület 2027");
    const [{ id: qr }] = await as<{ id: string }>(
      `insert into public.qr_codes (user_id, name, slug, destination_url, utm_medium)
       values ($1, 'Matrica', 'UtmAssign2', 'https://pelda.hu/', 'qr') returning id`,
      [owner],
    );
    await asRole(db, "postgres");
    await humanScan(db, qr, hash("utm-assign-2"));

    expect(await assign(qr, spring, "Tavaszi akció")).toHaveLength(1);
    // Already in a campaign: the conditional update matches nothing and changes nothing.
    expect(await assign(qr, summer, "Nyári Őrület 2027")).toHaveLength(0);
    expect(await read(qr)).toMatchObject({ campaign_id: spring, utm_campaign: "tavaszi-akcio" });

    expect(await remove(qr, spring)).toHaveLength(1);
    expect(await read(qr)).toMatchObject({ campaign_id: null, utm_campaign: null });

    expect(await assign(qr, summer, "Nyári Őrület 2027")).toHaveLength(1);
    expect(await read(qr)).toEqual({
      slug: "UtmAssign2",
      destination_url: "https://pelda.hu/",
      campaign_id: summer,
      utm_source: null,
      utm_medium: "qr",
      utm_campaign: "nyari-orulet-2027",
      scans: 1,
    });
  });

  it("creating a code in a campaign stores the campaign's utm_campaign", async () => {
    const c = await campaign("Karácsonyi akció 2026");
    // createQrCode inserts the derived value (see the action's unit test); the FK accepts it.
    const [{ id: qr }] = await as<{ id: string }>(
      `insert into public.qr_codes (user_id, name, slug, destination_url, campaign_id, utm_medium, utm_campaign)
       values ($1, 'Új', 'UtmCreate1', 'https://pelda.hu/', $2, 'qr', $3) returning id`,
      [owner, c, campaignUtmValue("Karácsonyi akció 2026")],
    );
    expect(await read(qr)).toMatchObject({ campaign_id: c, utm_campaign: "karacsonyi-akcio-2026" });
    expect(await assign(qr, c, "Karácsonyi akció 2026")).toHaveLength(0); // already assigned
  });

  it("renaming a campaign leaves saved UTM values intact", async () => {
    const c = await campaign("Régi név");
    const [{ id: qr }] = await as<{ id: string }>(
      `insert into public.qr_codes (user_id, name, slug, destination_url)
       values ($1, 'Tábla', 'UtmRename1', 'https://pelda.hu/') returning id`,
      [owner],
    );
    await assign(qr, c, "Régi név");
    await as("update public.campaigns set name = 'Új név' where id = $1", [c]);
    expect((await read(qr)).utm_campaign).toBe("regi-nev");
  });
});
