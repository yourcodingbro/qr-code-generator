import { DEFAULT_UTM_MEDIUM, UTM_KEYS, type UtmKey } from "@/features/qr-codes/dynamic-url/lib/utm";

/** UTM values as form strings ("" = not configured). */
export type UtmFormValues = Record<UtmKey, string>;

export const EMPTY_UTM: UtmFormValues = Object.fromEntries(
  UTM_KEYS.map((k) => [k, ""]),
) as UtmFormValues;

/** UTM starting values for a brand-new code: utm_medium=qr, everything else blank. */
export const NEW_QR_UTM: UtmFormValues = { ...EMPTY_UTM, utm_medium: DEFAULT_UTM_MEDIUM };

export function utmFromRecord(record: Partial<Record<UtmKey, string | null>>): UtmFormValues {
  return Object.fromEntries(UTM_KEYS.map((k) => [k, record[k] ?? ""])) as UtmFormValues;
}
