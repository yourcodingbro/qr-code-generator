import { describe, expect, it } from "vitest";

import {
  FALLBACK_DISPLAY_NAME,
  initialsOf,
  parseProviderMetadata,
  resolveAvatar,
  resolveFirstName,
  type ProfileRecord,
} from "@/lib/profile/resolve-profile";

const PIC = "https://lh3.googleusercontent.com/a/abc=s96-c";
const empty: ProfileRecord = {
  first_name: null,
  last_name: null,
  avatar_type: null,
  avatar_url: null,
  preset_avatar_id: null,
};

describe("parseProviderMetadata (Google / Supabase keys)", () => {
  it("reads given/family name and picture", () => {
    expect(
      parseProviderMetadata({ given_name: " Anna ", family_name: "Kovács", picture: PIC }),
    ).toEqual({ givenName: "Anna", familyName: "Kovács", fullName: null, avatarUrl: PIC });
  });

  it("falls back to full_name, name and avatar_url", () => {
    expect(parseProviderMetadata({ name: "Bence  Tóth", avatar_url: PIC })).toEqual({
      givenName: null,
      familyName: null,
      fullName: "Bence Tóth",
      avatarUrl: PIC,
    });
    expect(parseProviderMetadata({ full_name: "Csilla Nagy", name: "ignored" }).fullName).toBe(
      "Csilla Nagy",
    );
  });

  it("ignores non-https or malformed images and unexpected shapes", () => {
    expect(parseProviderMetadata({ picture: "http://x.example/a.png" }).avatarUrl).toBeNull();
    expect(parseProviderMetadata({ picture: "javascript:alert(1)" }).avatarUrl).toBeNull();
    expect(parseProviderMetadata(null)).toEqual({
      givenName: null,
      familyName: null,
      fullName: null,
      avatarUrl: null,
    });
    expect(parseProviderMetadata({ given_name: 42 }).givenName).toBeNull();
  });
});

describe("resolveFirstName fallback order", () => {
  const meta = parseProviderMetadata({ given_name: "Given", full_name: "Full Name" });

  it("1. saved profile first name", () => {
    expect(
      resolveFirstName({ profile: { first_name: "Saved" }, metadata: meta, email: "e@x.hu" }),
    ).toBe("Saved");
  });
  it("2. provider given_name", () => {
    expect(resolveFirstName({ profile: empty, metadata: meta, email: "e@x.hu" })).toBe("Given");
  });
  it("3. first part of full_name", () => {
    expect(
      resolveFirstName({
        profile: empty,
        metadata: parseProviderMetadata({ full_name: "Dóra Kiss" }),
        email: "e@x.hu",
      }),
    ).toBe("Dóra");
  });
  it("4. email username (never the full address)", () => {
    expect(
      resolveFirstName({
        profile: null,
        metadata: parseProviderMetadata({}),
        email: "peter.szabo+qr@example.com",
      }),
    ).toBe("peter.szabo");
  });
  it("5. neutral Hungarian fallback", () => {
    expect(
      resolveFirstName({ profile: null, metadata: parseProviderMetadata({}), email: null }),
    ).toBe(FALLBACK_DISPLAY_NAME);
  });
});

describe("resolveAvatar fallback order", () => {
  const meta = parseProviderMetadata({ picture: PIC });
  const base = { metadata: meta, initials: "AK" };

  it("1. selected upload (signed URL)", () => {
    expect(
      resolveAvatar({
        ...base,
        profile: { ...empty, avatar_type: "upload", avatar_url: "u/avatar-1.webp" },
        uploadUrl: "https://signed",
      }),
    ).toEqual({ kind: "upload", src: "https://signed", initials: "AK" });
  });
  it("2. selected preset", () => {
    expect(
      resolveAvatar({
        ...base,
        profile: { ...empty, avatar_type: "preset", preset_avatar_id: 3 },
        uploadUrl: null,
      }),
    ).toEqual({ kind: "preset", src: "/avatars/presets/preset-03.svg", initials: "AK" });
  });
  it("3. provider image when nothing else is selected (or a selection is unusable)", () => {
    expect(resolveAvatar({ ...base, profile: empty, uploadUrl: null })).toMatchObject({
      kind: "provider",
      src: PIC,
    });
    expect(
      resolveAvatar({
        ...base,
        profile: { ...empty, avatar_type: "upload", avatar_url: "u/avatar-1.webp" },
        uploadUrl: null,
      }).kind,
    ).toBe("provider");
    expect(
      resolveAvatar({
        ...base,
        profile: { ...empty, avatar_type: "preset", preset_avatar_id: 99 },
        uploadUrl: null,
      }).kind,
    ).toBe("provider");
  });
  it("4. initials", () => {
    expect(
      resolveAvatar({
        metadata: parseProviderMetadata({}),
        initials: "AK",
        profile: empty,
        uploadUrl: null,
      }),
    ).toEqual({ kind: "initials", src: null, initials: "AK" });
  });

  it("builds initials from names", () => {
    expect(initialsOf("anna", "kovács")).toBe("AK");
    expect(initialsOf("Éva")).toBe("É");
    expect(initialsOf(null)).toBe("?");
  });
});
