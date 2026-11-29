import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { asRole, createQr, createTestDb, createUser, testSlug } from "./db-helpers";

let db: PGlite;
let owner: string;
let stranger: string;

beforeAll(async () => {
  db = await createTestDb();
  owner = await createUser(db, "types-owner@example.com");
  stranger = await createUser(db, "types-stranger@example.com");
});

afterAll(async () => {
  await db.close();
});

const EVENT = {
  title: "Karácsonyi vásár",
  description: null,
  startsAt: "2026-12-24T17:00:00.000Z",
  endsAt: "2026-12-24T19:00:00.000Z",
  timeZone: "Europe/Budapest",
  venue: "Budapest",
  onlineUrl: null,
  coverImagePath: null,
};
const FEEDBACK = {
  title: "Mennyire voltál elégedett?",
  prompt: "",
  confirmationMessage: "Köszönjük!",
};

async function createTyped(type: "event" | "feedback", userId = owner, active = true) {
  await asRole(db, "authenticated", userId);
  const slug = testSlug();
  const { rows } = await db.query<{ id: string }>(
    `insert into public.qr_codes (user_id, name, slug, type, content, is_active)
     values ($1, 'Típusos', $2, $3, $4, $5) returning id`,
    [userId, slug, type, JSON.stringify(type === "event" ? EVENT : FEEDBACK), active],
  );
  return { id: rows[0].id, slug };
}

async function submit(slug: string, rating: number, comment: string | null, key: string) {
  await asRole(db, "anon");
  const { rows } = await db.query<{ result: string }>(
    "select public.submit_feedback($1, $2, $3, $4) as result",
    [slug, rating, comment, key],
  );
  return rows[0].result;
}

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("QR types", () => {
  it("treats existing and default codes as Dynamic URL codes", async () => {
    const qr = await createQr(db, owner);
    await asRole(db, "postgres");
    const { rows } = await db.query<{ type: string; content: unknown }>(
      "select type, content from public.qr_codes where id = $1",
      [qr],
    );
    expect(rows[0]).toEqual({ type: "url", content: null });
  });

  it("requires a destination for URL codes and content (no destination) for page codes", async () => {
    await asRole(db, "authenticated", owner);
    await expect(
      db.query(
        `insert into public.qr_codes (user_id, name, slug, type, content)
         values ($1, 'x', $2, 'url', '{}')`,
        [owner, testSlug()],
      ),
    ).rejects.toThrow(/qr_codes_type_payload/);
    await expect(
      db.query(
        `insert into public.qr_codes (user_id, name, slug, type, destination_url)
         values ($1, 'x', $2, 'event', 'https://pelda.hu')`,
        [owner, testSlug()],
      ),
    ).rejects.toThrow(/qr_codes_type_payload/);
    await expect(
      db.query(
        `insert into public.qr_codes (user_id, name, slug, type, content)
         values ($1, 'x', $2, 'poster', '{}')`,
        [owner, testSlug()],
      ),
    ).rejects.toThrow(/qr_codes_type_check/);
  });

  it("keeps the type fixed and the content editable by the owner only", async () => {
    const { id } = await createTyped("event");
    await asRole(db, "authenticated", owner);
    await expect(
      db.query("update public.qr_codes set type = 'feedback' where id = $1", [id]),
    ).rejects.toThrow(/permission denied/);
    const edited = await db.query(
      "update public.qr_codes set content = $2 where id = $1 returning id",
      [id, JSON.stringify({ ...EVENT, title: "Áthelyezett vásár" })],
    );
    expect(edited.rows).toHaveLength(1);

    await asRole(db, "authenticated", stranger);
    const foreign = await db.query(
      "update public.qr_codes set content = '{}' where id = $1 returning id",
      [id],
    );
    expect(foreign.rows).toHaveLength(0);
  });

  it("serves only the public fields of Event/Feedback codes to anonymous visitors", async () => {
    const { slug } = await createTyped("event");
    const urlCode = await createQr(db, owner);
    await asRole(db, "postgres");
    const urlSlug = (
      await db.query<{ slug: string }>("select slug from public.qr_codes where id = $1", [urlCode])
    ).rows[0].slug;

    await asRole(db, "anon");
    const { rows } = await db.query<{ type: string; is_active: boolean; content: unknown }>(
      "select * from public.get_public_qr_page($1)",
      [slug],
    );
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]).sort()).toEqual([
      "content",
      "id",
      "is_active",
      "type",
      "updated_at",
    ]);
    expect(rows[0]).toMatchObject({ type: "event", is_active: true, content: EVENT });
    expect((await db.query("select * from public.get_public_qr_page($1)", [urlSlug])).rows).toEqual(
      [],
    );
    // No direct table access for anonymous visitors.
    await expect(db.query("select * from public.qr_codes")).rejects.toThrow(/permission denied/);
  });
});

describe("feedback responses", () => {
  it("accepts anonymous submissions, validates them and stores a repeated key once", async () => {
    const { id, slug } = await createTyped("feedback");
    expect(await submit(slug, 5, "  Szuper kiszolgálás, köszönöm!  ", uuid(1))).toBe("ok");
    expect(await submit(slug, 5, "  Szuper kiszolgálás, köszönöm!  ", uuid(1))).toBe("ok"); // double click
    expect(await submit(slug, 3, "", uuid(2))).toBe("ok"); // no comment
    expect(await submit(slug, 0, null, uuid(3))).toBe("invalid");
    expect(await submit(slug, 6, null, uuid(4))).toBe("invalid");
    expect(await submit(slug, 4, "x".repeat(1001), uuid(5))).toBe("invalid");
    expect(await submit("NoSuchSlug", 4, null, uuid(6))).toBe("not_found");

    await asRole(db, "authenticated", owner);
    const { rows } = await db.query<{ rating: number; comment: string | null }>(
      "select rating, comment from public.qr_feedback_responses where qr_code_id = $1 order by id",
      [id],
    );
    expect(rows).toEqual([
      { rating: 5, comment: "Szuper kiszolgálás, köszönöm!" },
      { rating: 3, comment: null },
    ]);
  });

  it("does not accept feedback for switched-off or non-feedback codes", async () => {
    const inactive = await createTyped("feedback", owner, false);
    const event = await createTyped("event");
    expect(await submit(inactive.slug, 4, null, uuid(10))).toBe("not_found");
    expect(await submit(event.slug, 4, null, uuid(11))).toBe("not_found");
  });

  it("averages every saved rating, with or without a comment, across pages", async () => {
    const { id, slug } = await createTyped("feedback");
    // 25 responses (3 pages of 10): ratings cycle 1..5 -> average 3.
    for (let i = 0; i < 25; i++) {
      await submit(slug, (i % 5) + 1, i % 2 ? `megjegyzés ${i}` : null, uuid(100 + i));
    }
    await submit(slug, 5, null, uuid(200)); // 26th: average (75 + 5) / 26

    await asRole(db, "authenticated", owner);
    const { rows } = await db.query<{ response_count: string; average_rating: string }>(
      "select response_count::text, average_rating::text from public.get_feedback_summary($1)",
      [id],
    );
    expect(Number(rows[0].response_count)).toBe(26);
    expect(Number(rows[0].average_rating)).toBeCloseTo(80 / 26, 2);

    // The owner's list: newest first, 10 per page.
    const page3 = await db.query<{ rating: number }>(
      `select rating from public.qr_feedback_responses where qr_code_id = $1
       order by created_at desc, id desc limit 10 offset 20`,
      [id],
    );
    expect(page3.rows).toHaveLength(6);
  });

  it("shows another account neither the responses nor their summary", async () => {
    const { id, slug } = await createTyped("feedback");
    await submit(slug, 2, "Lassú volt", uuid(300));

    await asRole(db, "authenticated", stranger);
    const responses = await db.query(
      "select * from public.qr_feedback_responses where qr_code_id = $1",
      [id],
    );
    expect(responses.rows).toEqual([]);
    const summary = await db.query<{ response_count: string; average_rating: string | null }>(
      "select response_count::text, average_rating::text from public.get_feedback_summary($1)",
      [id],
    );
    expect(summary.rows[0]).toEqual({ response_count: "0", average_rating: null });
    await expect(
      db.query(
        "insert into public.qr_feedback_responses (qr_code_id, rating, submission_key) values ($1, 5, $2)",
        [id, uuid(301)],
      ),
    ).rejects.toThrow(/permission denied/);

    await asRole(db, "anon");
    await expect(db.query("select * from public.qr_feedback_responses")).rejects.toThrow(
      /permission denied/,
    );
  });
});

describe("event cover storage", () => {
  it("lets users upload covers only into their own folder", async () => {
    await asRole(db, "authenticated", owner);
    await db.query(
      "insert into storage.objects (bucket_id, name, owner) values ('event-covers', $1, $2)",
      [`${owner}/${uuid(1)}.webp`, owner],
    );
    await expect(
      db.query(
        "insert into storage.objects (bucket_id, name, owner) values ('event-covers', $1, $2)",
        [`${stranger}/${uuid(2)}.webp`, owner],
      ),
    ).rejects.toThrow(/row-level security/);
  });
});
