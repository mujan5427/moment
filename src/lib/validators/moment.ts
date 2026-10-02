import { z } from "zod";

import {
  ensureWithinMomentDateLimits,
  inclusiveDayCount,
  normalizeIsoDates,
} from "../dates.ts";

// A YYYY-MM-DD calendar date. We keep it as a string at the API boundary
// (see `parseIsoDate` for the Date construction) so that we do not carry
// any timezone information through the network.
export const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/u, "expected YYYY-MM-DD")
  .refine((value) => {
    const [y, m, d] = value.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return (
      date.getUTCFullYear() === y &&
      date.getUTCMonth() === m - 1 &&
      date.getUTCDate() === d
    );
  }, "invalid calendar date");

const titleSchema = z.string().trim().min(1, "title is required").max(200);

const rangeMomentFields = z.object({
  title: titleSchema,
  date_mode: z.literal("range"),
  date_start: isoDateString,
  date_end: isoDateString,
});

const datesMomentFields = z.object({
  title: titleSchema,
  date_mode: z.literal("dates"),
  dates: z.array(isoDateString).min(1, "dates must not be empty"),
});

// Omitted `date_mode` is range, so existing clients keep sending
// `{ title, date_start, date_end }` only.
function defaultDateMode(input: unknown): unknown {
  if (input !== null && typeof input === "object" && !Array.isArray(input)) {
    const record = input as Record<string, unknown>;
    if (record.date_mode === undefined) {
      return { ...record, date_mode: "range" };
    }
  }
  return input;
}

const createMomentUnion = z
  .discriminatedUnion("date_mode", [rangeMomentFields, datesMomentFields])
  .superRefine((value, ctx) => {
    if (value.date_mode === "range") {
      if (value.date_start > value.date_end) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "date_start must be on or before date_end",
          path: ["date_end"],
        });
        return;
      }
      const spanDays = inclusiveDayCount(value.date_start, value.date_end);
      // An impossible calendar day can fail field validation and still reach
      // this refinement. A non-positive span is already an invalid date;
      // do not throw out of safeParse.
      if (spanDays < 1) return;
      // Count equals the inclusive span: every day in a range is votable.
      ensureWithinMomentDateLimits(spanDays, spanDays);
      return;
    }

    // Zod still runs this refinement when `dates` is empty; the array
    // minimum already recorded the error, so do not score a missing day.
    const dates = normalizeIsoDates(value.dates);
    if (dates.length < 1) return;
    const spanDays = inclusiveDayCount(dates[0]!, dates[dates.length - 1]!);
    if (spanDays < 1) return;
    ensureWithinMomentDateLimits(spanDays, dates.length);
  })
  .transform((value) => {
    if (value.date_mode === "dates") {
      const dates = normalizeIsoDates(value.dates);
      return {
        title: value.title,
        date_mode: "dates" as const,
        dates,
        // Bounding window only. Gaps inside it are not votable.
        date_start: dates[0]!,
        date_end: dates[dates.length - 1]!,
      };
    }
    return {
      title: value.title,
      date_mode: "range" as const,
      date_start: value.date_start,
      date_end: value.date_end,
      dates: undefined,
    };
  });

export const createMomentSchema = z.preprocess(defaultDateMode, createMomentUnion);

// Legacy range body. `date_mode` is optional on the wire and defaults to
// `range`. Dates-mode bodies use `CreateDatesMomentInput`.
export type CreateMomentInput = {
  title: string;
  date_start: string;
  date_end: string;
};

export type CreateDatesMomentInput = {
  title: string;
  date_mode: "dates";
  dates: string[];
};

export type ParsedCreateMoment = z.output<typeof createMomentSchema>;

export const submitAvailabilitySchema = z.object({
  participant_id: z.string().trim().min(1).max(80).optional(),
  display_name: z.string().trim().min(1, "display_name is required").max(80),
  timezone: z.string().trim().min(1).max(80).optional(),
  dates: z.array(isoDateString).min(1, "dates must not be empty"),
});

export type SubmitAvailabilityInput = z.infer<typeof submitAvailabilitySchema>;
