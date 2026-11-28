import { describe, expect, it } from "vitest";

import { formatRelativeTime } from "@/lib/format";

const NOW = new Date("2026-11-28T12:00:00Z");
const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000).toISOString();

describe("formatRelativeTime (hu-HU)", () => {
  it.each([
    [5 * 60, "5 perccel ezelőtt"],
    [30, "most"],
    [59 * 60, "59 perccel ezelőtt"],
    [3 * 3600, "3 órával ezelőtt"],
    [86_400, "tegnap"],
    [3 * 86_400, "3 nappal ezelőtt"],
    [14 * 86_400, "2 héttel ezelőtt"],
    [120 * 86_400, "4 hónappal ezelőtt"],
  ])("%i seconds ago -> %s", (seconds, expected) => {
    expect(formatRelativeTime(ago(seconds), NOW)).toBe(expected);
  });

  it("never rounds up to the next unit", () => {
    expect(formatRelativeTime(ago(23 * 3600 + 59 * 60), NOW)).toBe("23 órával ezelőtt");
  });
});
