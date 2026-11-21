import { z } from "zod";

// URL search params of the analytics page; invalid values fall back to defaults.
export const analyticsRangeSchema = z.enum(["7", "30"]).catch("7");
export const analyticsMetricSchema = z.enum(["daily_unique", "new"]).catch("daily_unique");
export const pageSchema = z.coerce.number().int().min(1).max(10_000).catch(1);
export const visitorKeySchema = z.string().regex(/^[a-f0-9]{32}$/);
