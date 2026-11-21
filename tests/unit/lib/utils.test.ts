import { describe, expect, it } from "vitest";

import { firstErrorPerField, isPathWithin } from "@/lib/utils";

describe("isPathWithin", () => {
  it("matches the route itself and nested routes only", () => {
    expect(isPathWithin("/dashboard", "/dashboard")).toBe(true);
    expect(isPathWithin("/dashboard/qr-codes/1", "/dashboard")).toBe(true);
    expect(isPathWithin("/dashboards", "/dashboard")).toBe(false);
    expect(isPathWithin("/login", "/dashboard")).toBe(false);
  });
});

describe("firstErrorPerField", () => {
  it("keeps the first message per top-level field", () => {
    expect(
      firstErrorPerField([
        { path: ["name"], message: "first" },
        { path: ["name"], message: "second" },
        { path: ["style", "foreground"], message: "nested" },
      ]),
    ).toEqual({ name: "first", style: "nested" });
  });

  it("reports issues without a path under form", () => {
    expect(firstErrorPerField([{ path: [], message: "root" }])).toEqual({ form: "root" });
  });
});
