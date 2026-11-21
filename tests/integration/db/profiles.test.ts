import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { asRole, createTestDb } from "./db-helpers";

let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
});

afterAll(async () => {
  await db.close();
});

async function signUp(meta: object, app: object = { provider: "email" }): Promise<string> {
  await asRole(db, "postgres");
  const { rows } = await db.query<{ id: string }>(
    "insert into auth.users (email, raw_user_meta_data, raw_app_meta_data) values ($1, $2, $3) returning id",
    [`u${Math.random()}@example.com`, JSON.stringify(meta), JSON.stringify(app)],
  );
  return rows[0].id;
}

async function profileOf(id: string) {
  await asRole(db, "postgres");
  const { rows } = await db.query<Record<string, unknown>>(
    "select first_name, last_name, avatar_type, avatar_url, preset_avatar_id from public.profiles where id = $1",
    [id],
  );
  return rows[0];
}

const GOOGLE_PICTURE = "https://lh3.googleusercontent.com/a/abc=s96-c";

describe("profile creation", () => {
  it("maps Google metadata (given/family name, picture) on sign-up", async () => {
    const id = await signUp(
      {
        given_name: "Anna",
        family_name: "Kovács",
        full_name: "Anna Kovács",
        picture: GOOGLE_PICTURE,
      },
      { provider: "google", providers: ["google"] },
    );
    expect(await profileOf(id)).toEqual({
      first_name: "Anna",
      last_name: "Kovács",
      avatar_type: "provider",
      avatar_url: GOOGLE_PICTURE,
      preset_avatar_id: null,
    });
  });

  it("falls back to full_name / name and avatar_url keys", async () => {
    const id = await signUp(
      { name: "Bence Tóth Péter", avatar_url: GOOGLE_PICTURE },
      { provider: "google" },
    );
    expect(await profileOf(id)).toMatchObject({
      first_name: "Bence",
      last_name: "Tóth Péter",
      avatar_type: "provider",
      avatar_url: GOOGLE_PICTURE,
    });
  });

  it("creates an empty profile for email users and ignores non-https or missing images", async () => {
    const email = await signUp({});
    expect(await profileOf(email)).toEqual({
      first_name: null,
      last_name: null,
      avatar_type: null,
      avatar_url: null,
      preset_avatar_id: null,
    });
    const google = await signUp(
      { full_name: "Csilla", picture: "http://insecure.example/x.png" },
      { provider: "google" },
    );
    expect(await profileOf(google)).toMatchObject({ first_name: "Csilla", avatar_type: null });
  });

  it("backfill is idempotent and never overwrites edited names", async () => {
    const id = await signUp({ full_name: "Dóra Nagy" }, { provider: "google" });
    await db.query("update public.profiles set first_name = 'Dorka' where id = $1", [id]);
    await db.query(`insert into public.profiles (id, first_name, last_name, avatar_type, avatar_url)
      select u.id, s.first_name, s.last_name, s.avatar_type, s.avatar_url
      from auth.users u cross join lateral public.profile_seed(u.raw_user_meta_data, u.raw_app_meta_data) s
      on conflict (id) do nothing`);
    expect(await profileOf(id)).toMatchObject({ first_name: "Dorka", last_name: "Nagy" });
    const { rows } = await db.query<{ c: string }>(
      "select count(*)::text as c from public.profiles where id = $1",
      [id],
    );
    expect(rows[0].c).toBe("1");
  });
});

describe("profile authorization", () => {
  it("users read and update only their own profile", async () => {
    const a = await signUp({});
    const b = await signUp({});
    await asRole(db, "authenticated", a);
    expect((await db.query("select id from public.profiles")).rows).toEqual([{ id: a }]);
    const own = await db.query("update public.profiles set first_name = 'Ági' where id = $1", [a]);
    expect(own.affectedRows).toBe(1);
    const other = await db.query("update public.profiles set first_name = 'Hacker' where id = $1", [
      b,
    ]);
    expect(other.affectedRows).toBe(0);
    expect(await profileOf(b)).toMatchObject({ first_name: null });
  });

  it("users cannot insert, delete or re-key profiles; anon has no access", async () => {
    const a = await signUp({});
    await asRole(db, "authenticated", a);
    await expect(
      db.query("insert into public.profiles (id) values (gen_random_uuid())"),
    ).rejects.toThrow(/permission denied/);
    await expect(db.query("delete from public.profiles where id = $1", [a])).rejects.toThrow(
      /permission denied/,
    );
    await expect(
      db.query("update public.profiles set id = gen_random_uuid() where id = $1", [a]),
    ).rejects.toThrow(/permission denied/);
    await asRole(db, "anon");
    await expect(db.query("select * from public.profiles")).rejects.toThrow(/permission denied/);
  });

  it("validates avatar fields: presets, own upload paths and provider images only", async () => {
    const a = await signUp({ picture: GOOGLE_PICTURE }, { provider: "google" });
    const b = await signUp({});
    await asRole(db, "authenticated", a);
    const set = (sql: string, params: unknown[] = []) =>
      db.query(`update public.profiles set ${sql} where id = '${a}'`, params);

    await expect(
      set("avatar_type = 'preset', preset_avatar_id = 7, avatar_url = null"),
    ).resolves.toBeTruthy();
    await expect(set("preset_avatar_id = 17")).rejects.toThrow(/profiles_preset_range/);
    await expect(
      set("avatar_type = 'upload', avatar_url = $1", [`${a}/avatar-123.webp`]),
    ).resolves.toBeTruthy();
    // Another user's folder, path traversal and SVGs are rejected.
    for (const path of [`${b}/avatar-1.webp`, `${a}/../${b}/avatar-1.webp`, `${a}/avatar-1.svg`]) {
      await expect(set("avatar_type = 'upload', avatar_url = $1", [path])).rejects.toThrow(
        /profiles_avatar_consistency/,
      );
    }
    // Provider avatar: only the user's own identity-provider image is accepted.
    await expect(
      set("avatar_type = 'provider', avatar_url = $1", ["https://evil.example/track.png"]),
    ).rejects.toThrow(/identity provider/);
    await expect(
      set("avatar_type = 'provider', avatar_url = $1", [GOOGLE_PICTURE]),
    ).resolves.toBeTruthy();
    await expect(set("avatar_type = 'sticker'")).rejects.toThrow(
      /profiles_avatar_(type_values|consistency)/,
    );
    await expect(set("first_name = $1", ["x".repeat(51)])).rejects.toThrow(
      /profiles_first_name_length/,
    );
  });

  it("refreshes updated_at automatically", async () => {
    const a = await signUp({});
    const before = (
      await db.query<{ t: string }>(
        "select updated_at::text as t from public.profiles where id = $1",
        [a],
      )
    ).rows[0].t;
    await db.query("select pg_sleep(0.01)");
    await asRole(db, "authenticated", a);
    await db.query("update public.profiles set last_name = 'Új' where id = $1", [a]);
    await asRole(db, "postgres");
    const after = (
      await db.query<{ t: string }>(
        "select updated_at::text as t from public.profiles where id = $1",
        [a],
      )
    ).rows[0].t;
    expect(after > before).toBe(true);
  });
});

describe("avatar storage policies", () => {
  it("creates a private, size- and type-limited bucket", async () => {
    await asRole(db, "postgres");
    const { rows } = await db.query(
      "select public, file_size_limit::int as size, allowed_mime_types from storage.buckets where id = 'avatars'",
    );
    expect(rows[0]).toEqual({
      public: false,
      size: 2097152,
      allowed_mime_types: ["image/jpeg", "image/png", "image/webp"],
    });
  });

  it("restricts reading, uploading and deleting to the user's own folder", async () => {
    const a = await signUp({});
    const b = await signUp({});
    await asRole(db, "postgres");
    await db.query("insert into storage.objects (bucket_id, name) values ('avatars', $1)", [
      `${b}/avatar-1.webp`,
    ]);

    await asRole(db, "authenticated", a);
    await db.query("insert into storage.objects (bucket_id, name) values ('avatars', $1)", [
      `${a}/avatar-2.webp`,
    ]);
    await expect(
      db.query("insert into storage.objects (bucket_id, name) values ('avatars', $1)", [
        `${b}/avatar-3.webp`,
      ]),
    ).rejects.toThrow(/row-level security/);
    await expect(
      db.query(
        "insert into storage.objects (bucket_id, name) values ('avatars', 'avatar-root.webp')",
      ),
    ).rejects.toThrow(/row-level security/);

    const visible = await db.query<{ name: string }>(
      "select name from storage.objects where bucket_id = 'avatars'",
    );
    expect(visible.rows.map((r) => r.name)).toEqual([`${a}/avatar-2.webp`]);
    const del = await db.query("delete from storage.objects where name = $1", [
      `${b}/avatar-1.webp`,
    ]);
    expect(del.affectedRows).toBe(0);
    const overwrite = await db.query("update storage.objects set name = $1 where name = $2", [
      `${a}/stolen.webp`,
      `${b}/avatar-1.webp`,
    ]);
    expect(overwrite.affectedRows).toBe(0);
  });
});
