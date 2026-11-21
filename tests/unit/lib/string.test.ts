import { describe, expect, it } from "vitest";

import { initialsOf, trimToNull } from "@/lib/string";

describe("trimToNull", () => {
  it("trims and caps the length", () => {
    expect(trimToNull("  Chrome  ", 64)).toBe("Chrome");
    expect(trimToNull("abcdef", 3)).toBe("abc");
  });

  it("returns null for empty, whitespace-only and non-string values", () => {
    for (const value of ["", "   ", undefined, null, 42, {}]) {
      expect(trimToNull(value, 10)).toBeNull();
    }
  });

  it("keeps inner whitespace unchanged", () => {
    expect(trimToNull(" Budapest  XIII ", 64)).toBe("Budapest  XIII");
  });
});

describe("initialsOf", () => {
  it("builds initials from names", () => {
    expect(initialsOf("anna", "kovács")).toBe("AK");
    expect(initialsOf("Éva")).toBe("É");
    expect(initialsOf(null)).toBe("?");
  });

  it("splits on spaces, dots, underscores and hyphens and keeps at most two letters", () => {
    expect(initialsOf("peter.szabo")).toBe("PS");
    expect(initialsOf("Anna Mária Kovács")).toBe("AM");
    expect(initialsOf("", undefined, "  ")).toBe("?");
  });
});
