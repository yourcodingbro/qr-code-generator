import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { getPresetAvatar, PRESET_AVATARS } from "@/lib/profile/avatar-presets";

// Content hashes of the committed preset SVGs: the same preset ID must always
// render the same image (no per-render or per-build generation).
const EXPECTED_SHA256_PREFIX = [
  "3ea8d902441a4877",
  "2671b457b8addea4",
  "a78ce77a5932c62f",
  "315435a8616b75a8",
  "1fa62275ecf476c3",
  "b104dd72eb2c175d",
  "dee2bf68dc947400",
  "82ccfa42e5e4182d",
  "0329a393dacfba9f",
  "edddb8632a62654b",
  "c023e8dd408648ca",
  "9847334156897b33",
  "c2ef4cd5e0ebd865",
  "cebb9e52b6db3b8c",
  "a6c77e62be9a7e4f",
  "be6185feae94d35d",
];

function fileOf(src: string) {
  return readFileSync(path.join(process.cwd(), "public", src));
}

describe("preset avatars", () => {
  it("has exactly 16 presets with ids 1..16 and one fixed local asset each", () => {
    expect(PRESET_AVATARS.map((p) => p.id)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(new Set(PRESET_AVATARS.map((p) => p.src)).size).toBe(16);
    for (const p of PRESET_AVATARS)
      expect(p.src).toMatch(/^\/avatars\/presets\/preset-\d{2}\.svg$/);
  });

  it("maps each id to the same, distinct, script-free image every time", () => {
    const hashes = PRESET_AVATARS.map((p) => {
      const svg = fileOf(p.src);
      expect(svg.toString()).not.toMatch(/<script|on\w+=|href="http/i);
      return createHash("sha256").update(svg).digest("hex").slice(0, 16);
    });
    expect(hashes).toEqual(EXPECTED_SHA256_PREFIX);
    expect(getPresetAvatar(5)).toBe(PRESET_AVATARS[4]);
  });

  it("rejects unknown ids", () => {
    for (const id of [0, 17, 1.5, null, undefined, -1]) expect(getPresetAvatar(id)).toBeNull();
  });
});
