export { cn } from "cn";

/** True when pathname is the base route itself or any route below it. */
export function isPathWithin(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

/**
 * Maps validation issues (e.g. Zod) to the first message per top-level field;
 * issues without a path are reported under "form".
 */
export function firstErrorPerField(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) errors[String(issue.path[0] ?? "form")] ??= issue.message;
  return errors;
}
