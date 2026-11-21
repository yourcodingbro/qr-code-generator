import { describe, expect, it } from "vitest";

import {
  AVATAR_MAX_BYTES,
  buildAvatarPath,
  detectImageExtension,
  parseOwnAvatarPath,
  validateAvatarFile,
} from "@/lib/profile/avatar-upload";

const USER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

describe("validateAvatarFile", () => {
  it.each(["image/jpeg", "image/png", "image/webp"])("accepts %s up to 2 MB", (type) => {
    expect(validateAvatarFile({ type, size: AVATAR_MAX_BYTES })).toBeNull();
  });

  it("rejects SVG and other types", () => {
    for (const type of ["image/svg+xml", "image/gif", "text/html", "application/pdf", ""]) {
      expect(validateAvatarFile({ type, size: 100 })).toBe("type");
    }
  });

  it("rejects files over 2 MB and empty files", () => {
    expect(validateAvatarFile({ type: "image/png", size: AVATAR_MAX_BYTES + 1 })).toBe("size");
    expect(validateAvatarFile({ type: "image/png", size: 0 })).toBe("empty");
  });
});

describe("detectImageExtension (server-side content check)", () => {
  const bytes = (...b: number[]) => new Uint8Array(b);
  const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

  it("recognizes real JPEG, PNG and WebP signatures", () => {
    expect(detectImageExtension(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("jpg");
    expect(detectImageExtension(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe(
      "png",
    );
    expect(
      detectImageExtension(bytes(...ascii("RIFF"), 0, 0, 0, 0, ...ascii("WEBP"), ...ascii("VP8 "))),
    ).toBe("webp");
  });

  it("rejects SVG, HTML and truncated data", () => {
    expect(detectImageExtension(bytes(...ascii('<svg xmlns="'), 0))).toBeNull();
    expect(detectImageExtension(bytes(...ascii("<!doctype html>")))).toBeNull();
    expect(detectImageExtension(bytes(0xff, 0xd8))).toBeNull();
  });
});

describe("avatar paths", () => {
  it("builds unique user-scoped paths", () => {
    expect(buildAvatarPath(USER, "webp", 1732200000000)).toBe(`${USER}/avatar-1732200000000.webp`);
  });

  it("accepts only the user's own folder with a safe file name", () => {
    expect(parseOwnAvatarPath(USER, `${USER}/avatar-1.webp`)).toEqual({ ext: "webp" });
    for (const path of [
      `${OTHER}/avatar-1.webp`,
      `${USER}/../${OTHER}/avatar-1.webp`,
      `${USER}/avatar-1.svg`,
      `${USER}/sub/avatar-1.png`,
      `avatar-1.png`,
    ]) {
      expect(parseOwnAvatarPath(USER, path)).toBeNull();
    }
  });
});
