import { afterEach, describe, expect, it, vi } from "vitest";

import { getPublicEnv } from "@/config/env";
import { getServerEnv } from "@/config/server-env";

const PUBLISHABLE = "sb_publishable_test123";
const SECRET = "sb_secret_test456";

afterEach(() => {
  vi.unstubAllEnvs();
});

function stubValid() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", PUBLISHABLE);
  vi.stubEnv("SUPABASE_SECRET_KEY", SECRET);
}

describe("environment validation", () => {
  it("accepts the Publishable and Secret keys", () => {
    stubValid();
    expect(getPublicEnv().NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).toBe(PUBLISHABLE);
    expect(getServerEnv().SUPABASE_SECRET_KEY).toBe(SECRET);
  });

  it("rejects a Secret key in the public variable without echoing it", () => {
    stubValid();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", SECRET);
    expect(() => getPublicEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
    expect(() => getPublicEnv()).not.toThrow(new RegExp(SECRET));
  });

  it("rejects missing or non-secret server keys without echoing them", () => {
    stubValid();
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    expect(() => getServerEnv()).toThrow(/SUPABASE_SECRET_KEY/);
    vi.stubEnv("SUPABASE_SECRET_KEY", PUBLISHABLE);
    expect(() => getServerEnv()).toThrow(/SUPABASE_SECRET_KEY/);
    expect(() => getServerEnv()).not.toThrow(new RegExp(PUBLISHABLE));
  });
});
