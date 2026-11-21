import { z } from "zod";

import { messages } from "@/config/messages";
import { PRESET_AVATAR_COUNT } from "@/lib/profile/avatar-presets";

const t = messages.profile;
// Letters (any script, incl. Hungarian accents), spaces, hyphen, apostrophe, dot.
const NAME = /^[\p{L}\p{M}][\p{L}\p{M}' .-]*$/u;

const name = z
  .string()
  .trim()
  .max(50, { error: t.nameTooLong })
  .regex(NAME, { error: t.nameInvalid });

/** Shared by the profile form (client) and the server action. */
export const profileNamesSchema = z.object({
  firstName: z.string().trim().min(1, { error: t.firstNameRequired }).pipe(name),
  lastName: z.union([z.literal(""), name]).transform((v) => (v === "" ? null : v)),
});

export type ProfileNamesInput = z.input<typeof profileNamesSchema>;
export type ProfileNamesValues = z.output<typeof profileNamesSchema>;

export const presetAvatarIdSchema = z.number().int().min(1).max(PRESET_AVATAR_COUNT);
