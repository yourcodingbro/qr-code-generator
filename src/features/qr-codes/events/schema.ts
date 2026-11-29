import { z } from "zod";

import { messages } from "@/config/messages";

import {
  DEFAULT_EVENT_TIME_ZONE,
  isValidTimeZone,
  LOCAL_DATE_TIME_PATTERN,
  utcToZonedLocal,
  zonedLocalToUtc,
} from "./time-zone";

const t = messages.event;

export const EVENT_COVER_BUCKET = "event-covers";
/** "<user id>/<random uuid>.<ext>" in the public event-covers bucket. */
export const EVENT_COVER_PATH_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|png|jpg)$/;

const optionalText = (max: number, tooLong: string) =>
  z
    .string()
    .trim()
    .max(max, { error: tooLong })
    .transform((v) => (v === "" ? null : v));

const httpUrl = z
  .string()
  .trim()
  .max(2048, { error: t.onlineUrlInvalid })
  .refine(
    (v) => {
      if (v === "") return true;
      try {
        const url = new URL(v);
        return url.protocol === "https:" || url.protocol === "http:";
      } catch {
        return false;
      }
    },
    { error: t.onlineUrlInvalid },
  )
  .transform((v) => (v === "" ? null : v));

const timeZoneSchema = z.string().refine(isValidTimeZone, { error: t.timeZoneInvalid });

/** What is stored in qr_codes.content for an Event code (times as UTC instants). */
export const eventContentSchema = z
  .object({
    title: z.string().trim().min(1).max(150),
    description: z.string().max(4000).nullable(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    timeZone: timeZoneSchema,
    venue: z.string().max(300).nullable(),
    onlineUrl: z.string().max(2048).nullable(),
    coverImagePath: z.string().regex(EVENT_COVER_PATH_PATTERN).nullable(),
  })
  .refine((e) => Date.parse(e.endsAt) > Date.parse(e.startsAt), { path: ["endsAt"] });

export type EventContent = z.output<typeof eventContentSchema>;

/** The editor's values: wall-clock times in the chosen time zone. */
export const eventFormSchema = z
  .object({
    title: z.string().trim().min(1, { error: t.titleRequired }).max(150, { error: t.titleTooLong }),
    description: optionalText(4000, t.descriptionTooLong),
    start: z.string().regex(LOCAL_DATE_TIME_PATTERN, { error: t.timeInvalid }),
    end: z.string().regex(LOCAL_DATE_TIME_PATTERN, { error: t.timeInvalid }),
    timeZone: timeZoneSchema,
    venue: optionalText(300, t.venueTooLong),
    onlineUrl: httpUrl,
    coverImagePath: z
      .string()
      .regex(EVENT_COVER_PATH_PATTERN, { error: t.coverInvalid })
      .nullable(),
  })
  .transform((v, ctx): EventContent => {
    const startsAt = zonedLocalToUtc(v.start, v.timeZone);
    const endsAt = zonedLocalToUtc(v.end, v.timeZone);
    if (endsAt <= startsAt) {
      ctx.addIssue({ code: "custom", path: ["end"], message: t.endBeforeStart });
      return z.NEVER;
    }
    return {
      title: v.title,
      description: v.description,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      timeZone: v.timeZone,
      venue: v.venue,
      onlineUrl: v.onlineUrl,
      coverImagePath: v.coverImagePath,
    };
  });

export type EventFormInput = z.input<typeof eventFormSchema>;

/** Editor values for saved content. */
export function eventFormFromContent(content: EventContent): EventFormInput {
  return {
    title: content.title,
    description: content.description ?? "",
    start: utcToZonedLocal(content.startsAt, content.timeZone),
    end: utcToZonedLocal(content.endsAt, content.timeZone),
    timeZone: content.timeZone,
    venue: content.venue ?? "",
    onlineUrl: content.onlineUrl ?? "",
    coverImagePath: content.coverImagePath,
  };
}

/** A new event: next week, 18:00–20:00 Budapest time. */
export function defaultEventForm(now = new Date()): EventFormInput {
  const day = utcToZonedLocal(
    new Date(now.getTime() + 7 * 86_400_000),
    DEFAULT_EVENT_TIME_ZONE,
  ).slice(0, 10);
  return {
    title: "",
    description: "",
    start: `${day}T18:00`,
    end: `${day}T20:00`,
    timeZone: DEFAULT_EVENT_TIME_ZONE,
    venue: "",
    onlineUrl: "",
    coverImagePath: null,
  };
}

/** Parses stored content (null if it does not match, e.g. hand-edited rows). */
export function parseEventContent(value: unknown): EventContent | null {
  const parsed = eventContentSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
