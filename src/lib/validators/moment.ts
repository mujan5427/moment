import { z } from "zod";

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

export const createMomentSchema = z
  .object({
    title: z.string().trim().min(1, "title is required").max(200),
    date_start: isoDateString,
    date_end: isoDateString,
  })
  .refine((v) => v.date_start <= v.date_end, {
    message: "date_start must be on or before date_end",
    path: ["date_end"],
  });

export type CreateMomentInput = z.infer<typeof createMomentSchema>;

export const submitAvailabilitySchema = z.object({
  participant_id: z.string().trim().min(1).max(80).optional(),
  display_name: z.string().trim().min(1, "display_name is required").max(80),
  timezone: z.string().trim().min(1).max(80).optional(),
  dates: z.array(isoDateString).min(1, "dates must not be empty"),
});

export type SubmitAvailabilityInput = z.infer<typeof submitAvailabilitySchema>;
