import { beforeEach, describe, expect, it, vi } from "vitest";

const USER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const PIC = "https://lh3.googleusercontent.com/a/abc=s96-c";

let currentUser: { id: string; email: string; provider: string; userMetadata: unknown };
const calls: { op: string; args: unknown[] }[] = [];
let downloadBytes: Uint8Array | null;
let storedFiles: string[];

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }));
vi.mock("@/features/auth/queries", () => ({ requireUser: async () => currentUser }));
vi.mock("@/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    from: (table: string) => ({
      update: (values: unknown) => ({
        eq: (col: string, val: unknown) => ({
          select: async () => {
            calls.push({ op: "update", args: [table, values, col, val] });
            return { data: [{ id: val }], error: null };
          },
        }),
      }),
    }),
    storage: {
      from: (bucket: string) => ({
        list: async (folder: string) => {
          calls.push({ op: "list", args: [bucket, folder] });
          return { data: storedFiles.map((name) => ({ name })), error: null };
        },
        remove: async (paths: string[]) => {
          calls.push({ op: "remove", args: [bucket, paths] });
          return { data: [], error: null };
        },
        download: async (path: string) => {
          calls.push({ op: "download", args: [bucket, path] });
          return downloadBytes
            ? { data: new Blob([downloadBytes as BlobPart]), error: null }
            : { data: null, error: { message: "not found" } };
        },
      }),
    },
  }),
}));

import {
  finalizeAvatarUpload,
  setPresetAvatar,
  setProviderAvatar,
  updateProfileNames,
} from "@/features/profile/actions";

const WEBP = new Uint8Array([
  ...[..."RIFF"].map((c) => c.charCodeAt(0)),
  0,
  0,
  0,
  0,
  ...[..."WEBPVP8 "].map((c) => c.charCodeAt(0)),
]);

beforeEach(() => {
  calls.length = 0;
  revalidatePath.mockReset();
  downloadBytes = WEBP;
  storedFiles = [];
  currentUser = { id: USER, email: "a@x.hu", provider: "email", userMetadata: {} };
});

const updates = () => calls.filter((c) => c.op === "update").map((c) => c.args);

describe("updateProfileNames", () => {
  it("updates only the signed-in user's row and refreshes the header layout", async () => {
    const result = await updateProfileNames({ firstName: "  Anna ", lastName: "" });
    expect(result.ok).toBe(true);
    expect(updates()).toEqual([["profiles", { first_name: "Anna", last_name: null }, "id", USER]]);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("returns Hungarian field errors and writes nothing for invalid names", async () => {
    const result = await updateProfileNames({ firstName: "", lastName: "<script>" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors).toEqual({
      firstName: "Add meg a keresztneved.",
      lastName: "Csak betűket, szóközt, kötőjelet, pontot és aposztrófot használj.",
    });
    expect(updates()).toEqual([]);
  });
});

describe("avatar actions", () => {
  it("selects a preset, clears the upload and removes old files from the user's folder only", async () => {
    storedFiles = ["avatar-1.webp"];
    expect((await setPresetAvatar(7)).ok).toBe(true);
    expect(updates()).toEqual([
      ["profiles", { avatar_type: "preset", preset_avatar_id: 7, avatar_url: null }, "id", USER],
    ]);
    expect(calls.find((c) => c.op === "list")?.args).toEqual(["avatars", USER]);
    expect(calls.find((c) => c.op === "remove")?.args).toEqual([
      "avatars",
      [`${USER}/avatar-1.webp`],
    ]);
  });

  it("rejects invalid preset ids", async () => {
    for (const id of [0, 17, "3", 2.5]) expect((await setPresetAvatar(id)).ok).toBe(false);
    expect(updates()).toEqual([]);
  });

  it("uses the provider image only for OAuth users", async () => {
    expect((await setProviderAvatar()).ok).toBe(false);
    currentUser = { id: USER, email: "a@x.hu", provider: "google", userMetadata: { picture: PIC } };
    expect((await setProviderAvatar()).ok).toBe(true);
    expect(updates().at(-1)).toEqual([
      "profiles",
      { avatar_type: "provider", avatar_url: PIC, preset_avatar_id: null },
      "id",
      USER,
    ]);
  });

  it("finalizes a valid own upload and deletes the previous one", async () => {
    const path = `${USER}/avatar-2.webp`;
    storedFiles = ["avatar-1.webp", "avatar-2.webp"];
    expect((await finalizeAvatarUpload(path)).ok).toBe(true);
    expect(updates()).toEqual([
      ["profiles", { avatar_type: "upload", avatar_url: path, preset_avatar_id: null }, "id", USER],
    ]);
    expect(calls.find((c) => c.op === "remove")?.args).toEqual([
      "avatars",
      [`${USER}/avatar-1.webp`],
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("refuses another user's path without touching storage or the profile", async () => {
    expect((await finalizeAvatarUpload(`${OTHER}/avatar-2.webp`)).ok).toBe(false);
    expect((await finalizeAvatarUpload(`${USER}/avatar-2.svg`)).ok).toBe(false);
    expect(calls).toEqual([]);
  });

  it("deletes an upload whose bytes are not the claimed image type", async () => {
    downloadBytes = new TextEncoder().encode("<svg onload=alert(1)>");
    const path = `${USER}/avatar-3.webp`;
    expect((await finalizeAvatarUpload(path)).ok).toBe(false);
    expect(calls.find((c) => c.op === "remove")?.args).toEqual(["avatars", [path]]);
    expect(updates()).toEqual([]);
  });
});
