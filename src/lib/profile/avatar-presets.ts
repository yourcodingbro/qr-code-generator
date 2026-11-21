// The single mapping from preset_avatar_id to a local, versioned asset.
// Assets: DiceBear "thumbs" (CC0 1.0), generated once with fixed seeds
// ("ycb-01" ... "ycb-16") and committed under public/avatars/presets/, so the
// same ID always shows the same image and nothing depends on an external URL.
export const PRESET_AVATAR_COUNT = 16;

export type PresetAvatar = { id: number; src: string };

export const PRESET_AVATARS: readonly PresetAvatar[] = Array.from(
  { length: PRESET_AVATAR_COUNT },
  (_, i) => ({ id: i + 1, src: `/avatars/presets/preset-${String(i + 1).padStart(2, "0")}.svg` }),
);

export function getPresetAvatar(id: number | null | undefined): PresetAvatar | null {
  if (!Number.isInteger(id) || !id || id < 1 || id > PRESET_AVATAR_COUNT) return null;
  return PRESET_AVATARS[id - 1];
}
