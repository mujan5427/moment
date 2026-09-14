import { z } from "zod";

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD");

// ---------- Server DTOs ----------

export const momentSchema = z.object({
  id: z.string(),
  title: z.string(),
  dateStart: isoDateSchema,
  dateEnd: isoDateSchema,
  token: z.string(),
  createdAt: z.string(),
});
export type Moment = z.infer<typeof momentSchema>;

export const participantSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  dates: z.array(isoDateSchema),
});
export type Participant = z.infer<typeof participantSchema>;

export const intersectionEntrySchema = z.object({
  date: isoDateSchema,
  count: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
  isUnanimous: z.boolean(),
  voters: z.array(z.string()),
  nonVoters: z.array(z.string()).optional(),
});
export type IntersectionEntry = z.infer<typeof intersectionEntrySchema>;

export const intersectionSchema = z.object({
  total: z.number().int().nonnegative(),
  entries: z.array(intersectionEntrySchema),
});
export type Intersection = z.infer<typeof intersectionSchema>;

// ---------- Request bodies ----------

export const createMomentInputSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(120),
    dateStart: isoDateSchema,
    dateEnd: isoDateSchema,
  })
  .refine((v) => v.dateStart <= v.dateEnd, {
    message: "End date must be on or after start date",
    path: ["dateEnd"],
  });
export type CreateMomentInput = z.infer<typeof createMomentInputSchema>;

export const submitAvailabilityInputSchema = z.object({
  participantId: z.string().optional(),
  displayName: z.string().trim().min(1, "Name is required").max(80),
  dates: z.array(isoDateSchema),
});
export type SubmitAvailabilityInput = z.infer<typeof submitAvailabilityInputSchema>;
