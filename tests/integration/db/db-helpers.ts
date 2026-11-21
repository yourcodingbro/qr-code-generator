import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { PGlite } from "@electric-sql/pglite";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const migrationsDir = path.join(root, "supabase/migrations");

/** Fresh in-process PostgreSQL with the Supabase stub and all migrations applied. */
export async function createTestDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec("set timezone = 'UTC'");
  await db.exec(readFileSync(path.join(here, "supabase-stub.sql"), "utf8"));
  for (const file of readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    await db.exec(readFileSync(path.join(migrationsDir, file), "utf8"));
  }
  return db;
}

export async function asRole(
  db: PGlite,
  role: "anon" | "authenticated" | "service_role" | "postgres",
  userId?: string,
) {
  await db.exec("reset role");
  await db.query("select set_config('request.jwt.claims', $1, false)", [
    userId ? JSON.stringify({ sub: userId, role }) : "",
  ]);
  if (role !== "postgres") await db.exec(`set role ${role}`);
}

/** Seed helpers run as the superuser; tests switch roles explicitly afterwards. */
export async function createUser(db: PGlite, email: string): Promise<string> {
  await db.exec("reset role");
  const { rows } = await db.query<{ id: string }>(
    "insert into auth.users (email) values ($1) returning id",
    [email],
  );
  return rows[0].id;
}

let slugCounter = 0;
export function testSlug(): string {
  slugCounter += 1;
  return `T${String(slugCounter).padStart(9, "0")}`;
}

export async function createQr(db: PGlite, userId: string, active = true): Promise<string> {
  await db.exec("reset role");
  const { rows } = await db.query<{ id: string }>(
    `insert into public.qr_codes (user_id, name, slug, destination_url, is_active)
     values ($1, 'Test', $2, 'https://yourcodingbro.com/contact', $3) returning id`,
    [userId, testSlug(), active],
  );
  return rows[0].id;
}

export async function humanScan(db: PGlite, qrId: string, visitorHash: string, at?: string) {
  const { rows } = await db.query<{ event_id: number; visitor_id: string }>(
    `select * from public.record_human_scan(
       p_qr_code_id => $1, p_visitor_hash => $2, p_scanned_at => coalesce($3::timestamptz, now()),
       p_country_code => 'HU', p_city => 'Budapest', p_browser => 'Safari',
       p_operating_system => 'iOS', p_device_type => 'mobile')`,
    [qrId, visitorHash, at ?? null],
  );
  return rows[0];
}

export async function botScan(db: PGlite, qrId: string, at?: string) {
  const { rows } = await db.query<{ record_bot_scan: number }>(
    `select public.record_bot_scan(p_qr_code_id => $1, p_scanned_at => coalesce($2::timestamptz, now()),
       p_browser => 'Googlebot', p_device_type => 'bot')`,
    [qrId, at ?? null],
  );
  return rows[0].record_bot_scan;
}

/** A visitor hash of realistic shape (64 hex chars). */
export function hash(label: string): string {
  return Buffer.from(label.padEnd(32, "_")).toString("hex").slice(0, 64).padEnd(64, "0");
}

/** SQL expression: the start of the Budapest calendar day `offset` days from today, as timestamptz. */
export function budapestDayStart(offsetDays: number): string {
  return `(((now() at time zone 'Europe/Budapest')::date + ${offsetDays})::timestamp at time zone 'Europe/Budapest')`;
}

export async function ts(db: PGlite, sqlExpr: string): Promise<string> {
  const { rows } = await db.query<{ t: string }>(`select (${sqlExpr})::text as t`);
  return rows[0].t;
}
