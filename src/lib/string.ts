/**
 * Trims a value and caps its length; anything that is not a non-empty string
 * after trimming becomes null.
 */
export function trimToNull(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

/** Up to two uppercase initials from the given name parts ("?" if none). */
export function initialsOf(...parts: (string | null | undefined)[]): string {
  const letters = parts
    .flatMap((p) => (p ?? "").split(/[\s._-]+/))
    .filter(Boolean)
    .map((w) => w[0]!.toLocaleUpperCase("hu-HU"));
  return letters.slice(0, 2).join("") || "?";
}
