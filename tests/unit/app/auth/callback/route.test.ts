import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const exchangeCodeForSession = vi.fn();
vi.mock("@/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { exchangeCodeForSession } }),
}));

import { GET } from "@/app/auth/callback/route";

function get(query: string) {
  return GET(new NextRequest(`https://qr.yourcodingbro.com/auth/callback${query}`));
}

beforeEach(() => {
  exchangeCodeForSession.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /auth/callback", () => {
  it("exchanges the code and redirects to /dashboard", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    const res = await get("?code=abc");
    expect(exchangeCodeForSession).toHaveBeenCalledWith("abc");
    expect(res.headers.get("location")).toBe("https://qr.yourcodingbro.com/dashboard");
  });

  it("redirects to login with a safe error code when the exchange fails", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: { code: "bad_code_verifier" } });
    const res = await get("?code=abc");
    expect(res.headers.get("location")).toBe("https://qr.yourcodingbro.com/login?error=oauth");
  });

  it("does not exchange anything for provider errors or a missing code", async () => {
    for (const q of ["?error=access_denied&error_description=<script>", "", "?code=abc&error=x"]) {
      const res = await get(q);
      expect(res.headers.get("location")).toBe("https://qr.yourcodingbro.com/login?error=oauth");
    }
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });
});
